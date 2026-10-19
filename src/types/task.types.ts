export type TaskStatus = "pending" | "happening" | "timeout" | "completed";

export interface Task {
  id: number;
  schedule_id: number;
  title: string;
  note?: string | null;
  status: TaskStatus;
  start?: Date | null;
  end?: Date | null;
  remind_time?: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface CreateTaskDTO {
  schedule_id: number;
  title: string;
  note?: string;
  status?: TaskStatus;
  start?: string | Date;
  end?: string | Date;
  remind_time?: string | Date;
}

export type UpdateTaskDTO = Partial<CreateTaskDTO>;

