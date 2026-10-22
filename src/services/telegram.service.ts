import { config } from "../config/index.js";
import prisma from "../config/prisma.js";

/**
 * Gửi tin nhắn đến Telegram Bot qua HTTP API
 */
export const sendTelegramMessage = async (text: string): Promise<boolean> => {
  const { telegramBotToken, telegramChatId } = config;

  if (!telegramBotToken || !telegramChatId) {
    console.warn(
      "[Telegram] Chưa cấu hình TELEGRAM_BOT_TOKEN hoặc TELEGRAM_CHAT_ID trong file .env."
    );
    return false;
  }

  try {
    const url = `https://api.telegram.org/bot${telegramBotToken}/sendMessage`;
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        chat_id: telegramChatId,
        text,
        parse_mode: "HTML",
      }),
    });

    const data = await response.json();
    if (!response.ok || !data.ok) {
      console.error("[Telegram] Gửi tin nhắn thất bại:", data);
      return false;
    }

    console.log("[Telegram] Gửi thông báo thành công!");
    return true;
  } catch (error) {
    console.error("[Telegram] Lỗi kết nối đến Telegram API:", error);
    return false;
  }
};

/**
 * Định dạng nội dung tin nhắn nhắc nhở công việc đẹp mắt
 */
export const formatTaskReminderMessage = (task: any, user: any): string => {
  const categoryMap: Record<string, string> = {
    work: "💼 Công việc",
    study: "📚 Học tập",
    personal: "👤 Cá nhân",
    relax: "☕ Nghỉ ngơi",
  };

  const priorityMap: Record<string, string> = {
    high: "🔴 Cao",
    medium: "🟡 Trung bình",
    low: "🟢 Thấp",
  };

  const formatTime = (d: Date | null) => {
    if (!d) return "--:--";
    const date = new Date(d);
    return date.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
  };

  const formatDate = (d: Date | null) => {
    if (!d) return "";
    const date = new Date(d);
    return date.toLocaleDateString("vi-VN");
  };

  const timeStr = `${formatTime(task.start)} - ${formatTime(task.end)}`;
  const dateStr = formatDate(task.start || task.remind_time);
  const catText = categoryMap[task.category] || "💼 Công việc";
  const prioText = priorityMap[task.priority] || "🟡 Trung bình";
  const noteText = task.note ? task.note : "Không có ghi chú thêm.";
  const userName = user?.name || "Bạn";

  return `🔔 <b>NHẮC NHỞ LỊCH TRÌNH - DAILYPLAN</b>
━━━━━━━━━━━━━━━━━━━━
📌 <b>Công việc:</b> ${task.title}
📅 <b>Ngày:</b> ${dateStr}
⏰ <b>Khung giờ:</b> ${timeStr}
🏷️ <b>Danh mục:</b> ${catText}
🎯 <b>Độ ưu tiên:</b> ${prioText}
📝 <b>Ghi chú:</b> ${noteText}
👤 <b>Người nhận:</b> ${userName}
━━━━━━━━━━━━━━━━━━━━
<i>💡 Hãy chuẩn bị và hoàn thành công việc đúng tiến độ nhé!</i>`;
};

/**
 * Kiểm tra các công việc đã đến giờ nhắc nhở và gửi qua Telegram
 */
export const checkAndSendReminders = async (): Promise<void> => {
  try {
    const now = new Date();

    // Tìm các task có:
    // 1. Có thiết lập remind_time
    // 2. remind_time <= thời gian hiện tại
    // 3. Chưa gửi nhắc nhở (remind_sent = false)
    // 4. Trạng thái khác 'completed'
    const dueTasks = await prisma.task.findMany({
      where: {
        remind_time: {
          not: null,
          lte: now,
        },
        remind_sent: false,
        status: {
          not: "completed",
        },
      },
      include: {
        schedule: {
          include: {
            user: true,
          },
        },
      },
    });

    if (dueTasks.length === 0) {
      return;
    }

    console.log(`[Telegram Cron] Tìm thấy ${dueTasks.length} công việc cần nhắc nhở.`);

    for (const task of dueTasks) {
      const user = task.schedule?.user;
      const message = formatTaskReminderMessage(task, user);

      // Gửi thông báo
      const isSent = await sendTelegramMessage(message);

      // Đánh dấu đã gửi để không gửi lại
      if (isSent) {
        await prisma.task.update({
          where: { id: task.id },
          data: { remind_sent: true },
        });
      }
    }
  } catch (error) {
    console.error("[Telegram Cron] Lỗi khi quét nhắc nhở:", error);
  }
};

/**
 * Khởi động background worker quét nhắc nhở mỗi 30 giây
 */
export const initTelegramReminderJob = (): NodeJS.Timeout => {
  console.log("🚀 [Telegram Reminder] Dịch vụ quét nhắc nhở tự động đã khởi chạy (quét mỗi 30s).");
  
  // Chạy ngay lần đầu khi server start
  checkAndSendReminders();

  // Lặp lại mỗi 30 giây
  return setInterval(() => {
    checkAndSendReminders();
  }, 30 * 1000);
};

