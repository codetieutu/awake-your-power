export type UserRole = "admin" | "user";
export type UserStatus = "active" | "inactive" | "banned";

export interface User {
  id: number;
  email: string;
  google_id?: string | null;
  name: string;
  avatar_url?: string | null;
  role: UserRole;
  status: UserStatus;
  created_at: Date;
  updated_at: Date;
}

export type CreateUserDTO = Omit<User, "id" | "created_at" | "updated_at">;
export type UpdateUserDTO = Partial<CreateUserDTO>;

