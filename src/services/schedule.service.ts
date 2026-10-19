import { Schedule, CreateScheduleDTO } from "../types/schedule.types.js";

export const getAllSchedules = async (): Promise<Schedule[]> => {
  return [];
};

export const createNewSchedule = async (scheduleData: CreateScheduleDTO): Promise<Partial<Schedule>> => {
  return {
    id: 1,
    user_id: scheduleData.user_id || 1,
    datetime: new Date(scheduleData.datetime),
    diary: scheduleData.diary,
    created_at: new Date(),
    updated_at: new Date(),
  };
};

