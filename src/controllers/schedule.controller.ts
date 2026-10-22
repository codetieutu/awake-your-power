import { Response, NextFunction } from "express";
import { successResponse } from "../utils/response.js";
import { getAllSchedules, createNewSchedule } from "../services/schedule.service.js";
import { CreateScheduleDTO } from "../types/schedule.types.js";
import { AuthenticatedRequest } from "../middlewares/auth.middleware.js";

export const getSchedules = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.id || 1;
    const schedules = await getAllSchedules(userId);
    return successResponse(res, "Lấy danh sách lịch trình thành công", schedules);
  } catch (error) {
    next(error);
  }
};

export const createSchedule = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.id || 1;
    const data: CreateScheduleDTO = {
      ...req.body,
      user_id: userId,
    };
    const newSchedule = await createNewSchedule(data);
    return successResponse(res, "Tạo lịch trình mới thành công", newSchedule, 201);
  } catch (error) {
    next(error);
  }
};
