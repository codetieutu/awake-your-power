import { Request, Response, NextFunction } from "express";
import { successResponse } from "../utils/response.js";
import { getAllTasks, createNewTask } from "../services/task.service.js";
import { CreateTaskDTO } from "../types/task.types.js";

export const getTasks = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const tasks = await getAllTasks();
    return successResponse(res, "Lấy danh sách công việc thành công", tasks);
  } catch (error) {
    next(error);
  }
};

export const createTask = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data: CreateTaskDTO = req.body;
    const newTask = await createNewTask(data);
    return successResponse(res, "Tạo công việc mới thành công", newTask, 201);
  } catch (error) {
    next(error);
  }
};

