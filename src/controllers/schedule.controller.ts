import { Request, Response, NextFunction } from "express";
import { successResponse } from "../utils/response.js";
import { getAllSchedules, createNewSchedule } from "../services/schedule.service.js";
import { CreateScheduleDTO } from "../types/schedule.types.js";

export const getSchedules = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const schedules = await getAllSchedules();
    return successResponse(res, "Lấy danh sách lịch trình thành công", schedules);
  } catch (error) {
    next(error);
  }
};

export const createSchedule = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data: CreateScheduleDTO = req.body;
    const newSchedule = await createNewSchedule(data);
    return successResponse(res, "Tạo lịch trình mới thành công", newSchedule, 201);
  } catch (error) {
    next(error);
  }
};

