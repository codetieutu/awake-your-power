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
  if (scheduleId) {
    return await prisma.task.findMany({
      where: {
        schedule_id: scheduleId,
        status: { not: "deleted" },
        schedule: {
          user_id: userId,
        },
      },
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

  // 2. Tính toán thời gian bắt đầu và kết thúc
  const startDate = parseDateTime(dateStr, taskData.start);
  const endDate = parseDateTime(dateStr, taskData.end);

  // 3. Tính toán thời điểm nhắc nhở
  let remindTime: Date | null = null;
  if (taskData.remind && startDate) {
    const minutesBefore = taskData.remindTimeMinutes || 15;
    remindTime = new Date(startDate.getTime() - minutesBefore * 60 * 1000);
  } else if (taskData.remind_time) {
    remindTime = new Date(taskData.remind_time);
  } else {
    remindTime = startDate;
  }

  const newTask = await prisma.task.create({
    data: {
      schedule_id: scheduleId,
      title: taskData.title,
      note: taskData.note || null,
      category: taskData.category || "work",
      priority: taskData.priority || "medium",
      status: taskData.status || "pending",
      start: startDate,
      end: endDate,
      remind_time: remindTime,
      remind_sent: false,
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

  let remindTime = existing.remind_time;
  let resetRemindSent = false;

  if (updateData.remind !== undefined) {
    if (updateData.remind && startDate) {
      const minutesBefore = updateData.remindTimeMinutes || 15;
      remindTime = new Date(startDate.getTime() - minutesBefore * 60 * 1000);
      resetRemindSent = true;
    } else {
      remindTime = null;
    }
  } else if (updateData.remind_time !== undefined) {
    remindTime = updateData.remind_time ? new Date(updateData.remind_time) : null;
    resetRemindSent = true;
  }

  const updatedTask = await prisma.task.update({
    where: { id },
    data: {
      ...(updateData.title && { title: updateData.title }),
      ...(updateData.note !== undefined && { note: updateData.note }),
      ...(updateData.category && { category: updateData.category }),
      ...(updateData.priority && { priority: updateData.priority }),
      ...(updateData.status && { status: updateData.status }),
      ...(updateData.start !== undefined && { start: startDate }),
      ...(updateData.end !== undefined && { end: endDate }),
      ...(updateData.remind !== undefined || updateData.remind_time !== undefined
        ? { remind_time: remindTime }
        : {}),
      ...(resetRemindSent ? { remind_sent: false } : {}),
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
