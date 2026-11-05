import { config } from "../config/index.js";
import prisma from "../config/prisma.js";

// Biến lưu trữ Timer trong bộ nhớ (Dynamic In-Memory Timer)
let currentTimer: NodeJS.Timeout | null = null;
let nextScheduledTime: number | null = null;

// Giới hạn delay tối đa của setTimeout trong Node.js (2^31 - 1 ms ~ 24.8 ngày)
const MAX_TIMEOUT_MS = 2147483647;

/**
 * Gửi tin nhắn đến Telegram Bot qua HTTP API tới chat_id cụ thể của từng người dùng
 */
export const sendTelegramMessage = async (
  chatId: string,
  text: string
): Promise<boolean> => {
  const { telegramBotToken } = config;

  if (!telegramBotToken) {
    console.warn("[Telegram] Chưa cấu hình TELEGRAM_BOT_TOKEN trong file .env.");
    return false;
  }

  if (!chatId || !chatId.trim()) {
    console.warn("[Telegram] Người dùng chưa cấu hình telegram_chat_id.");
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
        chat_id: chatId.trim(),
        text,
        parse_mode: "HTML",
      }),
    });

    const data = await response.json();
    if (!response.ok || !data.ok) {
      console.error(`[Telegram] Gửi tin nhắn tới Chat ID (${chatId}) thất bại:`, data);
      return false;
    }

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

  let timeInfo = `⏰ <b>Khung giờ:</b> ${formatTime(task.start)} - ${formatTime(task.end)}`;
  if (task.type === "milestone") {
    timeInfo = `⏰ <b>Thời điểm diễn ra:</b> ${formatTime(task.start)}`;
  } else if (task.type === "goal") {
    const unitText = task.unit ? ` ${task.unit}` : "";
    timeInfo = `🎯 <b>Mục tiêu:</b> ${task.current_value || 0}/${task.target_value || 1}${unitText}`;
    if (task.deadline) {
      timeInfo += ` (Hạn chót: ${formatTime(task.deadline)})`;
    }
  } else if (task.type === "project") {
    timeInfo = `📁 <b>Dự án:</b> Công việc tổng hợp`;
    if (task.deadline) {
      timeInfo += ` (Hạn chót: ${formatTime(task.deadline)})`;
    }
  }

  const dateStr = formatDate(task.start || task.deadline || task.remind_time);
  const catText = categoryMap[task.category] || "💼 Công việc";
  const prioText = priorityMap[task.priority] || "🟡 Trung bình";
  const noteText = task.note ? task.note : "Không có ghi chú thêm.";
  const userName = user?.name || "Bạn";

  return `🔔 <b>NHẮC NHỞ LỊCH TRÌNH - DAILYPLAN</b>
━━━━━━━━━━━━━━━━━━━━
📌 <b>Công việc:</b> ${task.title}
📅 <b>Ngày:</b> ${dateStr}
${timeInfo}
🏷️ <b>Danh mục:</b> ${catText}
🎯 <b>Độ ưu tiên:</b> ${prioText}
📝 <b>Ghi chú:</b> ${noteText}
👤 <b>Người nhận:</b> ${userName}
━━━━━━━━━━━━━━━━━━━━
<i>💡 Hãy chuẩn bị và hoàn thành công việc đúng tiến độ nhé!</i>`;
};

/**
 * Xử lý gửi các công việc đã đến hạn nhắc nhở ngay tại thời điểm hiện tại
 */
export const processDueReminders = async (): Promise<void> => {
  try {
    const now = new Date();

    const dueTasks = await prisma.task.findMany({
      where: {
        remind_time: {
          not: null,
          lte: now,
        },
        remind_sent: false,
        status: {
          notIn: ["completed", "deleted"]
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

    if (dueTasks.length === 0) return;

    console.log(`[Telegram] Đang xử lý ${dueTasks.length} công việc đến hạn nhắc nhở.`);

    for (const task of dueTasks) {
      const user = task.schedule?.user;
      const userChatId = user?.telegram_chat_id;

      if (!userChatId) {
        console.warn(
          `[Telegram] Người dùng "${user?.name}" (ID: ${user?.id}) chưa cài đặt telegram_chat_id trong tài khoản. Bỏ qua gửi.`
        );
      } else {
        const message = formatTaskReminderMessage(task, user);
        await sendTelegramMessage(userChatId, message);
      }

      // Đánh dấu đã xử lý để không gửi lặp lại
      await prisma.task.update({
        where: { id: task.id },
        data: { remind_sent: true },
      });
    }
  } catch (error) {
    console.error("[Telegram] Lỗi khi xử lý nhắc nhở đến hạn:", error);
  }
};

/**
 * LẬP LỊCH ĐỘNG (Dynamic Timer):
 * Tự động tìm công việc tiếp theo có mốc remind_time sớm nhất và đặt setTimeout đúng mốc đó.
 * Hoàn toàn không chạy vòng lặp polling 30s.
 */
export const scheduleNextReminder = async (): Promise<void> => {
  try {
    // 1. Hủy Timer hiện tại nếu đang có
    if (currentTimer) {
      clearTimeout(currentTimer);
      currentTimer = null;
      nextScheduledTime = null;
    }

    // 2. Xử lý trước bất kỳ task nào đã đến hạn hoặc quá hạn
    await processDueReminders();

    // 3. Tìm duy nhất 1 công việc tiếp theo cần nhắc nhở trong tương lai
    const nextTask = await prisma.task.findFirst({
      where: {
        remind_time: {
          not: null,
          gt: new Date(),
        },
        remind_sent: false,
        status: {
          notIn: ["completed", "deleted"]
        },
      },
      orderBy: {
        remind_time: "asc",
      },
      include: {
        schedule: {
          include: {
            user: true,
          },
        },
      },
    });

    // Nếu không còn công việc nào cần nhắc trong tương lai
    if (!nextTask || !nextTask.remind_time) {
      console.log("[Telegram Scheduler] 💤 Không có công việc nào cần nhắc nhở tiếp theo. Scheduler đang tạm nghỉ.");
      return;
    }

    const now = Date.now();
    const targetTime = nextTask.remind_time.getTime();
    const delay = Math.max(0, targetTime - now);
    const safeDelay = Math.min(delay, MAX_TIMEOUT_MS);

    nextScheduledTime = targetTime;
    const taskOwner = nextTask.schedule?.user?.name || "Người dùng";
    const delaySeconds = Math.round(safeDelay / 1000);

    console.log(
      `[Telegram Scheduler] ⏱️ Đã hẹn giờ cho task "${nextTask.title}" (${taskOwner}) lúc ${nextTask.remind_time.toLocaleString("vi-VN")} (sau ${delaySeconds}s).`
    );

    // 4. Kích hoạt timer chính xác đến thời điểm đó
    currentTimer = setTimeout(async () => {
      console.log(`[Telegram Scheduler] ⏰ Đến giờ nhắc nhở cho task "${nextTask.title}"!`);
      await scheduleNextReminder();
    }, safeDelay);
  } catch (error) {
    console.error("[Telegram Scheduler] Lỗi khi lập lịch nhắc nhở tiếp theo:", error);
  }
};

/**
 * Được gọi mỗi khi có công việc được Tạo mới, Chỉnh sửa hoặc Xóa
 * để đồng bộ lại Timer ngay lập tức nếu cần.
 */
export const notifyTaskScheduleChanged = (): void => {
  // Lập lịch lại trong tick tiếp theo
  setImmediate(() => {
    scheduleNextReminder();
  });
};

/**
 * Khởi động Scheduler khi server bật
 */
export const initTelegramReminderScheduler = async (): Promise<void> => {
  console.log("🚀 [Telegram Scheduler] Khởi động trình hẹn giờ động (Dynamic In-Memory Timer) thành công!");
  await scheduleNextReminder();
};
