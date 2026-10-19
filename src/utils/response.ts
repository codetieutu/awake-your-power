import { Response } from "express";
import { ApiResponse } from "../types/response.types.js";

export const successResponse = <T>(
  res: Response,
  message: string = "Thành công",
  data: T | null = null,
  statusCode: number = 200
): Response<ApiResponse<T>> => {
  return res.status(statusCode).json({
    success: true,
    message,
    data: data ?? undefined,
  });
};

export const errorResponse = (
  res: Response,
  message: string = "Thất bại",
  statusCode: number = 500,
  errors: unknown = null
): Response<ApiResponse> => {
  return res.status(statusCode).json({
    success: false,
    message,
    ...(errors ? { errors } : {}),
  });
};

