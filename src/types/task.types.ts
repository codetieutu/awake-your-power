export type TaskStatus = "pending" | "happening" | "timeout" | "completed" | "deleted";
export type TaskCategory = "work" | "study" | "personal" | "relax" | "sleep" | "wake_up";
export type TaskPriority = "low" | "medium" | "high";
export type TaskType = "time_block" | "milestone" | "goal" | "project";
export type StepStatus = "todo" | "next" | "done" | "doing";
export type ReminderStatus = "pending" | "processing" | "sent" | "failed" | "cancelled" | "deleted";

export interface Reminder {
  id: number;
  task_id: number;
  remind_at: Date;
  status: ReminderStatus;
  content?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface Subtask {
  id: number;
  task_id: number;
  title: string;
  status: StepStatus;
  comletedAt?: Date;
  is_completed?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface Task {
  id: number;
  schedule_id: number;
  title: string;
  note?: string | null;
  category: TaskCategory;
  priority: TaskPriority;
  status: TaskStatus;
  type: TaskType;
  start?: Date | null;
  end?: Date | null;
  deadline?: Date | null;
  repeat_rule?: string | null;
  repeat_days?: string | null;
  repeat_until?: Date | null;
  remind_offsets?: string | null;
  remind_time?: Date | null;
  remind_sent?: boolean;
  target_value?: number | null;
  current_value?: number | null;
  unit?: string | null;
  reminders?: Reminder[];
  subtasks?: Subtask[];
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateSubtaskDTO {
  title: string;
  status?: StepStatus;
  is_completed?: boolean;
}

export interface CreateTaskDTO {
  schedule_id?: number;
  date?: string; // YYYY-MM-DD
  title: string;
  note?: string;
  category?: TaskCategory;
  priority?: TaskPriority;
  status?: TaskStatus;
  type?: TaskType;
  start?: string | Date | null;
  end?: string | Date | null;
  deadline?: string | Date | null;
  repeat_rule?: string | null;
  repeat_days?: string | null;
  repeat_until?: string | Date | null;
  remind_offsets?: string | null;
  remind_time?: string | Date | null;
  remind?: boolean;
  remindTimeMinutes?: number;
  target_value?: number | null;
  current_value?: number | null;
  unit?: string | null;
  subtasks?: (string | CreateSubtaskDTO)[];
}

export type UpdateTaskDTO = Partial<CreateTaskDTO>;

export type ConflictStrategy = "skip" | "add";

export interface CopyDayDTO {
  fromDate: string;
  toDates: string[];
  onConflict?: ConflictStrategy;
}

export interface CopyWeekDTO {
  fromWeekStart: string;
  toWeekStart: string;
  onConflict?: ConflictStrategy;
  dryRun?: boolean;
}

export interface CopyResultDTO {
  created: number;
  skipped: number;
  createdTaskIds?: number[];
  dryRun?: boolean;
}
