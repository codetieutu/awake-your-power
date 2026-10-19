export interface Schedule {
  id: number;
  user_id: number;
  datetime: Date;
  diary?: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface CreateScheduleDTO {
  user_id?: number;
  datetime: string | Date;
  diary?: string;
}

export type UpdateScheduleDTO = Partial<CreateScheduleDTO>;

