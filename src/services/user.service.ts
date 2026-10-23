import prisma from "../config/prisma.js";
import { CreateUserDTO, UpdateUserDTO } from "../types/user.types.js";

export const findUserById = async (id: number) => {
  return await prisma.user.findUnique({
    where: { id },
    include: {
      schedules: true,
    },
  });
};

export const findUserByEmail = async (email: string) => {
  return await prisma.user.findUnique({
    where: { email },
  });
};

export const createNewUser = async (data: CreateUserDTO) => {
  return await prisma.user.create({
    data,
  });
};

export const updateUserTelegramChatId = async (userId: number, telegramChatId: string) => {
  return await prisma.user.update({
    where: { id: userId },
    data: {
      telegram_chat_id: telegramChatId.trim() || null,
    },
  });
};
