import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { config } from "../config/index.js";

export interface AuthenticatedUser {
  id: number;
  email: string;
  role: string;
  status: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

export const requireAuth = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const token = req.cookies?.auth_token || req.headers.authorization?.replace("Bearer ", "");

  if (!token) {
    if (req.accepts("html")) {
      return res.redirect("/login?error=" + encodeURIComponent("Vui lòng đăng nhập để tiếp tục"));
    }
    return res.status(401).json({ success: false, message: "Vui lòng đăng nhập" });
  }

  try {
    const decoded = jwt.verify(token, config.jwtSecret) as AuthenticatedUser;

    if (decoded.status === "banned") {
      res.clearCookie("auth_token");
      if (req.accepts("html")) {
        return res.redirect(
          "/login?error=" + encodeURIComponent("Tài khoản của bạn đã bị khóa (status: banned)")
        );
      }
      return res.status(403).json({ success: false, message: "Tài khoản bị khóa" });
    }
    req.user = decoded;

    next();
  } catch (err) {
    res.clearCookie("auth_token");
    if (req.accepts("html")) {
      return res.redirect("/login?error=" + encodeURIComponent("Phiên đăng nhập đã hết hạn"));
    }
    return res.status(401).json({ success: false, message: "Phiên đăng nhập không hợp lệ" });
  }
};

