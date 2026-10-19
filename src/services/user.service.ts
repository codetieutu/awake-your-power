import prisma from "../config/prisma.js";
import { CreateUserDTO } from "../types/user.types.js";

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
