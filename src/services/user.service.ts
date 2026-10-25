import prisma from "../config/prisma.js";
import { CreateUserDTO, UpdateUserDTO, UpdateProfileDTO } from "../types/user.types.js";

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

export const updateUserProfile = async (userId: number, data: UpdateProfileDTO) => {
  const updateData: {
    name?: string;
    avatar_url?: string | null;
    telegram_chat_id?: string | null;
  } = {};

  if (data.name !== undefined) {
    const trimmedName = data.name.trim();
    if (!trimmedName) {
      throw new Error("Tên người dùng không được để trống");
    }
    updateData.name = trimmedName;
  }

  if (data.avatar_url !== undefined) {
    updateData.avatar_url = data.avatar_url?.trim() || null;
  }

  if (data.telegram_chat_id !== undefined) {
    updateData.telegram_chat_id = data.telegram_chat_id?.trim() || null;
  }

  return await prisma.user.update({
    where: { id: userId },
    data: updateData,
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
