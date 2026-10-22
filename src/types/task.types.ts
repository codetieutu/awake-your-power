export type TaskStatus = "pending" | "happening" | "timeout" | "completed";
export type TaskCategory = "work" | "study" | "personal" | "relax";
export type TaskPriority = "low" | "medium" | "high";

export interface Task {
  id: number;
  schedule_id: number;
  title: string;
  note?: string | null;
  category: TaskCategory;
  priority: TaskPriority;
  status: TaskStatus;
  start?: Date | null;
  end?: Date | null;
  remind_time?: Date | null;
  remind_sent?: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreateTaskDTO {
  schedule_id?: number;
  date?: string; // YYYY-MM-DD
  title: string;
  note?: string;
  category?: TaskCategory;
  priority?: TaskPriority;
  status?: TaskStatus;
  start?: string | Date;
  end?: string | Date;
  remind_time?: string | Date;
  remind?: boolean;
  remindTimeMinutes?: number;
}

export type UpdateTaskDTO = Partial<CreateTaskDTO>;
