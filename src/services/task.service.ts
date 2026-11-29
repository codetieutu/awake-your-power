import prisma from "../config/prisma.js";
import { ReminderCreateWithoutTaskInput } from "../generated/prisma/models.js";
import { CreateTaskDTO, UpdateTaskDTO, CreateSubtaskDTO, StepStatus, ConflictStrategy, CopyResultDTO } from "../types/task.types.js";
import { getOrCreateScheduleForDate } from "./schedule.service.js";
import { notifyTaskScheduleChanged } from "./telegram.service.js";

const VALID_STEP_STATUSES: StepStatus[] = ["todo", "next", "done", "doing"];

/**
 * Chuẩn hóa dữ liệu Subtask trả về API (bổ sung is_completed tương thích ngược từ status)
 */
const mapSubtaskCompat = (subtask: any) => {
  if (!subtask) return subtask;
  return {
    ...subtask,
    is_completed: subtask.status === "done",
  };
};

/**
 * Chuyển đổi mảng subtasks đầu vào thành dữ liệu tạo mới cho Prisma
 */
const buildSubtasksCreateData = (taskId: number, subtasks: (string | CreateSubtaskDTO)[]) => {
  return subtasks
    .map((st) => {
      if (typeof st === "string") {
        return {
          task_id: taskId,
          title: st.trim(),
          status: "todo" as StepStatus,
        };
      }
      const status: StepStatus =
        st.status && VALID_STEP_STATUSES.includes(st.status)
          ? st.status
          : st.is_completed
            ? "done"
            : "todo";
      return {
        task_id: taskId,
        title: (st.title || "").trim(),
        status,
      };
    })
    .filter((s) => s.title.length > 0);
};

/**
 * Trích xuất giờ HH:mm an toàn từ Date
 */
export const formatTimeToHHMM = (date: Date | string | null | undefined): string | null => {
  if (!date) return null;
  const d = new Date(date);
  if (isNaN(d.getTime())) return null;
  const h = d.getHours().toString().padStart(2, "0");
  const m = d.getMinutes().toString().padStart(2, "0");
  return `${h}:${m}`;
};

/**
 * Kiểm tra xem chuỗi ngày có phải là Thứ 2 không (YYYY-MM-DD)
 */
export const isMondayDate = (dateStr: string): boolean => {
  const parts = dateStr.split("-").map(Number);
  if (parts.length !== 3 || isNaN(parts[0]) || isNaN(parts[1]) || isNaN(parts[2])) return false;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return d.getUTCDay() === 1;
};

/**
 * Cộng thêm số ngày vào chuỗi ngày YYYY-MM-DD an toàn theo chuẩn UTC
 */
export const addDaysToIso = (dateStr: string, days: number): string => {
  const parts = dateStr.split("-").map(Number);
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + days));
  return d.toISOString().split("T")[0];
};

/**
 * Tạo đối tượng Date an toàn từ ngày YYYY-MM-DD và giờ HH:mm
 */
const parseDateTime = (dateStr: string, timeStr?: string | Date | null): Date | null => {
  if (!timeStr) return null;
  if (timeStr instanceof Date) return timeStr;

  // Nếu timeStr đã là chuỗi ISO đầy đủ
  if (timeStr.includes("T") || timeStr.includes("-")) {
    return new Date(timeStr);
  }

  // Nếu timeStr có dạng "HH:mm"
  return new Date(`${dateStr}T${timeStr}:00`);
};

/**
 * Helper ánh xạ dữ liệu Task cùng quan hệ Reminders để đảm bảo tương thích ngược 100% với Frontend
 */
export const mapTaskWithReminderCompat = (task: any) => {
  if (!task) return task;

  const activeReminder =
    task.reminders?.find((r: any) => r.status === "pending" || r.status === "processing") ||
    task.reminders?.[task.reminders.length - 1];

  const targetTime = task.start || task.deadline;

  const diffMinutes =
    targetTime && activeReminder?.remind_at
      ? Math.max(0, Math.round((new Date(targetTime).getTime() - new Date(activeReminder.remind_at).getTime()) / 60000))
      : (task.remind_offsets ? parseInt(task.remind_offsets, 10) : 0);

  // Đánh dấu remind: true (bật nhắc trước) khi có offset nhắc trước > 0
  const isRemindBefore =
    (task.remind_offsets && parseInt(task.remind_offsets, 10) > 0) ||
    diffMinutes > 0;

  return {
    ...task,
    subtasks: Array.isArray(task.subtasks) ? task.subtasks.map(mapSubtaskCompat) : task.subtasks,
    remind: Boolean(isRemindBefore),
    remind_time: activeReminder ? activeReminder.remind_at : null,
    remind_sent: activeReminder ? activeReminder.status === "sent" : false,
    remindTimeMinutes: isRemindBefore ? diffMinutes : 15,
    remind_offsets: task.remind_offsets || (isRemindBefore ? String(diffMinutes) : "0"),
  };
};

export const getAllTasks = async (
  userId: number,
  dateStr?: string,
  scheduleId?: number,
  fromStr?: string,
  toStr?: string,
  groupByDate?: boolean
) => {
  const includeOptions = {
    schedule: true,
    subtasks: {
      orderBy: { id: "asc" as const },
    },
    reminders: {
      where: {
        status: { not: "deleted" as const },
      },
      orderBy: {
        remind_at: "asc" as const,
      },
    },
  };

  let tasks: any[];

  if (scheduleId) {
    tasks = await prisma.task.findMany({
      where: {
        schedule_id: scheduleId,
        status: { not: "deleted" },
        schedule: {
          user_id: userId,
        },
      },
      include: includeOptions,
      orderBy: {
        start: "asc",
      },
    });
  } else if (fromStr && toStr) {
    const fromDate = new Date(`${fromStr}T00:00:00.000Z`);
    const toDate = new Date(`${toStr}T00:00:00.000Z`);

    if (isNaN(fromDate.getTime()) || isNaN(toDate.getTime())) {
      const err: any = new Error("Định dạng ngày 'from' hoặc 'to' không hợp lệ (YYYY-MM-DD)");
      err.statusCode = 400;
      throw err;
    }

    if (fromDate > toDate) {
      const err: any = new Error("Ngày 'from' phải nhỏ hơn hoặc bằng ngày 'to'");
      err.statusCode = 400;
      throw err;
    }

    const diffDays = Math.round((toDate.getTime() - fromDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    if (diffDays > 31) {
      const err: any = new Error("Khoảng thời gian tìm kiếm không được vượt quá 31 ngày");
      err.statusCode = 400;
      throw err;
    }

    const toNextDate = new Date(toDate);
    toNextDate.setDate(toNextDate.getDate() + 1);

    tasks = await prisma.task.findMany({
      where: {
        status: { not: "deleted" },
        schedule: {
          user_id: userId,
          datetime: {
            gte: fromDate,
            lt: toNextDate,
          },
        },
      },
      include: includeOptions,
      orderBy: {
        start: "asc",
      },
    });
  } else if (dateStr) {
    const targetDate = new Date(`${dateStr}T00:00:00.000Z`);
    const nextDate = new Date(targetDate);
    nextDate.setDate(nextDate.getDate() + 1);

    tasks = await prisma.task.findMany({
      where: {
        status: { not: "deleted" },
        schedule: {
          user_id: userId,
          datetime: {
            gte: targetDate,
            lt: nextDate,
          },
        },
      },
      include: includeOptions,
      orderBy: {
        start: "asc",
      },
    });
  } else {
    // Lấy tất cả các task của người dùng
    tasks = await prisma.task.findMany({
      where: {
        status: { not: "deleted" },
        schedule: {
          user_id: userId,
        },
      },
      include: includeOptions,
      orderBy: {
        start: "asc",
      },
    });
  }

  const mappedTasks = tasks.map(mapTaskWithReminderCompat);

  // Sắp xếp nhất quán theo ngày lịch rồi đến thời gian bắt đầu / hạn
  mappedTasks.sort((a: any, b: any) => {
    const dateA = a.schedule?.datetime ? new Date(a.schedule.datetime).getTime() : 0;
    const dateB = b.schedule?.datetime ? new Date(b.schedule.datetime).getTime() : 0;
    if (dateA !== dateB) return dateA - dateB;

    const timeA = a.start ? new Date(a.start).getTime() : (a.deadline ? new Date(a.deadline).getTime() : 0);
    const timeB = b.start ? new Date(b.start).getTime() : (b.deadline ? new Date(b.deadline).getTime() : 0);
    return timeA - timeB;
  });

  if (groupByDate) {
    const grouped: Record<string, any[]> = {};
    mappedTasks.forEach((t: any) => {
      const dStr = t.schedule?.datetime
        ? new Date(t.schedule.datetime).toISOString().split("T")[0]
        : (t.date || (t.start ? new Date(t.start).toISOString().split("T")[0] : ""));
      if (!grouped[dStr]) grouped[dStr] = [];
      grouped[dStr].push(t);
    });
    return grouped;
  }

  return mappedTasks;
};

export const getTaskById = async (id: number, userId: number) => {
  const task = await prisma.task.findFirst({
    where: {
      id,
      schedule: {
        user_id: userId,
      },
    },
    include: {
      subtasks: {
        orderBy: { id: "asc" as const },
      },
      reminders: {
        where: {
          status: { not: "deleted" as const },
        },
        orderBy: {
          remind_at: "asc" as const,
        },
      },
    },
  });

  return task ? mapTaskWithReminderCompat(task) : null;
};

/**
 * Hàm lõi tạo Task dùng chung cho cả tạo mới thông thường lẫn các luồng sao chép (copy-day, copy-week)
 * Đảm bảo 100% logic tạo Reminder, tính toán thời gian, subtask đồng bộ nhất quán.
 */
export const createTaskCore = async (
  userId: number,
  taskData: CreateTaskDTO,
  client: any = prisma,
  options?: { onlyFutureReminders?: boolean }
) => {
  const dateStr = taskData.date || new Date().toISOString().split("T")[0];

  // 1. Tìm hoặc tạo Schedule cho ngày tương ứng (sử dụng client/transaction tương ứng)
  let scheduleId = taskData.schedule_id;
  if (!scheduleId) {
    const schedule = await getOrCreateScheduleForDate(userId, dateStr, client);
    scheduleId = schedule.id;
  }

  // 2. Tính toán thời gian bắt đầu, kết thúc, hạn chót
  const startDate = parseDateTime(dateStr, taskData.start);
  const endDate = parseDateTime(dateStr, taskData.end);
  const deadlineDate = taskData.deadline ? parseDateTime(dateStr, taskData.deadline) : null;

  // 3. Tính toán thời điểm nhắc nhở và tạo Reminder
  const minutesBefore = taskData.remind
    ? (taskData.remindTimeMinutes !== undefined ? taskData.remindTimeMinutes : 15)
    : 0;
  const targetTime = startDate || deadlineDate;
  const remindData: ReminderCreateWithoutTaskInput[] = [];
  const now = new Date();

  if (targetTime) {
    const remindAt = new Date(targetTime.getTime() - minutesBefore * 60 * 1000);
    // Nếu bật onlyFutureReminders thì chỉ tạo reminder khi thời điểm nhắc ở tương lai
    if (!options?.onlyFutureReminders || remindAt > now) {
      remindData.push({
        remind_at: remindAt,
        status: "pending",
        content: taskData.type === "time_block" ? `${taskData.title} (Bắt đầu)` : taskData.title,
      });
    }
  }

  // Với time_block: tạo thêm nhắc nhở vào lúc kết thúc nếu có endDate
  if (taskData.type === "time_block" && endDate) {
    if (!options?.onlyFutureReminders || endDate > now) {
      remindData.push({
        remind_at: endDate,
        status: "pending",
        content: `${taskData.title} (Kết thúc)`,
      });
    }
  }

  const newTask = await client.task.create({
    data: {
      schedule_id: scheduleId,
      title: taskData.title,
      note: taskData.note || null,
      category: taskData.category || "work",
      priority: taskData.priority || "medium",
      status: taskData.status || "pending",
      type: taskData.type || "time_block",
      start: startDate,
      end: endDate,
      deadline: deadlineDate,
      remind_offsets: minutesBefore.toString(),
      repeat_rule: taskData.repeat_rule || null,
      repeat_days: taskData.repeat_days || null,
      repeat_until: taskData.repeat_until ? new Date(taskData.repeat_until) : null,
      target_value: taskData.target_value !== undefined ? taskData.target_value : 1,
      current_value: taskData.current_value !== undefined ? taskData.current_value : 0,
      unit: taskData.unit || null,

      ...(remindData.length > 0
        ? {
          reminders: {
            create: remindData,
          },
        }
        : {}),
    },
    include: {
      reminders: {
        where: { status: { not: "deleted" } },
        orderBy: { remind_at: "asc" },
      },
      subtasks: {
        orderBy: { id: "asc" as const },
      },
    },
  });

  // Tạo danh sách Subtasks nếu có
  if (Array.isArray(taskData.subtasks) && taskData.subtasks.length > 0) {
    const subtasksToCreate = buildSubtasksCreateData(newTask.id, taskData.subtasks);

    if (subtasksToCreate.length > 0) {
      await client.subtask.createMany({ data: subtasksToCreate });
    }
  }

  return newTask;
};

export const createNewTask = async (userId: number, taskData: CreateTaskDTO) => {
  const newTask = await createTaskCore(userId, taskData, prisma);

  // Thông báo tới hệ thống Polling Worker
  notifyTaskScheduleChanged();

  return mapTaskWithReminderCompat(newTask);
};

/**
 * Helper so sánh xung đột giữa task đích và task sao chép:
 * Trùng title (không phân biệt hoa thường, bỏ khoảng trắng thừa) VÀ cùng giờ bắt đầu (hoặc cả 2 đều không có giờ bắt đầu)
 */
const checkTaskConflict = (existingTask: any, newTitle: string, newStartHHMM: string | null): boolean => {
  const sameTitle = existingTask.title.trim().toLowerCase() === newTitle.trim().toLowerCase();
  const existingStartHHMM = formatTimeToHHMM(existingTask.start);
  const sameStart = existingStartHHMM === newStartHHMM;
  return sameTitle && sameStart;
};

/**
 * Xử lý sao chép danh sách task giữa các cặp ngày (fromDate -> toDate)
 */
const copyTasksBetweenPairs = async (
  userId: number,
  pairs: Array<{ fromDate: string; toDate: string }>,
  onConflict: ConflictStrategy = "skip",
  dryRun: boolean = false,
  txClient: any = prisma
): Promise<CopyResultDTO> => {
  let totalCreated = 0;
  let totalSkipped = 0;
  const createdTaskIds: number[] = [];

  // 1. Kiểm tra tổng số task tiềm năng sao chép
  let totalTasksCount = 0;
  const sourceTasksCache: Record<string, any[]> = {};

  for (const pair of pairs) {
    if (!sourceTasksCache[pair.fromDate]) {
      const srcTasks = await txClient.task.findMany({
        where: {
          schedule: {
            user_id: userId,
            datetime: {
              gte: new Date(`${pair.fromDate}T00:00:00.000Z`),
              lt: new Date(`${pair.fromDate}T23:59:59.999Z`),
            },
          },
          status: { not: "deleted" },
        },
        include: {
          subtasks: { orderBy: { id: "asc" } },
          reminders: { where: { status: { not: "deleted" } } },
        },
        orderBy: { start: "asc" },
      });
      sourceTasksCache[pair.fromDate] = srcTasks;
    }
    totalTasksCount += sourceTasksCache[pair.fromDate].length;
  }

  // Giới hạn tối đa 200 task mỗi lần sao chép
  if (totalTasksCount > 200) {
    const err: any = new Error("Số lượng công việc sao chép vượt quá giới hạn tối đa (200 việc)");
    err.statusCode = 400;
    throw err;
  }

  // 2. Thực hiện sao chép cho từng cặp ngày
  for (const pair of pairs) {
    const srcTasks = sourceTasksCache[pair.fromDate] || [];
    if (srcTasks.length === 0) continue;

    let targetExistingTasks: any[] = [];
    if (onConflict === "skip") {
      targetExistingTasks = await txClient.task.findMany({
        where: {
          schedule: {
            user_id: userId,
            datetime: {
              gte: new Date(`${pair.toDate}T00:00:00.000Z`),
              lt: new Date(`${pair.toDate}T23:59:59.999Z`),
            },
          },
          status: { not: "deleted" },
        },
        select: {
          id: true,
          title: true,
          start: true,
          deadline: true,
        },
      });
    }

    for (const src of srcTasks) {
      const startHHMM = formatTimeToHHMM(src.start);
      const endHHMM = formatTimeToHHMM(src.end);
      const deadlineHHMM = formatTimeToHHMM(src.deadline);

      // Kiểm tra xung đột nếu chọn onConflict = "skip"
      if (onConflict === "skip") {
        const isConflict = targetExistingTasks.some((t) =>
          checkTaskConflict(t, src.title, startHHMM)
        );
        if (isConflict) {
          totalSkipped++;
          continue;
        }
      }

      if (dryRun) {
        totalCreated++;
        // Cập nhật targetExistingTasks trong bộ nhớ khi dryRun để phát hiện trùng nội bộ
        if (onConflict === "skip") {
          targetExistingTasks.push({
            title: src.title,
            start: startHHMM ? new Date(`${pair.toDate}T${startHHMM}:00`) : null,
          });
        }
        continue;
      }

      // Chuẩn bị dữ liệu task mới: giữ nguyên giờ trong ngày, đổi ngày sang toDate
      const offsetMinutes = src.remind_offsets ? parseInt(src.remind_offsets, 10) : 0;
      const newTaskPayload: CreateTaskDTO = {
        title: src.title,
        note: src.note,
        category: src.category,
        priority: src.priority,
        status: "pending",
        type: src.type,
        date: pair.toDate,
        start: startHHMM ? `${pair.toDate}T${startHHMM}:00` : null,
        end: endHHMM ? `${pair.toDate}T${endHHMM}:00` : null,
        deadline: deadlineHHMM ? `${pair.toDate}T${deadlineHHMM}:00` : null,
        target_value: src.target_value,
        current_value: 0,
        unit: src.unit,
        remind: offsetMinutes > 0,
        remindTimeMinutes: offsetMinutes > 0 ? offsetMinutes : 15,
        subtasks: Array.isArray(src.subtasks)
          ? src.subtasks.map((st: any) => ({
              title: st.title,
              status: "todo" as StepStatus,
            }))
          : undefined,
      };

      const created = await createTaskCore(userId, newTaskPayload, txClient, {
        onlyFutureReminders: true,
      });

      totalCreated++;
      createdTaskIds.push(created.id);

      if (onConflict === "skip") {
        targetExistingTasks.push({
          title: created.title,
          start: created.start,
        });
      }
    }
  }

  return {
    created: totalCreated,
    skipped: totalSkipped,
    createdTaskIds: dryRun ? [] : createdTaskIds,
    dryRun,
  };
};

/**
 * Sao chép toàn bộ công việc từ một ngày (fromDate) sang danh sách ngày (toDates)
 */
export const copyDayTasks = async (
  userId: number,
  fromDate: string,
  toDates: string[],
  onConflict: ConflictStrategy = "skip"
): Promise<CopyResultDTO> => {
  if (!fromDate || !/^\d{4}-\d{2}-\d{2}$/.test(fromDate)) {
    const err: any = new Error("Định dạng fromDate không hợp lệ (YYYY-MM-DD)");
    err.statusCode = 400;
    throw err;
  }

  if (!Array.isArray(toDates) || toDates.length === 0) {
    const err: any = new Error("Danh sách toDates không được rỗng");
    err.statusCode = 400;
    throw err;
  }

  for (const d of toDates) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) {
      const err: any = new Error(`Định dạng ngày đích ${d} không hợp lệ (YYYY-MM-DD)`);
      err.statusCode = 400;
      throw err;
    }
  }

  // Không cho phép ngày nguồn trùng với ngày đích
  if (toDates.includes(fromDate)) {
    const err: any = new Error("Ngày đích không được trùng với ngày nguồn");
    err.statusCode = 400;
    throw err;
  }

  const uniqueToDates = Array.from(new Set(toDates));
  const pairs = uniqueToDates.map((target) => ({ fromDate, toDate: target }));

  // Chạy trong Transaction đảm bảo tính toàn vẹn dữ liệu
  const result = await prisma.$transaction(async (tx) => {
    return await copyTasksBetweenPairs(userId, pairs, onConflict, false, tx);
  });

  // Gọi notifyTaskScheduleChanged() đúng 1 lần sau khi transaction commit
  if (result.created > 0) {
    notifyTaskScheduleChanged();
  }

  return result;
};

/**
 * Sao chép toàn bộ công việc của một tuần sang tuần khác (Thứ 2 -> Thứ 2)
 */
export const copyWeekTasks = async (
  userId: number,
  fromWeekStart: string,
  toWeekStart: string,
  onConflict: ConflictStrategy = "skip",
  dryRun: boolean = false
): Promise<CopyResultDTO> => {
  if (!isMondayDate(fromWeekStart) || !isMondayDate(toWeekStart)) {
    const err: any = new Error("fromWeekStart và toWeekStart phải là ngày Thứ 2 hợp lệ (YYYY-MM-DD)");
    err.statusCode = 400;
    throw err;
  }

  if (fromWeekStart === toWeekStart) {
    const err: any = new Error("Tuần đích không được trùng với tuần nguồn");
    err.statusCode = 400;
    throw err;
  }

  // Tạo 7 cặp ngày Thứ 2 -> Chủ nhật
  const pairs = [0, 1, 2, 3, 4, 5, 6].map((i) => ({
    fromDate: addDaysToIso(fromWeekStart, i),
    toDate: addDaysToIso(toWeekStart, i),
  }));

  if (dryRun) {
    return await copyTasksBetweenPairs(userId, pairs, onConflict, true, prisma);
  }

  const result = await prisma.$transaction(async (tx) => {
    return await copyTasksBetweenPairs(userId, pairs, onConflict, false, tx);
  });

  if (result.created > 0) {
    notifyTaskScheduleChanged();
  }

  return result;
};

export const updateExistingTask = async (
  id: number,
  userId: number,
  updateData: UpdateTaskDTO
) => {
  // Kiểm tra quyền sở hữu task
  const existing = await prisma.task.findFirst({
    where: {
      id,
      schedule: {
        user_id: userId,
      },
    },
    include: {
      reminders: {
        where: { status: { not: "deleted" } },
        orderBy: { remind_at: "asc" },
      },
    },
  });

  if (!existing) {
    throw new Error("Không tìm thấy công việc hoặc bạn không có quyền sửa công việc này");
  }

  if (existing.status === "timeout" && updateData.status === "completed") {
    const error: any = new Error("Mục tiêu đã hết thời gian (timeout), không thể chuyển thành hoàn thành");
    error.statusCode = 400;
    throw error;
  }

  const dateStr =
    updateData.date ||
    existing.start?.toISOString().split("T")[0] ||
    new Date().toISOString().split("T")[0];

  const startDate = updateData.start !== undefined ? parseDateTime(dateStr, updateData.start) : existing.start;
  const endDate = updateData.end !== undefined ? parseDateTime(dateStr, updateData.end) : existing.end;
  const deadlineDate = updateData.deadline !== undefined
    ? (updateData.deadline ? new Date(updateData.deadline) : null)
    : existing.deadline;

  // Cập nhật Subtasks nếu có truyền vào
  if (Array.isArray(updateData.subtasks)) {
    await prisma.subtask.deleteMany({ where: { task_id: id } });
    const subtasksToCreate = buildSubtasksCreateData(id, updateData.subtasks);

    if (subtasksToCreate.length > 0) {
      await prisma.subtask.createMany({ data: subtasksToCreate });
    }
  }

  // Xử lý Reminder
  const taskType = updateData.type || existing.type;
  const taskTitle = updateData.title || existing.title;
  const targetTime = startDate || deadlineDate;
  let newRemindOffset = updateData.remind_offsets !== undefined ? updateData.remind_offsets : existing.remind_offsets;
  let shouldUpdateReminder = false;
  let newRemindAt: Date | null = null;

  if (updateData.remind !== undefined) {
    if (updateData.remind && targetTime) {
      const minutesBefore =
        updateData.remindTimeMinutes !== undefined
          ? updateData.remindTimeMinutes
          : updateData.remind_offsets
            ? parseInt(updateData.remind_offsets, 10)
            : 15;
      newRemindAt = new Date(targetTime.getTime() - minutesBefore * 60 * 1000);
      newRemindOffset = String(minutesBefore);
      shouldUpdateReminder = true;
    } else if (!updateData.remind && targetTime) {
      // Người dùng không bật nhắc trước -> VẪN NHẮC ĐÚNG GIỜ KHI ĐẾN MỐC!
      newRemindAt = new Date(targetTime.getTime());
      newRemindOffset = "0";
      shouldUpdateReminder = true;
    } else {
      shouldUpdateReminder = true;
      newRemindAt = null;
      newRemindOffset = null;
    }
  } else if (updateData.remind_time !== undefined) {
    newRemindAt = updateData.remind_time ? new Date(updateData.remind_time) : null;
    newRemindOffset = updateData.remind_offsets !== undefined ? updateData.remind_offsets : (newRemindAt ? "0" : null);
    shouldUpdateReminder = true;
  } else if ((updateData.start !== undefined || updateData.deadline !== undefined) && targetTime) {
    // Nếu đổi thời gian bắt đầu hoặc deadline mà không truyền tham số remind
    const minutesBefore = existing.remind_offsets ? parseInt(existing.remind_offsets, 10) : 0;
    newRemindAt = new Date(targetTime.getTime() - minutesBefore * 60 * 1000);
    newRemindOffset = String(minutesBefore);
    shouldUpdateReminder = true;
  }

  // Nếu có thay đổi mốc giờ kết thúc của time_block
  if (updateData.end !== undefined && taskType === "time_block") {
    shouldUpdateReminder = true;
    if (!newRemindAt && targetTime) {
      const minutesBefore = existing.remind_offsets ? parseInt(existing.remind_offsets, 10) : 0;
      newRemindAt = new Date(targetTime.getTime() - minutesBefore * 60 * 1000);
    }
  }

  if (shouldUpdateReminder) {
    // Xóa/hủy các reminder pending cũ của task này
    await prisma.reminder.deleteMany({
      where: {
        task_id: id,
        status: { in: ["pending", "processing"] },
      },
    });

    const remindersToCreate: Array<{
      task_id: number;
      remind_at: Date;
      status: "pending";
      content: string;
    }> = [];

    if (newRemindAt) {
      remindersToCreate.push({
        task_id: id,
        remind_at: newRemindAt,
        status: "pending",
        content: taskType === "time_block" ? `${taskTitle} (Bắt đầu)` : taskTitle,
      });
    }

    // Với time_block: tạo thêm nhắc nhở kết thúc nếu có endDate
    if (taskType === "time_block" && endDate) {
      remindersToCreate.push({
        task_id: id,
        remind_at: endDate,
        status: "pending",
        content: `${taskTitle} (Kết thúc)`,
      });
    }

    if (remindersToCreate.length > 0) {
      await prisma.reminder.createMany({
        data: remindersToCreate,
      });
    }
  }

  const updatedTask = await prisma.task.update({
    where: { id },
    data: {
      ...(updateData.title && { title: updateData.title }),
      ...(updateData.note !== undefined && { note: updateData.note }),
      ...(updateData.category && { category: updateData.category }),
      ...(updateData.priority && { priority: updateData.priority }),
      ...(updateData.status && { status: updateData.status }),
      ...(updateData.type && { type: updateData.type }),
      ...(updateData.start !== undefined && { start: startDate }),
      ...(updateData.end !== undefined && { end: endDate }),
      ...(updateData.deadline !== undefined && { deadline: deadlineDate }),
      ...(updateData.target_value !== undefined && { target_value: updateData.target_value }),
      ...(updateData.current_value !== undefined && { current_value: updateData.current_value }),
      ...(updateData.unit !== undefined && { unit: updateData.unit }),
      ...(updateData.repeat_rule !== undefined && { repeat_rule: updateData.repeat_rule }),
      ...(updateData.repeat_days !== undefined && { repeat_days: updateData.repeat_days }),
      ...(updateData.repeat_until !== undefined && {
        repeat_until: updateData.repeat_until ? new Date(updateData.repeat_until) : null,
      }),
      remind_offsets: newRemindOffset,
    },
    include: {
      subtasks: {
        orderBy: { id: "asc" },
      },
      reminders: {
        where: { status: { not: "deleted" } },
        orderBy: { remind_at: "asc" },
      },
    },
  });

  // Thông báo tới hệ thống Polling Worker
  notifyTaskScheduleChanged();

  return mapTaskWithReminderCompat(updatedTask);
};

export const toggleTaskCompletion = async (id: number, userId: number) => {
  const existing = await getTaskById(id, userId);
  if (!existing) {
    throw new Error("Không tìm thấy công việc");
  }

  if (existing.status === "timeout") {
    const error: any = new Error("Mục tiêu đã hết thời gian (timeout), không thể chuyển thành hoàn thành");
    error.statusCode = 400;
    throw error;
  }

  const newStatus = existing.status === "completed" ? "pending" : "completed";
  const updated = await prisma.task.update({
    where: { id },
    data: {
      status: newStatus,
    },
    include: {
      subtasks: {
        orderBy: { id: "asc" },
      },
      reminders: {
        where: { status: { not: "deleted" } },
        orderBy: { remind_at: "asc" },
      },
    },
  });

  if (newStatus === "completed") {
    // Khi hoàn thành task: hủy các reminder pending
    await prisma.reminder.updateMany({
      where: { task_id: id, status: "pending" },
      data: { status: "cancelled" },
    });
  } else {
    // Khi mở lại task: nếu có reminder cancelled mà thời gian nhắc còn ở tương lai, khôi phục lại
    await prisma.reminder.updateMany({
      where: {
        task_id: id,
        status: "cancelled",
        remind_at: { gt: new Date() },
      },
      data: { status: "pending" },
    });
  }

  // Thông báo tới hệ thống Polling Worker
  notifyTaskScheduleChanged();

  return mapTaskWithReminderCompat(updated);
};

export const deleteExistingTask = async (id: number, userId: number) => {
  const existing = await getTaskById(id, userId);
  if (!existing) {
    throw new Error("Không tìm thấy công việc hoặc bạn không có quyền xóa công việc này");
  }

  if (existing.status === "deleted") {
    throw new Error("Công việc đã bị xóa");
  }

  const deleted = await prisma.task.update({
    where: { id },
    data: { status: "deleted" },
  });

  // Đánh dấu deleted cho tất cả reminder của task
  await prisma.reminder.updateMany({
    where: { task_id: id },
    data: { status: "deleted" },
  });

  // Thông báo tới hệ thống Polling Worker
  notifyTaskScheduleChanged();

  return deleted;
};

/**
 * Tăng / giảm giá trị tiến độ cho Task dạng Mục tiêu (Loại 3: Goal)
 */
export const incrementTaskTarget = async (id: number, userId: number, delta: number = 1) => {
  const task = await getTaskById(id, userId);
  if (!task) {
    throw new Error("Không tìm thấy công việc hoặc bạn không có quyền");
  }

  if (task.status === "timeout") {
    const error: any = new Error("Mục tiêu đã hết thời gian (timeout), không thể thay đổi tiến độ hoặc chuyển thành hoàn thành");
    error.statusCode = 400;
    throw error;
  }

  const newCurrent = Math.max(0, (task.current_value || 0) + delta);
  const target = task.target_value || 1;
  const isCompleted = newCurrent >= target;

  const updated = await prisma.task.update({
    where: { id },
    data: {
      current_value: newCurrent,
      status: isCompleted ? "completed" : "pending",
    },
    include: {
      subtasks: {
        orderBy: { id: "asc" },
      },
      reminders: {
        where: { status: { not: "deleted" } },
        orderBy: { remind_at: "asc" },
      },
    },
  });

  if (isCompleted) {
    await prisma.reminder.updateMany({
      where: { task_id: id, status: "pending" },
      data: { status: "cancelled" },
    });
  }

  return mapTaskWithReminderCompat(updated);
};

/**
 * Đổi trạng thái của một Subtask (Loại 4: Project)
 * - Nếu truyền nextStatus ("todo" | "next" | "done" | "doing") thì cập nhật trực tiếp theo nextStatus.
 * - Nếu không truyền thì toggle qua lại giữa "done" và "todo".
 */
export const toggleSubtaskCompletion = async (
  subtaskId: number,
  userId: number,
  nextStatus?: StepStatus
) => {
  const subtask = await prisma.subtask.findFirst({
    where: {
      id: subtaskId,
      task: {
        schedule: {
          user_id: userId,
        },
      },
    },
    include: {
      task: {
        include: {
          subtasks: true,
        },
      },
    },
  });

  if (!subtask) {
    throw new Error("Không tìm thấy công việc con hoặc bạn không có quyền");
  }

  if (nextStatus && !VALID_STEP_STATUSES.includes(nextStatus)) {
    const err: any = new Error("Trạng thái công việc con không hợp lệ (todo, next, doing, done)");
    err.statusCode = 400;
    throw err;
  }

  const targetStatus: StepStatus = nextStatus || (subtask.status === "done" ? "todo" : "done");

  const updatedSubtask = await prisma.subtask.update({
    where: { id: subtaskId },
    data: {
      status: targetStatus,
      ...(targetStatus === "done" ? { comletedAt: new Date() } : {}),
    },
  });

  // Kiểm tra xem tất cả các subtask đã hoàn thành ("done") chưa để cập nhật Task cha
  const allSubtasks = await prisma.subtask.findMany({
    where: { task_id: subtask.task_id },
  });
  const allCompleted = allSubtasks.length > 0 && allSubtasks.every((st) => st.status === "done");

  const updatedTask = await prisma.task.update({
    where: { id: subtask.task_id },
    data: {
      status: allCompleted ? "completed" : "pending",
    },
    include: {
      subtasks: {
        orderBy: { id: "asc" },
      },
      reminders: {
        where: { status: { not: "deleted" } },
        orderBy: { remind_at: "asc" },
      },
    },
  });

  if (allCompleted) {
    await prisma.reminder.updateMany({
      where: { task_id: subtask.task_id, status: "pending" },
      data: { status: "cancelled" },
    });
  }

  return {
    subtask: mapSubtaskCompat(updatedSubtask),
    task: mapTaskWithReminderCompat(updatedTask),
  };
};
