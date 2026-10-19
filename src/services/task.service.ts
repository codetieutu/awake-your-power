import { Task, CreateTaskDTO } from "../types/task.types.js";

export const getAllTasks = async (): Promise<Task[]> => {
  return [];
};

export const createNewTask = async (taskData: CreateTaskDTO): Promise<Partial<Task>> => {
  return {
    id: 1,
    schedule_id: taskData.schedule_id,
    title: taskData.title,
    note: taskData.note,
    status: taskData.status || "pending",
    start: taskData.start ? new Date(taskData.start) : null,
    end: taskData.end ? new Date(taskData.end) : null,
    remind_time: taskData.remind_time ? new Date(taskData.remind_time) : null,
    created_at: new Date(),
    updated_at: new Date(),
  };
};

