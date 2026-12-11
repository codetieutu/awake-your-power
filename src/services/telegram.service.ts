import cron, { ScheduledTask } from "node-cron";
import { config } from "../config/index.js";
import prisma from "../config/prisma.js";
import { ChatCreateInput } from "../generated/prisma/models.js";
import { chatType } from "../generated/prisma/enums.js";

// Khóa chống chồng chéo khi worker polling đang chạy
let isPolling = false;
let pollingCronJob: ScheduledTask | null = null;

/**
 * Gửi tin nhắn đến Telegram Bot qua HTTP API tới chat_id cụ thể của từng người dùng
 */
export const sendTelegramMessage = async (
  chatId: string,
  text: string,
  userId: number,
  type: chatType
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
      signal: AbortSignal.timeout(10000),
    });

    const data = await response.json();
    if (!response.ok || !data.ok) {
      console.error(`[Telegram] Gửi tin nhắn tới Chat ID (${chatId}) thất bại:`, data);
      return false;
    }

    await deleteOldMessenger(userId, type);
    const chatData: ChatCreateInput = {
      chatId,
      messageId: String(data.result.message_id),
      type: "task",
      userId
    }
    await prisma.chat.create({ data: chatData });

    return true;
  } catch (error) {
    console.error("[Telegram] Lỗi kết nối đến Telegram API:", error);
    return false;
  }
};

/**
 * xóa tin nhắn cũ của user
 * @param type phân type để xác định lúc nào xóa
 * @param userID mỗi user chỉ có 1 mess ứng với mỗi type
 */
const deleteOldMessenger = async (userId: number, type: chatType): Promise<boolean> => {
  try {
    const data = await prisma.chat.findFirst({
      where: {
        userId,
        type
      }
    });
    if (data) {
      deleteTelegramMessage(data.chatId, data.messageId);
      await prisma.chat.delete({
        where: { id: data.id }
      })
    }
    return true;
  } catch (error) {
    console.error("lỗi khi xóa tin nhắn cũ")
    return false
  }

}

/**
 * Xóa một tin nhắn trên Telegram
 * @param chatId ID của đoạn chat (BigInt, number hoặc string)
 * @param messageId ID của tin nhắn cần xóa
 * @returns true nếu xóa thành công (hoặc tin nhắn đã không còn tồn tại), false nếu thất bại
 */
async function deleteTelegramMessage(
  chatId: string,
  messageId: string,
): Promise<boolean> {
  try {
    const { telegramBotToken } = config;
    const url = `https://api.telegram.org/bot${telegramBotToken}/deleteMessage`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        chat_id: chatId, // Convert sang string để an toàn với BigInt
        message_id: messageId,
      }),
    });

    const data = await response.json();

    if (!data.ok) {
      // Nếu lỗi do tin nhắn đã bị xóa thủ công trước đó hoặc quá 48h -> coi như đã dọn dẹp xong
      if (data.description?.includes('message to delete not found')) {
        return true;
      }
      await prisma.chat.deleteMany({
        where: {
          chatId,
          messageId
        }
      })
      console.warn(`[Telegram Delete Warning] Chat ${chatId}, Msg ${messageId}:`, data.description);
      return false;
    }

    return true;
  } catch (error) {
    console.error(`[Telegram Delete Error] Chat ${chatId}, Msg ${messageId}:`, error);
    return false;
  }
}

/**
 * Định dạng nội dung tin nhắn nhắc nhở công việc đẹp mắt
 */
const escapeHtml = (s: unknown): string =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const TZ = "Asia/Ho_Chi_Minh";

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

const formatTime = (d?: Date | string | null): string =>
  d
    ? new Date(d).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", timeZone: TZ })
    : "--:--";

const formatDate = (d?: Date | string | null): string =>
  d
    ? new Date(d).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", timeZone: TZ })
    : "";

const formatCountdown = (min: number): string => {
  if (min >= 1440) return `${Math.floor(min / 1440)} NGÀY`;
  if (min >= 60) {
    const h = Math.floor(min / 60);
    const m = min % 60;
    return m ? `${h} GIỜ ${m} PHÚT` : `${h} GIỜ`;
  }
  return `${min} PHÚT`;
};

export const formatTaskReminderMessage = (task: any, _user?: any, reminder?: any): string => {
  const isEndReminder =
    task.type === "time_block" &&
    task.end &&
    reminder?.remind_at &&
    (Math.abs(new Date(reminder.remind_at).getTime() - new Date(task.end).getTime()) < 60000 ||
      (typeof reminder.content === "string" && reminder.content.toLowerCase().includes("kết thúc")));

  const targetTime = isEndReminder ? task.end : (task.start || task.deadline);

  // Số phút còn lại tính từ lúc nhắc đến lúc diễn ra
  const diffMinutes =
    targetTime && reminder?.remind_at
      ? Math.round((new Date(targetTime).getTime() - new Date(reminder.remind_at).getTime()) / 60000)
      : task.remind_offsets
        ? parseInt(task.remind_offsets, 10) || 0
        : 0;

  const isAdvance = diffMinutes > 0;
  const nowLabel =
    task.type === "milestone" ? "ĐẾN GIỜ" : !task.start && task.deadline ? "ĐẾN HẠN" : "BẮT ĐẦU NGAY";

  // Dòng 1: đếm ngược + thời điểm
  const header = isEndReminder
    ? `🏁 <b>HẾT GIỜ / KẾT THÚC</b> · ${formatTime(task.end)}`
    : isAdvance
      ? `⏳ <b>CÒN ${formatCountdown(diffMinutes)}</b> · ${formatTime(targetTime)}`
      : `▶️ <b>${nowLabel}</b> · ${formatTime(targetTime)}`;

  // Dòng 3: thông tin thời gian theo loại task
  const dateStr = formatDate(task.start || task.deadline || reminder?.remind_at);
  let timeLine: string;
  if (task.type === "milestone") {
    timeLine = `📍 ${dateStr}`;
  } else if (task.type === "goal") {
    timeLine = `🎯 Mục tiêu`;
    if (task.deadline) timeLine += ` · hạn ${formatTime(task.deadline)} ${dateStr}`;
  } else if (task.type === "project") {
    timeLine = `📁 Dự án`;
    if (task.deadline) timeLine += ` · hạn ${formatTime(task.deadline)} ${dateStr}`;
  } else {
    timeLine = `🕑 ${formatTime(task.start)} – ${formatTime(task.end)} · ${dateStr}`;
  }

  const cat = categoryMap[task.category] || categoryMap.work;
  const prio = priorityMap[task.priority] || priorityMap.medium;

  const statusSuffix = isEndReminder ? " · ✅ Đã hoàn thành" : "";
  const lines = [
    header,
    `<b>${escapeHtml(task.title)}</b>`,
    timeLine,
    `${cat} · ${prio}${statusSuffix}`,
  ];
  lines.push(`📝 ${escapeHtml(task.note) || "không có ghi chú"}`);

  return lines.join("\n");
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
      // 1. Tự động đánh dấu hoàn thành milestone khi đã ĐẾN GIỜ (start <= now)
      if (task.type === "milestone" && task.start && new Date(task.start) <= now) {
        await prisma.task.updateMany({
          where: {
            id: task.id,
            status: { notIn: ["completed", "deleted"] },
          },
          data: { status: "completed" },
        });
      }

      // 2. Tự động đánh dấu hoàn thành time_block khi đã ĐẾN / QUÁ GIỜ KẾT THÚC (end <= now)
      if (task.type === "time_block" && task.end && new Date(task.end) <= now) {
        await prisma.task.updateMany({
          where: {
            id: task.id,
            status: { notIn: ["completed", "deleted"] },
          },
          data: { status: "completed" },
        });
      }
      if (task.type === "goal" && task.deadline && new Date(task.deadline) <= now) {
        await prisma.task.updateMany({
          where: {
            id: task.id,
            status: { notIn: ["completed", "deleted"] }
          },
          data: { status: "timeout" }
        })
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
      const success = await sendTelegramMessage(userChatId, message, user.id, 'task');
      const data = await prisma.chat.findFirst({
        where: {
          userId: user.id,
          type: 'task'
        }
      })
      if (data) {
        await deleteTelegramMessage(data.chatId, data.messageId,)

      }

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
            content: task.type === "time_block" ? `${task.title} (Bắt đầu)` : task.title,
          },
        });
        createdCount++;
      }

      // Tạo thêm reminder kết thúc cho time_block nếu có end
      if (task.type === "time_block" && task.end && new Date(task.end).getTime() >= thirtyMinsAgo.getTime()) {
        await prisma.reminder.create({
          data: {
            task_id: task.id,
            remind_at: new Date(task.end),
            status: "pending",
            content: `${task.title} (Kết thúc)`,
          },
        });
        createdCount++;
      }
    }

    if (createdCount > 0) {
      console.log(`[Telegram Polling] Đã tạo bổ sung ${createdCount} bản ghi nhắc nhở cho các công việc hiện có.`);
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

  // Lập lịch polling định kỳ với cấu hình chống cảnh báo ảo và tự bù giờ
  pollingCronJob = cron.schedule(
    cronSchedule,
    async () => {
      await pollAndSendDueReminders();
    },
    {
      noOverlap: true,
      suppressMissedWarning: true,
    } as any
  );

  // Lắng nghe sự kiện missed để tự động bù giờ ngay khi máy tỉnh lại (sau Sleep) hoặc hết nghẽn CPU
  if (pollingCronJob && typeof (pollingCronJob as any).on === "function") {
    (pollingCronJob as any).on("execution:missed", () => {
      pollAndSendDueReminders().catch((err) => {
        console.error("[Telegram Polling] Lỗi khi xử lý bù giờ sau missed execution:", err);
      });
    });
  }
};

// Giữ lại alias để tương thích với code cũ
export const initTelegramReminderScheduler = initTelegramReminderPolling;
export const processDueReminders = pollAndSendDueReminders;
export const scheduleNextReminder = pollAndSendDueReminders;
