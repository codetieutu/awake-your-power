import prisma from "../config/prisma.js";
import { CreateTaskDTO, UpdateTaskDTO } from "../types/task.types.js";
import { getOrCreateScheduleForDate } from "./schedule.service.js";
import { notifyTaskScheduleChanged } from "./telegram.service.js";

/**
 * Tạo đối tượng Date an toàn từ ngày YYYY-MM-DD và giờ HH:mm
 */
const parseDateTime = (dateStr: string, timeStr?: string | Date | null): Date | null => {
  if (!timeStr) return null;
  if (timeStr instanceof Date) return timeStr;

  // Nếu timeStr đã là chuỗi ISO đầy đủ
  if (timeStr.includes("T") || timeStr.includes("-")) {
    return new Date(timeStr);
  }

  // Nếu timeStr có dạng "HH:mm"
  return new Date(`${dateStr}T${timeStr}:00`);
};

export const getAllTasks = async (userId: number, dateStr?: string, scheduleId?: number) => {
  const includeOptions = {
    subtasks: {
      orderBy: { order: "asc" as const },
    },
  };

  if (scheduleId) {
    return await prisma.task.findMany({
      where: {
        schedule_id: scheduleId,
        status: { not: "deleted" },
        schedule: {
          user_id: userId,
        },
      },
      include: includeOptions,
      orderBy: {
        start: "asc",
      },
    });
  }

  if (dateStr) {
    const targetDate = new Date(`${dateStr}T00:00:00.000Z`);
    const nextDate = new Date(targetDate);
    nextDate.setDate(nextDate.getDate() + 1);

    return await prisma.task.findMany({
      where: {
        status: { not: "deleted" },
        schedule: {
          user_id: userId,
          datetime: {
            gte: targetDate,
            lt: nextDate,
          },
        },
      },
      include: includeOptions,
      orderBy: {
        start: "asc",
      },
    });
  }

  // Lấy tất cả các task của người dùng
  return await prisma.task.findMany({
    where: {
      status: { not: "deleted" },
      schedule: {
        user_id: userId,
      },
    },
    include: includeOptions,
    orderBy: {
      start: "asc",
    },
  });
};

export const getTaskById = async (id: number, userId: number) => {
  return await prisma.task.findFirst({
    where: {
      id,
      schedule: {
        user_id: userId,
      },
    },
    include: {
      subtasks: {
        orderBy: { order: "asc" as const },
      },
    },
  });
};

export const createNewTask = async (userId: number, taskData: CreateTaskDTO) => {
  const dateStr = taskData.date || new Date().toISOString().split("T")[0];

  // 1. Tìm hoặc tạo Schedule cho ngày tương ứng
  let scheduleId = taskData.schedule_id;
  if (!scheduleId) {
    const schedule = await getOrCreateScheduleForDate(userId, dateStr);
    scheduleId = schedule.id;
  }

  // 2. Tính toán thời gian bắt đầu, kết thúc, hạn chót
  const startDate = parseDateTime(dateStr, taskData.start);
  const endDate = parseDateTime(dateStr, taskData.end);
  const deadlineDate = taskData.deadline ? new Date(taskData.deadline) : null;

  // 3. Tính toán thời điểm nhắc nhở
  let remindTime: Date | null = null;
  if (taskData.remind && startDate) {
    const minutesBefore = taskData.remindTimeMinutes || 15;
    remindTime = new Date(startDate.getTime() - minutesBefore * 60 * 1000);
  } else if (taskData.remind_time) {
    remindTime = new Date(taskData.remind_time);
  } else if (startDate) {
    // Mặc định nhắc đúng giờ khi đến giờ bắt đầu
    remindTime = new Date(startDate.getTime());
  }

  // 4. Chuẩn bị danh sách Subtasks (nếu có)
  const subtasksData = Array.isArray(taskData.subtasks)
    ? taskData.subtasks
        .map((st, index) => {
          if (typeof st === "string") {
            return { title: st.trim(), order: index, is_completed: false };
          }
          return {
            title: (st.title || "").trim(),
            order: st.order ?? index,
            is_completed: Boolean(st.is_completed),
          };
        })
        .filter((st) => st.title.length > 0)
    : [];

  const newTask = await prisma.task.create({
    data: {
      schedule_id: scheduleId,
      title: taskData.title,
      note: taskData.note || null,
      category: taskData.category || "work",
      priority: taskData.priority || "medium",
      status: taskData.status || "pending",
      type: taskData.type || "time_block",
      start: startDate,
      end: endDate,
      deadline: deadlineDate,
      remind_time: remindTime,
      remind_sent: false,
      target_value: taskData.target_value !== undefined ? taskData.target_value : 1,
      current_value: taskData.current_value !== undefined ? taskData.current_value : 0,
      unit: taskData.unit || null,
      ...(subtasksData.length > 0
        ? {
            subtasks: {
              create: subtasksData,
            },
          }
        : {}),
    },
    include: {
      subtasks: {
        orderBy: { order: "asc" },
      },
    },
  });

  // Thông báo tới Dynamic Scheduler cập nhật lại Timer
  notifyTaskScheduleChanged();

  return newTask;
};

export const updateExistingTask = async (
  id: number,
  userId: number,
  updateData: UpdateTaskDTO
) => {
  // Kiểm tra quyền sở hữu task
  const existing = await getTaskById(id, userId);
  if (!existing) {
    throw new Error("Không tìm thấy công việc hoặc bạn không có quyền sửa công việc này");
  }

  const dateStr = updateData.date || existing.start?.toISOString().split("T")[0] || new Date().toISOString().split("T")[0];

  const startDate = updateData.start !== undefined ? parseDateTime(dateStr, updateData.start) : existing.start;
  const endDate = updateData.end !== undefined ? parseDateTime(dateStr, updateData.end) : existing.end;
  const deadlineDate = updateData.deadline !== undefined
    ? (updateData.deadline ? new Date(updateData.deadline) : null)
    : existing.deadline;

  let remindTime = existing.remind_time;
  let resetRemindSent = false;

  if (updateData.remind !== undefined) {
    if (updateData.remind && startDate) {
      const minutesBefore = updateData.remindTimeMinutes || 15;
      remindTime = new Date(startDate.getTime() - minutesBefore * 60 * 1000);
      resetRemindSent = true;
    } else if (startDate) {
      remindTime = new Date(startDate.getTime());
      resetRemindSent = true;
    } else {
      remindTime = null;
    }
  } else if (updateData.remind_time !== undefined) {
    remindTime = updateData.remind_time ? new Date(updateData.remind_time) : null;
    resetRemindSent = true;
  }

  // Cập nhật Subtasks nếu có truyền vào
  if (Array.isArray(updateData.subtasks)) {
    await prisma.subtask.deleteMany({ where: { task_id: id } });
    const subtasksToCreate = updateData.subtasks
      .map((st, index) => {
        if (typeof st === "string") {
          return { task_id: id, title: st.trim(), order: index, is_completed: false };
        }
        return {
          task_id: id,
          title: (st.title || "").trim(),
          order: st.order ?? index,
          is_completed: Boolean(st.is_completed),
        };
      })
      .filter((st) => st.title.length > 0);

    if (subtasksToCreate.length > 0) {
      await prisma.subtask.createMany({ data: subtasksToCreate });
    }
  }

  const updatedTask = await prisma.task.update({
    where: { id },
    data: {
      ...(updateData.title && { title: updateData.title }),
      ...(updateData.note !== undefined && { note: updateData.note }),
      ...(updateData.category && { category: updateData.category }),
      ...(updateData.priority && { priority: updateData.priority }),
      ...(updateData.status && { status: updateData.status }),
      ...(updateData.type && { type: updateData.type }),
      ...(updateData.start !== undefined && { start: startDate }),
      ...(updateData.end !== undefined && { end: endDate }),
      ...(updateData.deadline !== undefined && { deadline: deadlineDate }),
      ...(updateData.target_value !== undefined && { target_value: updateData.target_value }),
      ...(updateData.current_value !== undefined && { current_value: updateData.current_value }),
      ...(updateData.unit !== undefined && { unit: updateData.unit }),
      ...(updateData.remind !== undefined || updateData.remind_time !== undefined
        ? { remind_time: remindTime }
        : {}),
      ...(resetRemindSent ? { remind_sent: false } : {}),
    },
    include: {
      subtasks: {
        orderBy: { order: "asc" },
      },
    },
  });

  // Thông báo tới Dynamic Scheduler cập nhật lại Timer
  notifyTaskScheduleChanged();

  return updatedTask;
};

export const toggleTaskCompletion = async (id: number, userId: number) => {
  const existing = await getTaskById(id, userId);
  if (!existing) {
    throw new Error("Không tìm thấy công việc");
  }

  const newStatus = existing.status === "completed" ? "pending" : "completed";
  const updated = await prisma.task.update({
    where: { id },
    data: {
      status: newStatus,
    },
    include: {
      subtasks: {
        orderBy: { order: "asc" },
      },
    },
  });

  // Thông báo tới Dynamic Scheduler cập nhật lại Timer
  notifyTaskScheduleChanged();

  return updated;
};

export const deleteExistingTask = async (id: number, userId: number) => {
  const existing = await getTaskById(id, userId);
  if (!existing) {
    throw new Error("Không tìm thấy công việc hoặc bạn không có quyền xóa công việc này");
  }

  if (existing.status === "deleted") {
    throw new Error("Công việc đã bị xóa");
  }

  const deleted = await prisma.task.update({
    where: { id },
    data: { status: "deleted" },
  });

  // Thông báo tới Dynamic Scheduler cập nhật lại Timer
  notifyTaskScheduleChanged();

  return deleted;
};

/**
 * Tăng / giảm giá trị tiến độ cho Task dạng Mục tiêu (Loại 3: Goal)
 */
export const incrementTaskTarget = async (id: number, userId: number, delta: number = 1) => {
  const task = await getTaskById(id, userId);
  if (!task) {
    throw new Error("Không tìm thấy công việc hoặc bạn không có quyền");
  }

  const newCurrent = Math.max(0, (task.current_value || 0) + delta);
  const target = task.target_value || 1;
  const isCompleted = newCurrent >= target;

  return await prisma.task.update({
    where: { id },
    data: {
      current_value: newCurrent,
      status: isCompleted ? "completed" : "pending",
    },
    include: {
      subtasks: {
        orderBy: { order: "asc" },
      },
    },
  });
};

/**
 * Đổi trạng thái hoàn thành của một Subtask (Loại 4: Project)
 */
export const toggleSubtaskCompletion = async (subtaskId: number, userId: number) => {
  const subtask = await prisma.subtask.findFirst({
    where: {
      id: subtaskId,
      task: {
        schedule: {
          user_id: userId,
        },
      },
    },
    include: {
      task: {
        include: {
          subtasks: true,
        },
      },
    },
  });

  if (!subtask) {
    throw new Error("Không tìm thấy công việc con hoặc bạn không có quyền");
  }

  const updatedSubtask = await prisma.subtask.update({
    where: { id: subtaskId },
    data: {
      is_completed: !subtask.is_completed,
    },
  });

  // Kiểm tra xem tất cả các subtask đã hoàn thành chưa để cập nhật Task cha
  const allSubtasks = await prisma.subtask.findMany({
    where: { task_id: subtask.task_id },
  });
  const allCompleted = allSubtasks.length > 0 && allSubtasks.every((st) => st.is_completed);

  const updatedTask = await prisma.task.update({
    where: { id: subtask.task_id },
    data: {
      status: allCompleted ? "completed" : "pending",
    },
    include: {
      subtasks: {
        orderBy: { order: "asc" },
      },
    },
  });

  return {
    subtask: updatedSubtask,
    task: updatedTask,
  };
};
