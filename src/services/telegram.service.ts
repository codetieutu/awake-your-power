import cron, { ScheduledTask } from "node-cron";
import { config } from "../config/index.js";
import prisma from "../config/prisma.js";

// Khóa chống chồng chéo khi worker polling đang chạy
let isPolling = false;
let pollingCronJob: ScheduledTask | null = null;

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
export const formatTaskReminderMessage = (task: any, user: any, reminder?: any): string => {
  const categoryMap: Record<string, string> = {
    work: "💼 Công việc",
    study: "📚 Học tập",
    personal: "👤 Cá nhân",
    relax: "☕ Nghỉ ngơi",
    sleep: "😴 Giấc ngủ",
    wake_up: "⏰ Thức dậy",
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

  const dateStr = formatDate(task.start || task.deadline || reminder?.remind_at);
  const catText = categoryMap[task.category] || "💼 Công việc";
  const prioText = priorityMap[task.priority] || "🟡 Trung bình";
  const noteText = task.note ? task.note : "Không có ghi chú thêm.";
  const userName = user?.name || "Bạn";

  const targetTime = task.start || task.deadline;
  const diffMinutes =
    targetTime && reminder?.remind_at
      ? Math.round((new Date(targetTime).getTime() - new Date(reminder.remind_at).getTime()) / 60000)
      : (task.remind_offsets ? parseInt(task.remind_offsets, 10) : 0);

  const isAdvanceReminder = diffMinutes > 0;
  const header = isAdvanceReminder
    ? `🔔 <b>NHẮC NHỞ: SẮP ĐẾN GIỜ (Trước ${diffMinutes} phút)</b>`
    : `⏰ <b>NHẮC NHỞ: ĐÃ ĐẾN GIỜ THỰC HIỆN!</b>`;
  const tipText = isAdvanceReminder
    ? `<i>💡 Hãy chuẩn bị và hoàn thành công việc đúng tiến độ nhé!</i>`
    : `<i>💡 Đã đến giờ diễn ra công việc. Chúc bạn thực hiện hiệu quả và đúng tiến độ!</i>`;

  return `${header}
━━━━━━━━━━━━━━━━━━━━
📌 <b>Công việc:</b> ${task.title}
📅 <b>Ngày:</b> ${dateStr}
${timeInfo}
🏷️ <b>Danh mục:</b> ${catText}
🎯 <b>Độ ưu tiên:</b> ${prioText}
📝 <b>Ghi chú:</b> ${noteText}
👤 <b>Người nhận:</b> ${userName}
━━━━━━━━━━━━━━━━━━━━
${tipText}`;
};

/**
 * Quét (Polling) và xử lý các bản ghi Reminder đến hạn trong cơ sở dữ liệu
 */
export const pollAndSendDueReminders = async (): Promise<number> => {
  if (isPolling) {
    return 0;
  }
  isPolling = true;

  try {
    const now = new Date();

    // 1. Quét các reminder đến hạn (status = pending và remind_at <= now)
    const dueReminders = await prisma.reminder.findMany({
      where: {
        status: "pending",
        remind_at: {
          lte: now,
        },
        task: {
          status: {
            notIn: ["completed", "deleted"],
          },
        },
      },
      include: {
        task: {
          include: {
            schedule: {
              include: {
                user: true,
              },
            },
          },
        },
      },
      orderBy: {
        remind_at: "asc",
      },
      take: 50,
    });

    if (dueReminders.length === 0) {
      return 0;
    }

    // 2. Chuyển trạng thái sang processing để tránh duplicate
    const reminderIds = dueReminders.map((r) => r.id);
    await prisma.reminder.updateMany({
      where: {
        id: { in: reminderIds },
        status: "pending",
      },
      data: {
        status: "processing",
      },
    });

    let sentCount = 0;

    for (const reminder of dueReminders) {
      const task = reminder.task;
      const user = task?.schedule?.user;
      const userChatId = user?.telegram_chat_id;

      // Nếu task đã bị hủy/xong giữa chừng
      if (!task || task.status === "completed" || task.status === "deleted") {
        await prisma.reminder.update({
          where: { id: reminder.id },
          data: { status: "cancelled" },
        });
        continue;
      }

      if (!userChatId) {
        console.warn(
          `[Telegram Polling] Người dùng "${user?.name || "Không rõ"}" (ID: ${user?.id}) chưa cài đặt telegram_chat_id. Đánh dấu thất bại.`
        );
        await prisma.reminder.update({
          where: { id: reminder.id },
          data: { status: "failed" },
        });
        continue;
      }

      const message = formatTaskReminderMessage(task, user, reminder);
      const success = await sendTelegramMessage(userChatId, message);

      if (success) {
        await prisma.reminder.update({
          where: { id: reminder.id },
          data: { status: "sent" },
        });
        sentCount++;
      } else {
        await prisma.reminder.update({
          where: { id: reminder.id },
          data: { status: "failed" },
        });
      }
    }

    return sentCount;
  } catch (error) {
    console.error("[Telegram Polling] Lỗi trong quá trình quét nhắc nhở:", error);
    return 0;
  } finally {
    isPolling = false;
  }
};

/**
 * Kích hoạt quét tức thời (tùy chọn) khi có công việc mới được tạo/cập nhật
 */
export const notifyTaskScheduleChanged = (): void => {
  setImmediate(() => {
    pollAndSendDueReminders().catch((err) => {
      console.error("[Telegram Polling] Lỗi khi kích hoạt quét tức thì:", err);
    });
  });
};

/**
 * Tự động đồng bộ tạo reminder cho các task trong database chưa có reminder
 * (Đảm bảo cả các task cũ hoặc task không chọn "nhắc trước" vẫn được nhắc khi đến giờ)
 */
export const backfillMissingReminders = async (): Promise<number> => {
  try {
    const now = new Date();
    const thirtyMinsAgo = new Date(now.getTime() - 30 * 60 * 1000);

    const tasksWithoutReminders = await prisma.task.findMany({
      where: {
        status: { notIn: ["completed", "deleted"] },
        OR: [
          { start: { gte: thirtyMinsAgo } },
          { deadline: { gte: thirtyMinsAgo } },
        ],
        reminders: {
          none: {
            status: { in: ["pending", "processing", "sent"] },
          },
        },
      },
    });

    if (tasksWithoutReminders.length === 0) {
      return 0;
    }

    let createdCount = 0;
    for (const task of tasksWithoutReminders) {
      const targetTime = task.start || task.deadline;
      if (!targetTime) continue;

      const offsetMinutes = task.remind_offsets ? parseInt(task.remind_offsets, 10) : 0;
      const remindAt =
        offsetMinutes > 0
          ? new Date(targetTime.getTime() - offsetMinutes * 60 * 1000)
          : new Date(targetTime.getTime());

      if (remindAt.getTime() >= thirtyMinsAgo.getTime()) {
        await prisma.reminder.create({
          data: {
            task_id: task.id,
            remind_at: remindAt,
            status: "pending",
            content: task.title,
          },
        });
        createdCount++;
      }
    }

    if (createdCount > 0) {
      console.log(`[Telegram Polling] Đã tạo bổ sung ${createdCount} bản ghi nhắc nhở đúng giờ cho các công việc hiện có.`);
    }

    return createdCount;
  } catch (error) {
    console.error("[Telegram Polling] Lỗi khi tạo bổ sung nhắc nhở cho task cũ:", error);
    return 0;
  }
};

/**
 * Khởi động Scheduler Polling quét định kỳ từ bảng Reminder
 * Mặc định quét mỗi 30 giây (hoặc có thể cấu hình)
 */
export const initTelegramReminderPolling = (cronSchedule: string = "*/30 * * * * *"): void => {
  console.log("🚀 [Telegram Reminder] Khởi động Reminder Polling Worker (mỗi 30 giây)...");

  // Đồng bộ tạo reminder cho các task cũ chưa có bản ghi, sau đó quét lần đầu
  backfillMissingReminders()
    .then(() => pollAndSendDueReminders())
    .catch((err) => {
      console.error("[Telegram Polling] Lỗi khi khởi động polling:", err);
    });

  // Hủy cron job cũ nếu có
  if (pollingCronJob) {
    pollingCronJob.stop();
  }

  // Lập lịch polling định kỳ
  pollingCronJob = cron.schedule(cronSchedule, async () => {
    await pollAndSendDueReminders();
  });
};

// Giữ lại alias để tương thích với code cũ
export const initTelegramReminderScheduler = initTelegramReminderPolling;
export const processDueReminders = pollAndSendDueReminders;
export const scheduleNextReminder = pollAndSendDueReminders;
