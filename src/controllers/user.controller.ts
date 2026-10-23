import { Response, NextFunction } from "express";
import { successResponse, errorResponse } from "../utils/response.js";
import { findUserById, updateUserTelegramChatId } from "../services/user.service.js";
import { AuthenticatedRequest } from "../middlewares/auth.middleware.js";

export const getProfile = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return errorResponse(res, "Chưa xác thực người dùng", 401);
    }
    const user = await findUserById(userId);
    return successResponse(res, "Lấy thông tin người dùng thành công", user);
  } catch (error) {
    next(error);
  }
};

export const updateTelegramChatId = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return errorResponse(res, "Chưa xác thực người dùng", 401);
    }
    const { telegramChatId } = req.body;
    const updatedUser = await updateUserTelegramChatId(userId, telegramChatId ?? "");
    return successResponse(res, "Cập nhật Telegram Chat ID thành công", {
      telegram_chat_id: updatedUser.telegram_chat_id,
    });
  } catch (error) {
    next(error);
  }
};