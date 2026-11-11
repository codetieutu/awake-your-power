import prisma from "../config/prisma.js";
import { ReminderCreateWithoutTaskInput } from "../generated/prisma/models.js";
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

/**
 * Helper ánh xạ dữ liệu Task cùng quan hệ Reminders để đảm bảo tương thích ngược 100% với Frontend
 */
export const mapTaskWithReminderCompat = (task: any) => {
  if (!task) return task;

  const activeReminder =
    task.reminders?.find((r: any) => r.status === "pending" || r.status === "processing") ||
    task.reminders?.[task.reminders.length - 1];

  const targetTime = task.start || task.deadline;

  const diffMinutes =
    targetTime && activeReminder?.remind_at
      ? Math.max(0, Math.round((new Date(targetTime).getTime() - new Date(activeReminder.remind_at).getTime()) / 60000))
      : (task.remind_offsets ? parseInt(task.remind_offsets, 10) : 0);

  // Đánh dấu remind: true (bật nhắc trước) khi có offset nhắc trước > 0
  const isRemindBefore =
    (task.remind_offsets && parseInt(task.remind_offsets, 10) > 0) ||
    diffMinutes > 0;

  return {
    ...task,
    remind: Boolean(isRemindBefore),
    remind_time: activeReminder ? activeReminder.remind_at : null,
    remind_sent: activeReminder ? activeReminder.status === "sent" : false,
    remindTimeMinutes: isRemindBefore ? diffMinutes : 15,
    remind_offsets: task.remind_offsets || (isRemindBefore ? String(diffMinutes) : "0"),
  };
};

export const getAllTasks = async (
  userId: number,
  dateStr?: string,
  scheduleId?: number,
  fromStr?: string,
  toStr?: string
) => {
  const includeOptions = {
    subtasks: {
      orderBy: { order: "asc" as const },
    },
    reminders: {
      where: {
        status: { not: "deleted" as const },
      },
      orderBy: {
        remind_at: "asc" as const,
      },
    },
  };

  let tasks;

  if (scheduleId) {
    tasks = await prisma.task.findMany({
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
  } else if (fromStr && toStr) {
    const fromDate = new Date(`${fromStr}T00:00:00.000Z`);
    const toNextDate = new Date(`${toStr}T00:00:00.000Z`);
    toNextDate.setDate(toNextDate.getDate() + 1);

    tasks = await prisma.task.findMany({
      where: {
        status: { not: "deleted" },
        schedule: {
          user_id: userId,
          datetime: {
            gte: fromDate,
            lt: toNextDate,
          },
        },
      },
      include: includeOptions,
      orderBy: {
        start: "asc",
      },
    });
  } else if (dateStr) {
    const targetDate = new Date(`${dateStr}T00:00:00.000Z`);
    const nextDate = new Date(targetDate);
    nextDate.setDate(nextDate.getDate() + 1);

    tasks = await prisma.task.findMany({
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
  } else {
    // Lấy tất cả các task của người dùng
    tasks = await prisma.task.findMany({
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
  }

  return tasks.map(mapTaskWithReminderCompat);
};

export const getTaskById = async (id: number, userId: number) => {
  const task = await prisma.task.findFirst({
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
      reminders: {
        where: {
          status: { not: "deleted" as const },
        },
        orderBy: {
          remind_at: "asc" as const,
        },
      },
    },
  });

  return task ? mapTaskWithReminderCompat(task) : null;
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

  // 3. Tính toán thời điểm nhắc nhở và tạo Reminder
  const minutesBefore = taskData.remind
    ? (taskData.remindTimeMinutes !== undefined ? taskData.remindTimeMinutes : 15)
    : 0;
  const targetTime = startDate || deadlineDate;
  const remindData: ReminderCreateWithoutTaskInput[] = [];

  if (targetTime) {
    const remindAt = new Date(targetTime.getTime() - minutesBefore * 60 * 1000);
    remindData.push({
      remind_at: remindAt,
      status: "pending",
      content: taskData.type === "time_block" ? `${taskData.title} (Bắt đầu)` : taskData.title,
    });
  }

  // Với time_block: tạo thêm nhắc nhở vào lúc kết thúc nếu có endDate
  if (taskData.type === "time_block" && endDate) {
    remindData.push({
      remind_at: endDate,
      status: "pending",
      content: `${taskData.title} (Kết thúc)`,
    });
  }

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
      remind_offsets: minutesBefore.toString(),
      repeat_rule: taskData.repeat_rule || null,
      repeat_days: taskData.repeat_days || null,
      repeat_until: taskData.repeat_until ? new Date(taskData.repeat_until) : null,
      target_value: taskData.target_value !== undefined ? taskData.target_value : 1,
      current_value: taskData.current_value !== undefined ? taskData.current_value : 0,
      unit: taskData.unit || null,

      ...(remindData.length > 0
        ? {
          reminders: {
            create: remindData,
          },
        }
        : {}),
    },
    include: {
      reminders: {
        where: { status: { not: "deleted" } },
        orderBy: { remind_at: "asc" },
      },
    },
  });

  // Thông báo tới hệ thống Polling Worker
  notifyTaskScheduleChanged();

  return mapTaskWithReminderCompat(newTask);
};

export const updateExistingTask = async (
  id: number,
  userId: number,
  updateData: UpdateTaskDTO
) => {
  // Kiểm tra quyền sở hữu task
  const existing = await prisma.task.findFirst({
    where: {
      id,
      schedule: {
        user_id: userId,
      },
    },
    include: {
      reminders: {
        where: { status: { not: "deleted" } },
        orderBy: { remind_at: "asc" },
      },
    },
  });

  if (!existing) {
    throw new Error("Không tìm thấy công việc hoặc bạn không có quyền sửa công việc này");
  }

  if (existing.status === "timeout" && updateData.status === "completed") {
    const error: any = new Error("Mục tiêu đã hết thời gian (timeout), không thể chuyển thành hoàn thành");
    error.statusCode = 400;
    throw error;
  }

  const dateStr =
    updateData.date ||
    existing.start?.toISOString().split("T")[0] ||
    new Date().toISOString().split("T")[0];

  const startDate = updateData.start !== undefined ? parseDateTime(dateStr, updateData.start) : existing.start;
  const endDate = updateData.end !== undefined ? parseDateTime(dateStr, updateData.end) : existing.end;
  const deadlineDate = updateData.deadline !== undefined
    ? (updateData.deadline ? new Date(updateData.deadline) : null)
    : existing.deadline;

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

  // Xử lý Reminder
  const taskType = updateData.type || existing.type;
  const taskTitle = updateData.title || existing.title;
  const targetTime = startDate || deadlineDate;
  let newRemindOffset = updateData.remind_offsets !== undefined ? updateData.remind_offsets : existing.remind_offsets;
  let shouldUpdateReminder = false;
  let newRemindAt: Date | null = null;

  if (updateData.remind !== undefined) {
    if (updateData.remind && targetTime) {
      const minutesBefore =
        updateData.remindTimeMinutes !== undefined
          ? updateData.remindTimeMinutes
          : updateData.remind_offsets
            ? parseInt(updateData.remind_offsets, 10)
            : 15;
      newRemindAt = new Date(targetTime.getTime() - minutesBefore * 60 * 1000);
      newRemindOffset = String(minutesBefore);
      shouldUpdateReminder = true;
    } else if (!updateData.remind && targetTime) {
      // Người dùng không bật nhắc trước -> VẪN NHẮC ĐÚNG GIỜ KHI ĐẾN MỐC!
      newRemindAt = new Date(targetTime.getTime());
      newRemindOffset = "0";
      shouldUpdateReminder = true;
    } else {
      shouldUpdateReminder = true;
      newRemindAt = null;
      newRemindOffset = null;
    }
  } else if (updateData.remind_time !== undefined) {
    newRemindAt = updateData.remind_time ? new Date(updateData.remind_time) : null;
    newRemindOffset = updateData.remind_offsets !== undefined ? updateData.remind_offsets : (newRemindAt ? "0" : null);
    shouldUpdateReminder = true;
  } else if ((updateData.start !== undefined || updateData.deadline !== undefined) && targetTime) {
    // Nếu đổi thời gian bắt đầu hoặc deadline mà không truyền tham số remind
    const minutesBefore = existing.remind_offsets ? parseInt(existing.remind_offsets, 10) : 0;
    newRemindAt = new Date(targetTime.getTime() - minutesBefore * 60 * 1000);
    newRemindOffset = String(minutesBefore);
    shouldUpdateReminder = true;
  }

  // Nếu có thay đổi mốc giờ kết thúc của time_block
  if (updateData.end !== undefined && taskType === "time_block") {
    shouldUpdateReminder = true;
    if (!newRemindAt && targetTime) {
      const minutesBefore = existing.remind_offsets ? parseInt(existing.remind_offsets, 10) : 0;
      newRemindAt = new Date(targetTime.getTime() - minutesBefore * 60 * 1000);
    }
  }

  if (shouldUpdateReminder) {
    // Xóa/hủy các reminder pending cũ của task này
    await prisma.reminder.deleteMany({
      where: {
        task_id: id,
        status: { in: ["pending", "processing"] },
      },
    });

    const remindersToCreate: Array<{
      task_id: number;
      remind_at: Date;
      status: "pending";
      content: string;
    }> = [];

    if (newRemindAt) {
      remindersToCreate.push({
        task_id: id,
        remind_at: newRemindAt,
        status: "pending",
        content: taskType === "time_block" ? `${taskTitle} (Bắt đầu)` : taskTitle,
      });
    }

    // Với time_block: tạo thêm nhắc nhở kết thúc nếu có endDate
    if (taskType === "time_block" && endDate) {
      remindersToCreate.push({
        task_id: id,
        remind_at: endDate,
        status: "pending",
        content: `${taskTitle} (Kết thúc)`,
      });
    }

    if (remindersToCreate.length > 0) {
      await prisma.reminder.createMany({
        data: remindersToCreate,
      });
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
      ...(updateData.repeat_rule !== undefined && { repeat_rule: updateData.repeat_rule }),
      ...(updateData.repeat_days !== undefined && { repeat_days: updateData.repeat_days }),
      ...(updateData.repeat_until !== undefined && {
        repeat_until: updateData.repeat_until ? new Date(updateData.repeat_until) : null,
      }),
      remind_offsets: newRemindOffset,
    },
    include: {
      subtasks: {
        orderBy: { order: "asc" },
      },
      reminders: {
        where: { status: { not: "deleted" } },
        orderBy: { remind_at: "asc" },
      },
    },
  });

  // Thông báo tới hệ thống Polling Worker
  notifyTaskScheduleChanged();

  return mapTaskWithReminderCompat(updatedTask);
};

export const toggleTaskCompletion = async (id: number, userId: number) => {
  const existing = await getTaskById(id, userId);
  if (!existing) {
    throw new Error("Không tìm thấy công việc");
  }

  if (existing.status === "timeout") {
    const error: any = new Error("Mục tiêu đã hết thời gian (timeout), không thể chuyển thành hoàn thành");
    error.statusCode = 400;
    throw error;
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
      reminders: {
        where: { status: { not: "deleted" } },
        orderBy: { remind_at: "asc" },
      },
    },
  });

  if (newStatus === "completed") {
    // Khi hoàn thành task: hủy các reminder pending
    await prisma.reminder.updateMany({
      where: { task_id: id, status: "pending" },
      data: { status: "cancelled" },
    });
  } else {
    // Khi mở lại task: nếu có reminder cancelled mà thời gian nhắc còn ở tương lai, khôi phục lại
    await prisma.reminder.updateMany({
      where: {
        task_id: id,
        status: "cancelled",
        remind_at: { gt: new Date() },
      },
      data: { status: "pending" },
    });
  }

  // Thông báo tới hệ thống Polling Worker
  notifyTaskScheduleChanged();

  return mapTaskWithReminderCompat(updated);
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

  // Đánh dấu deleted cho tất cả reminder của task
  await prisma.reminder.updateMany({
    where: { task_id: id },
    data: { status: "deleted" },
  });

  // Thông báo tới hệ thống Polling Worker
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

  if (task.status === "timeout") {
    const error: any = new Error("Mục tiêu đã hết thời gian (timeout), không thể thay đổi tiến độ hoặc chuyển thành hoàn thành");
    error.statusCode = 400;
    throw error;
  }

  const newCurrent = Math.max(0, (task.current_value || 0) + delta);
  const target = task.target_value || 1;
  const isCompleted = newCurrent >= target;

  const updated = await prisma.task.update({
    where: { id },
    data: {
      current_value: newCurrent,
      status: isCompleted ? "completed" : "pending",
    },
    include: {
      subtasks: {
        orderBy: { order: "asc" },
      },
      reminders: {
        where: { status: { not: "deleted" } },
        orderBy: { remind_at: "asc" },
      },
    },
  });

  if (isCompleted) {
    await prisma.reminder.updateMany({
      where: { task_id: id, status: "pending" },
      data: { status: "cancelled" },
    });
  }

  return mapTaskWithReminderCompat(updated);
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
      reminders: {
        where: { status: { not: "deleted" } },
        orderBy: { remind_at: "asc" },
      },
    },
  });

  if (allCompleted) {
    await prisma.reminder.updateMany({
      where: { task_id: subtask.task_id, status: "pending" },
      data: { status: "cancelled" },
    });
  }

  return {
    subtask: updatedSubtask,
    task: mapTaskWithReminderCompat(updatedTask),
  };
};
