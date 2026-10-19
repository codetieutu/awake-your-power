import prisma from "../config/prisma.js";
import { CreateScheduleDTO } from "../types/schedule.types.js";

export const getAllSchedules = async (userId?: number) => {
  return await prisma.schedule.findMany({
    where: userId ? { user_id: userId } : undefined,
    include: {
      tasks: true,
    },
    orderBy: {
      datetime: "asc",
    },
  });
};

export const getScheduleById = async (id: number) => {
  return await prisma.schedule.findUnique({
    where: { id },
    include: {
      tasks: true,
    },
  });
};

export const createNewSchedule = async (scheduleData: CreateScheduleDTO) => {
  return await prisma.schedule.create({
    data: {
      user_id: scheduleData.user_id || 1,
      datetime: new Date(scheduleData.datetime),
      diary: scheduleData.diary,
    },
    include: {
      tasks: true,
    },
  });
};
