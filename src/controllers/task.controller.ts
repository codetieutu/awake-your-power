import { Response, NextFunction } from "express";
import { successResponse, errorResponse } from "../utils/response.js";
import {
  getAllTasks,
  getTaskById,
  createNewTask,
  updateExistingTask,
  deleteExistingTask,
  toggleTaskCompletion,
  incrementTaskTarget,
  toggleSubtaskCompletion,
  copyDayTasks,
  copyWeekTasks,
} from "../services/task.service.js";
import { CreateTaskDTO, UpdateTaskDTO, StepStatus } from "../types/task.types.js";
import { AuthenticatedRequest } from "../middlewares/auth.middleware.js";

const parseParamId = (idParam: string | string[] | undefined): number => {
  const str = Array.isArray(idParam) ? idParam[0] : idParam;
  return parseInt(str || "0", 10);
};

export const getTasks = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.id || 1;
    const date = req.query.date as string | undefined;
    const from = req.query.from as string | undefined;
    const to = req.query.to as string | undefined;
    const scheduleId = req.query.schedule_id ? parseInt(req.query.schedule_id as string, 10) : undefined;
    const group = req.query.group === "true" || req.query.group === "date";

    const tasks = await getAllTasks(userId, date, scheduleId, from, to, group);
    return successResponse(res, "Lấy danh sách công việc thành công", tasks);
  } catch (error) {
    next(error);
  }
};

export const getSingleTask = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.id || 1;
    const id = parseParamId(req.params.id);
    const task = await getTaskById(id, userId);

    if (!task) {
      return errorResponse(res, "Không tìm thấy công việc", 404);
    }
    return successResponse(res, "Lấy chi tiết công việc thành công", task);
  } catch (error) {
    next(error);
  }
};

export const createTask = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.id || 1;
    const data: CreateTaskDTO = req.body;
    const newTask = await createNewTask(userId, data);
    return successResponse(res, "Tạo công việc mới thành công", newTask, 201);
  } catch (error) {
    next(error);
  }
};

export const updateTask = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.id || 1;
    const id = parseParamId(req.params.id);
    const data: UpdateTaskDTO = req.body;
    const updated = await updateExistingTask(id, userId, data);
    return successResponse(res, "Cập nhật công việc thành công", updated);
  } catch (error) {
    next(error);
  }
};

export const toggleTask = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.id || 1;
    const id = parseParamId(req.params.id);
    const updated = await toggleTaskCompletion(id, userId);
    return successResponse(res, "Cập nhật trạng thái hoàn thành thành công", updated);
  } catch (error) {
    next(error);
  }
};

export const changeTaskTarget = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.id || 1;
    const id = parseParamId(req.params.id);
    const delta = typeof req.body?.delta === "number" ? req.body.delta : 1;
    const updated = await incrementTaskTarget(id, userId, delta);
    return successResponse(res, "Cập nhật tiến độ mục tiêu thành công", updated);
  } catch (error) {
    next(error);
  }
};

export const toggleSubtask = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.id || 1;
    const subtaskId = parseParamId(req.params.subtaskId);
    const status = req.body?.status as StepStatus | undefined;
    const result = await toggleSubtaskCompletion(subtaskId, userId, status);
    return successResponse(res, "Cập nhật công việc con thành công", result);
  } catch (error) {
    next(error);
  }
};

export const deleteTask = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.id || 1;
    const id = parseParamId(req.params.id);
    await deleteExistingTask(id, userId);
    return successResponse(res, "Xóa công việc thành công", null);
  } catch (error) {
    next(error);
  }
};

export const copyDay = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.id || 1;
    const { fromDate, toDates, onConflict } = req.body;
    if (!fromDate || !toDates) {
      return errorResponse(res, "Thiếu thông tin fromDate hoặc toDates", 400);
    }
    const result = await copyDayTasks(userId, fromDate, toDates, onConflict);
    return successResponse(
      res,
      `Đã sao chép ${result.created} công việc (bỏ qua ${result.skipped})`,
      result
    );
  } catch (error) {
    next(error);
  }
};

export const copyWeek = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.id || 1;
    const { fromWeekStart, toWeekStart, onConflict, dryRun } = req.body;
    if (!fromWeekStart || !toWeekStart) {
      return errorResponse(res, "Thiếu thông tin fromWeekStart hoặc toWeekStart", 400);
    }
    const result = await copyWeekTasks(userId, fromWeekStart, toWeekStart, onConflict, Boolean(dryRun));
    return successResponse(
      res,
      dryRun
        ? `Sẽ tạo ${result.created} công việc, bỏ qua ${result.skipped} công việc`
        : `Đã sao chép ${result.created} công việc (bỏ qua ${result.skipped})`,
      result
    );
  } catch (error) {
    next(error);
  }
};
