import { Request, Response, NextFunction } from "express";
import { successResponse } from "../utils/response.js";
import {
  getAllTasks,
  getTaskById,
  createNewTask,
  updateExistingTask,
  deleteExistingTask,
} from "../services/task.service.js";
import { CreateTaskDTO, UpdateTaskDTO } from "../types/task.types.js";

const parseParamId = (idParam: string | string[] | undefined): number => {
  const str = Array.isArray(idParam) ? idParam[0] : idParam;
  return parseInt(str || "0", 10);
};

export const getTasks = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const scheduleId = req.query.schedule_id ? parseInt(req.query.schedule_id as string, 10) : undefined;
    const tasks = await getAllTasks(scheduleId);
    return successResponse(res, "Lấy danh sách công việc thành công", tasks);
  } catch (error) {
    next(error);
  }
};

export const getSingleTask = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseParamId(req.params.id);
    const task = await getTaskById(id);
    if (!task) {
      return res.status(404).json({ success: false, message: "Không tìm thấy công việc" });
    }
    return successResponse(res, "Lấy chi tiết công việc thành công", task);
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

export const updateTask = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseParamId(req.params.id);
    const data: UpdateTaskDTO = req.body;
    const updated = await updateExistingTask(id, data);
    return successResponse(res, "Cập nhật công việc thành công", updated);
  } catch (error) {
    next(error);
  }
};

export const deleteTask = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseParamId(req.params.id);
    await deleteExistingTask(id);
    return successResponse(res, "Xóa công việc thành công", null);
  } catch (error) {
    next(error);
  }
};
