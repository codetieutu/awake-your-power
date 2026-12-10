import { Request, Response, NextFunction } from "express";
import { config } from "../config/index.js";
import {
  getGoogleAuthUrl,
  getGoogleUserFromCode,
  getGoogleUserFromCredential,
  handleGoogleLogin,
  addAllowedEmail,
  getAllAllowedEmails,
  removeAllowedEmail,
} from "../services/auth.service.js";
import { successResponse, errorResponse } from "../utils/response.js";

const expired = parseInt(config.tokenExpired)

// 1. Display login page (EJS)
export const renderLoginPage = (req: Request, res: Response) => {
  // if user is already logged in, redirect to home page
  if (req.cookies?.auth_token) {
    return res.redirect("/");
  }

  const error = (req.query.error as string) || null;
  const success = (req.query.success as string) || null;
  const googleAuthUrl = getGoogleAuthUrl();

  return res.render("login", {
    googleAuthUrl,
    googleClientId: config.googleClientId,
    error,
    success,
  });
};

// 2. Chuyển hướng người dùng sang trang Google Login
export const redirectToGoogle = (_req: Request, res: Response) => {
  const url = getGoogleAuthUrl();
  if (!url) {
    return res.redirect(
      "/login?error=" +
      encodeURIComponent(
        "Hệ thống chưa được cấu hình GOOGLE_CLIENT_ID trong file .env. Vui lòng cấu hình để tiếp tục."
      )
    );
  }
  return res.redirect(url);
};

// 3. Xử lý Google OAuth Callback khi Google trả về `code`
export const handleGoogleCallback = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { code, error } = req.query;

    if (error) {
      return res.redirect("/login?error=" + encodeURIComponent(`Đăng nhập Google bị hủy: ${error}`));
    }

    if (!code || typeof code !== "string") {
      return res.redirect("/login?error=" + encodeURIComponent("Mã xác thực Google không hợp lệ"));
    }

    // Lấy thông tin user từ Google
    const googleUser = await getGoogleUserFromCode(code);

    // Xử lý logic kiểm tra whitelist & tạo tài khoản (active hoặc banned)
    const result = await handleGoogleLogin(googleUser);

    if (result.isBanned) {
      return res.render("banned", {
        user: result.user,
        message: result.message,
      });
    }

    // Đăng nhập thành công -> lưu token vào cookie

    res.cookie("auth_token", result.token, {
      httpOnly: true,
      secure: config.nodeEnv === "production",
      maxAge: expired * 24 * 60 * 60 * 1000,
      sameSite: "lax",
    });

    return res.redirect("/");
  } catch (err: any) {
    console.error("Lỗi Google Callback:", err);
    return res.redirect(
      "/login?error=" + encodeURIComponent(err.message || "Đăng nhập Google thất bại. Vui lòng thử lại.")
    );
  }
};

// 4. Xử lý token đăng nhập từ nút Google Identity Services (POST /auth/google/credential)
export const handleGoogleCredential = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { credential } = req.body;
    if (!credential) {
      return res.status(400).json({ success: false, message: "Thiếu Google credential token" });
    }

    const googleUser = await getGoogleUserFromCredential(credential);
    const result = await handleGoogleLogin(googleUser);

    if (result.isBanned) {
      return res.status(403).json({
        success: false,
        isBanned: true,
        message: result.message,
        user: result.user,
      });
    }

    res.cookie("auth_token", result.token, {
      httpOnly: true,
      secure: config.nodeEnv === "production",
      maxAge: expired * 24 * 60 * 60 * 1000,
      sameSite: "lax",
    });

    return res.json({
      success: true,
      message: "Đăng nhập thành công",
      user: result.user,
      redirectUrl: "/",
    });
  } catch (err: any) {
    return errorResponse(res, err.message || "Lỗi xác thực Google", 400);
  }
};

// 5. Đăng xuất
export const logout = (_req: Request, res: Response) => {
  res.clearCookie("auth_token");
  return res.redirect("/login?success=" + encodeURIComponent("Đã đăng xuất thành công"));
};

// 6. API Admin thêm trước email vào hệ thống (AllowedEmail)
export const addAllowedEmailApi = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email } = req.body;
    if (!email || !email.includes("@")) {
      return errorResponse(res, "Email không hợp lệ", 400);
    }
    const record = await addAllowedEmail(email);
    return successResponse(res, "Đã thêm email vào danh sách cấp phép thành công", record, 201);
  } catch (err) {
    next(err);
  }
};

// 7. API lấy danh sách email đã được thêm trước
export const listAllowedEmailsApi = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const list = await getAllAllowedEmails();
    return successResponse(res, "Danh sách email được cấp phép", list);
  } catch (err) {
    next(err);
  }
};

// 8. API xóa email khỏi danh sách cấp phép
export const deleteAllowedEmailApi = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const rawEmail = req.params.email;
    const email = Array.isArray(rawEmail) ? rawEmail[0] : rawEmail;
    if (!email) {
      return errorResponse(res, "Thiếu tham số email", 400);
    }
    await removeAllowedEmail(email);
    return successResponse(res, "Đã xóa email khỏi danh sách cấp phép", null);
  } catch (err) {
    next(err);
  }
};