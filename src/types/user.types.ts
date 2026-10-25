export type UserRole = "admin" | "user";
export type UserStatus = "active" | "inactive" | "banned";

export interface User {
  id: number;
  email: string;
  google_id?: string | null;
  name: string;
  avatar_url?: string | null;
  telegram_chat_id?: string | null;
  role: UserRole;
  status: UserStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface AllowedEmail {
  id: number;
  email: string;
  createdAt: Date;
}

export type CreateUserDTO = {
  email: string;
  name: string;
  google_id?: string | null;
  avatar_url?: string | null;
  telegram_chat_id?: string | null;
  role?: UserRole;
  status?: UserStatus;
};

export type UpdateUserDTO = Partial<CreateUserDTO>;

export interface UpdateProfileDTO {
  name?: string;
  avatar_url?: string | null;
  telegram_chat_id?: string | null;
}

