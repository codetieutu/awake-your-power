import { Request, Response, NextFunction } from "express";
import { errorResponse } from "../utils/response.js";

export interface CustomError extends Error {
  statusCode?: number;
}

export const notFoundHandler = (req: Request, res: Response, _next: NextFunction) => {
  return errorResponse(res, `Không tìm thấy tài nguyên: ${req.method} ${req.originalUrl}`, 404);
};

export const errorHandler = (
  err: CustomError,
  _req: Request,
  res: Response,
  _next: NextFunction
) => {
  console.error("Lỗi hệ thống:", err);
  const statusCode = err.statusCode || 500;
  const message = err.message || "Lỗi máy chủ nội bộ";
  return errorResponse(res, message, statusCode);
};

