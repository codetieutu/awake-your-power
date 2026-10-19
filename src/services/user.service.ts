import { User } from "../types/user.types.js";

export const findUserById = async (id: number): Promise<Partial<User>> => {
  return {
    id,
    name: "Nguyễn Đức Hà Nha",
    role: "admin",
    status: "active",
  };
};

