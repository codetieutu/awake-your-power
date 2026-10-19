import prisma from "../config/prisma.js";
import { CreateTaskDTO, UpdateTaskDTO } from "../types/task.types.js";

export const getAllTasks = async (scheduleId?: number) => {
  return await prisma.task.findMany({
    where: scheduleId ? { schedule_id: scheduleId } : undefined,
    orderBy: {
      created_at: "desc",
    },
  });
};

export const getTaskById = async (id: number) => {
  return await prisma.task.findUnique({
    where: { id },
  });
};

export const createNewTask = async (taskData: CreateTaskDTO) => {
  return await prisma.task.create({
    data: {
      schedule_id: taskData.schedule_id,
      title: taskData.title,
      note: taskData.note,
      status: taskData.status || "pending",
      start: taskData.start ? new Date(taskData.start) : null,
      end: taskData.end ? new Date(taskData.end) : null,
      remind_time: taskData.remind_time ? new Date(taskData.remind_time) : null,
    },
  });
};

export const updateExistingTask = async (id: number, updateData: UpdateTaskDTO) => {
  return await prisma.task.update({
    where: { id },
    data: {
      ...(updateData.title && { title: updateData.title }),
      ...(updateData.note !== undefined && { note: updateData.note }),
      ...(updateData.status && { status: updateData.status }),
      ...(updateData.start !== undefined && { start: updateData.start ? new Date(updateData.start) : null }),
      ...(updateData.end !== undefined && { end: updateData.end ? new Date(updateData.end) : null }),
      ...(updateData.remind_time !== undefined && {
        remind_time: updateData.remind_time ? new Date(updateData.remind_time) : null,
      }),
    },
  });
};

export const deleteExistingTask = async (id: number) => {
  return await prisma.task.delete({
    where: { id },
  });
};
