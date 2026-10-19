import { Request, Response, NextFunction } from "express";
import { successResponse } from "../utils/response.js";
import { findUserById } from "../services/user.service.js";

export const getProfile = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await findUserById(1);
    return successResponse(res, "Lấy thông tin người dùng thành công", user);
  } catch (error) {
    next(error);
  }
};

