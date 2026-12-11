import { Response, NextFunction } from "express";
import { successResponse, errorResponse } from "../utils/response.js";
import { findUserById, updateUserTelegramChatId, updateUserProfile } from "../services/user.service.js";
import { sendTelegramMessage } from "../services/telegram.service.js";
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

export const updateProfile = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return errorResponse(res, "Chưa xác thực người dùng", 401);
    }

    const { name, avatar_url, telegram_chat_id } = req.body;

    if (name !== undefined && typeof name === "string" && !name.trim()) {
      return errorResponse(res, "Họ và tên không được để trống", 400);
    }

    const updatedUser = await updateUserProfile(userId, {
      name,
      avatar_url,
      telegram_chat_id,
    });

    return successResponse(res, "Cập nhật thông tin hồ sơ thành công", updatedUser);
  } catch (error: any) {
    return errorResponse(res, error.message || "Lỗi khi cập nhật hồ sơ", 400);
  }
};

export const updateTelegramChatId = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return errorResponse(res, "Chưa xác thực người dùng", 401);
    }
    const { telegramChatId, telegram_chat_id } = req.body;
    const finalChatId = telegramChatId !== undefined ? telegramChatId : telegram_chat_id;
    const updatedUser = await updateUserTelegramChatId(userId, finalChatId ?? "");
    return successResponse(res, "Cập nhật Telegram Chat ID thành công", {
      telegram_chat_id: updatedUser.telegram_chat_id,
    });
  } catch (error) {
    next(error);
  }
};

export const testTelegramNotification = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return errorResponse(res, "Chưa xác thực người dùng", 401);
    }

    const user = await findUserById(userId);
    if (!user || !user.telegram_chat_id) {
      return errorResponse(res, "Vui lòng nhập và lưu Telegram Chat ID trước khi gửi tin nhắn thử nghiệm", 400);
    }

    const now = new Date().toLocaleString("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      hour12: false,
    });

    const testMessage = `🤖 <b>DAILYPLAN - THÔNG BÁO THỬ NGHIỆM</b>\n━━━━━━━━━━━━━━━━━━━━\nXin chào <b>${user.name}</b>! 👋\n\nChúc mừng bạn đã kết nối thành công tài khoản DailyPlan với Telegram Bot.\n\n⏰ <b>Thời điểm kiểm tra:</b> ${now}\n🎯 <b>Trạng thái:</b> Sẵn sàng nhận thông báo nhắc lịch trình công việc!\n━━━━━━━━━━━━━━━━━━━━`;

    const sent = await sendTelegramMessage(user.telegram_chat_id, testMessage, 'task');
    if (!sent) {
      return errorResponse(
        res,
        "Không thể gửi tin nhắn qua Telegram. Vui lòng đảm bảo bạn đã mở cuộc trò chuyện với Bot và nhấn /start, hoặc kiểm tra lại Chat ID.",
        400
      );
    }

    return successResponse(res, "Đã gửi thông báo thử nghiệm thành công đến Telegram của bạn!");
  } catch (error: any) {
    return errorResponse(res, error.message || "Lỗi khi gửi thông báo thử nghiệm Telegram", 500);
  }
};
