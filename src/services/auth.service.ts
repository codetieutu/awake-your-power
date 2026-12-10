import prisma from "../config/prisma.js";
import { config } from "../config/index.js";
import jwt, { SignOptions } from "jsonwebtoken";

export interface GoogleUserProfile {
  google_id: string;
  email: string;
  name: string;
  avatar_url?: string | null;
}

export interface AuthResult {
  user: any;
  isBanned: boolean;
  token?: string;
  message?: string;
}

// Tạo URL chuyển hướng đăng nhập Google OAuth 2.0
export const getGoogleAuthUrl = (): string => {
  if (!config.googleClientId) {
    return "";
  }

  const rootUrl = "https://accounts.google.com/o/oauth2/v2/auth";
  const params = new URLSearchParams({
    client_id: config.googleClientId,
    redirect_uri: config.googleCallbackUrl,
    response_type: "code",
    scope: "openid email profile",
    access_type: "offline",
    prompt: "select_account",
  });
  return `${rootUrl}?${params.toString()}`;
};

// Đổi mã authorization code lấy thông tin người dùng từ Google
export const getGoogleUserFromCode = async (code: string): Promise<GoogleUserProfile> => {
  const tokenUrl = "https://oauth2.googleapis.com/token";
  const params = new URLSearchParams({
    code,
    client_id: config.googleClientId,
    client_secret: config.googleClientSecret,
    redirect_uri: config.googleCallbackUrl,
    grant_type: "authorization_code",
  });

  const tokenRes = await fetch(tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });

  const tokenData = await tokenRes.json();
  if (!tokenRes.ok) {
    throw new Error(tokenData.error_description || tokenData.error || "Không thể lấy token từ Google");
  }

  const userRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });

  if (!userRes.ok) {
    throw new Error("Không thể lấy thông tin tài khoản từ Google");
  }

  const googleUser = await userRes.json();
  return {
    google_id: googleUser.sub,
    email: googleUser.email,
    name: googleUser.name || googleUser.email.split("@")[0],
    avatar_url: googleUser.picture || null,
  };
};

// Xác thực Google Credential Token (nếu dùng Google Identity Services button)
export const getGoogleUserFromCredential = async (credential: string): Promise<GoogleUserProfile> => {
  const verifyUrl = `https://oauth2.googleapis.com/tokeninfo?id_token=${credential}`;
  const res = await fetch(verifyUrl);
  const data = await res.json();

  if (!res.ok || data.error) {
    throw new Error(data.error_description || "Token Google không hợp lệ");
  }

  return {
    google_id: data.sub,
    email: data.email,
    name: data.name || data.email.split("@")[0],
    avatar_url: data.picture || null,
  };
};

// Sinh JWT token
export const generateToken = (user: { id: number; email: string; role: string; status: string }): string => {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      status: user.status,
    },
    config.jwtSecret,
    { expiresIn: config.tokenExpired as SignOptions["expiresIn"] }
  );
};

/**
 * Xử lý nghiệp vụ đăng nhập với Google:
 * 1. Kiểm tra email đã có trong bảng User chưa.
 * 2. Nếu chưa có trong User, kiểm tra xem email đã được thêm vào trước trong bảng AllowedEmail chưa:
 *    - Nếu ĐÃ ĐƯỢC THÊM TRƯỚC: tạo tài khoản mới với status: "active".
 *    - Nếu CHƯA ĐƯỢC THÊM: tạo tài khoản mới với status: "banned".
 * 3. Nếu tài khoản có status: "banned" -> từ chối truy cập.
 */
export const handleGoogleLogin = async (googleUser: GoogleUserProfile): Promise<AuthResult> => {
  const normalizedEmail = googleUser.email.trim().toLowerCase();

  // 1. Tìm user hiện có theo email
  let existingUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (existingUser) {
    // Nếu user đã tồn tại nhưng chưa có google_id (ví dụ admin đã thêm trước vào bảng User)
    if (!existingUser.google_id) {
      existingUser = await prisma.user.update({
        where: { id: existingUser.id },
        data: {
          google_id: googleUser.google_id,
          avatar_url: googleUser.avatar_url || existingUser.avatar_url,
          name: existingUser.name || googleUser.name,
        },
      });
    }

    // Nếu tài khoản đang ở trạng thái banned
    if (existingUser.status === "banned") {
      return {
        user: existingUser,
        isBanned: true,
        message: "Tài khoản của bạn chưa được cấp phép hoặc đã bị khóa (Status: banned).",
      };
    }

    // Tài khoản hợp lệ
    const token = generateToken(existingUser);
    return {
      user: existingUser,
      isBanned: false,
      token,
    };
  }

  // 2. Nếu user chưa có trong hệ thống, kiểm tra danh sách email được thêm trước (AllowedEmail)
  const isPreAdded = await prisma.allowedEmail.findUnique({
    where: { email: normalizedEmail },
  });

  if (isPreAdded) {
    // Email đã được thêm trước -> Tạo tài khoản với status 'active'
    const newUser = await prisma.user.create({
      data: {
        email: normalizedEmail,
        name: googleUser.name,
        google_id: googleUser.google_id,
        avatar_url: googleUser.avatar_url,
        role: "user",
        status: "active",
      },
    });

    const token = generateToken(newUser);
    return {
      user: newUser,
      isBanned: false,
      token,
    };
  } else {
    // Email CHƯA được thêm trước -> Tạo tài khoản với status 'banned'
    const bannedUser = await prisma.user.create({
      data: {
        email: normalizedEmail,
        name: googleUser.name,
        google_id: googleUser.google_id,
        avatar_url: googleUser.avatar_url,
        role: "user",
        status: "banned",
      },
    });

    return {
      user: bannedUser,
      isBanned: true,
      message:
        "Email này chưa được cấp phép trước trong hệ thống. Tài khoản đã được tạo với trạng thái KHÓA (banned). Vui lòng liên hệ quản trị viên.",
    };
  }
};

// Quản lý danh sách email được cấp phép trước (AllowedEmail)
export const addAllowedEmail = async (email: string) => {
  const normalizedEmail = email.trim().toLowerCase();
  return await prisma.allowedEmail.upsert({
    where: { email: normalizedEmail },
    update: {},
    create: { email: normalizedEmail },
  });
};

export const getAllAllowedEmails = async () => {
  return await prisma.allowedEmail.findMany({
    orderBy: { createdAt: "desc" },
  });
};

export const removeAllowedEmail = async (email: string) => {
  return await prisma.allowedEmail.delete({
    where: { email: email.trim().toLowerCase() },
  });
};

