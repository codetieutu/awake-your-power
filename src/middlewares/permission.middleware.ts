import { Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { config } from "../config/index.js";
import prisma from "../config/prisma.js";
import { AuthenticatedRequest, AuthenticatedUser } from "./auth.middleware.js";

/**
 * Kiểm tra xem người dùng có sở hữu mã quyền (permission code) cụ thể hay không.
 * - Kiểm tra trong bảng UserPermission (quan hệ với Permission)
 * - Nếu người dùng là 'admin', tự động cấp/đồng bộ quyền nếu cần và cho phép truy cập.
 */
export const checkUserHasPermission = async (
  userId: number,
  permissionCode: string
): Promise<boolean> => {
  try {
    // 1. Kiểm tra trực tiếp trong bảng user_permissions
    const userPerm = await prisma.userPermission.findFirst({
      where: {
        user_id: userId,
        permission: {
          code: permissionCode,
        },
      },
    });

    if (userPerm) {
      return true;
    }

    // 2. Dự phòng: Nếu user có role là 'admin'
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    });

    if (user?.role === "admin") {
      // Đảm bảo quyền tồn tại trong database và tự động liên kết cho admin
      const targetPerm = await prisma.permission.findUnique({
        where: { code: permissionCode },
      });

      if (targetPerm) {
        await prisma.userPermission.upsert({
          where: {
            user_id_permission_id: {
              user_id: userId,
              permission_id: targetPerm.id,
            },
          },
          update: {},
          create: {
            user_id: userId,
            permission_id: targetPerm.id,
          },
        });
      }
      return true;
    }

    return false;
  } catch (error) {
    console.error("Lỗi khi kiểm tra quyền người dùng:", error);
    return false;
  }
};

/**
 * Middleware bắt buộc người dùng phải có quyền permissionCode
 * Hỗ trợ cả Web Page (render 403 hoặc chuyển hướng) và REST API (trả về JSON 403).
 */
export const requirePermission = (permissionCode: string) => {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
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

      // Kiểm tra quyền
      const hasPerm = await checkUserHasPermission(decoded.id, permissionCode);

      if (!hasPerm) {
        if (req.accepts("html")) {
          return res.status(403).render("403", {
            user: decoded,
            requiredPermission: permissionCode,
            message: `Bạn không có quyền truy cập khu vực này. Trang yêu cầu quyền: [${permissionCode}].`,
          });
        }
        return res.status(403).json({
          success: false,
          message: `Từ chối truy cập: Tài khoản thiếu quyền [${permissionCode}]`,
        });
      }

      next();
    } catch (err) {
      res.clearCookie("auth_token");
      if (req.accepts("html")) {
        return res.redirect("/login?error=" + encodeURIComponent("Phiên đăng nhập đã hết hạn"));
      }
      return res.status(401).json({ success: false, message: "Phiên đăng nhập không hợp lệ" });
    }
  };
};

