import { Response, NextFunction } from "express";
import prisma from "../config/prisma.js";
import { AuthenticatedRequest } from "../middlewares/auth.middleware.js";
import { successResponse, errorResponse } from "../utils/response.js";
import { addAllowedEmail, removeAllowedEmail } from "../services/auth.service.js";

/**
 * Render trang giao diện Admin
 * Bắt buộc đã qua middleware requirePermission("admin:access")
 */
export const renderAdminPage = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const currentUserId = req.user?.id;

    // 1. Lấy thông tin user hiện tại
    const currentUser = await prisma.user.findUnique({
      where: { id: currentUserId },
      include: {
        permissions: {
          include: { permission: true },
        },
      },
    });

    if (!currentUser) {
      return res.redirect("/login");
    }

    // 2. Lấy danh sách toàn bộ người dùng kèm quyền của họ
    const users = await prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        permissions: {
          include: { permission: true },
        },
        _count: {
          select: { schedules: true },
        },
      },
    });

    // 3. Lấy danh sách toàn bộ permissions có trong hệ thống
    const permissions = await prisma.permission.findMany({
      orderBy: [{ resource: "asc" }, { code: "asc" }],
      include: {
        _count: {
          select: { users: true },
        },
      },
    });

    // 4. Lấy danh sách allowed emails
    const allowedEmails = await prisma.allowedEmail.findMany({
      orderBy: { createdAt: "desc" },
    });

    // 5. Thống kê nhanh
    const [totalTasks, totalSchedules] = await Promise.all([
      prisma.task.count(),
      prisma.schedule.count(),
    ]);

    const stats = {
      totalUsers: users.length,
      activeUsers: users.filter((u) => u.status === "active").length,
      bannedUsers: users.filter((u) => u.status === "banned").length,
      totalPermissions: permissions.length,
      totalAllowedEmails: allowedEmails.length,
      totalTasks,
      totalSchedules,
    };

    return res.render("admin", {
      user: currentUser,
      users,
      permissions,
      allowedEmails,
      stats,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * API: Lấy danh sách toàn bộ Users kèm Permissions
 */
export const listUsersApi = async (
  _req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        permissions: {
          include: { permission: true },
        },
      },
    });
    return successResponse(res, "Lấy danh sách người dùng thành công", users);
  } catch (error) {
    next(error);
  }
};

/**
 * API: Đổi trạng thái User (active / banned)
 */
export const toggleUserStatusApi = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const targetUserId = parseInt(String(req.params.id), 10);
    const { status } = req.body;

    if (isNaN(targetUserId)) {
      return errorResponse(res, "ID người dùng không hợp lệ", 400);
    }

    if (targetUserId === req.user?.id && status === "banned") {
      return errorResponse(res, "Bạn không thể tự khóa tài khoản của chính mình", 400);
    }

    if (!["active", "inactive", "banned"].includes(status)) {
      return errorResponse(res, "Trạng thái không hợp lệ (active, inactive, banned)", 400);
    }

    const updatedUser = await prisma.user.update({
      where: { id: targetUserId },
      data: { status },
    });

    return successResponse(res, `Đã cập nhật trạng thái người dùng thành: ${status}`, updatedUser);
  } catch (error) {
    next(error);
  }
};

/**
 * API: Cập nhật Role (admin / user)
 */
export const updateUserRoleApi = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const targetUserId = parseInt(String(req.params.id), 10);
    const { role } = req.body;

    if (isNaN(targetUserId)) {
      return errorResponse(res, "ID người dùng không hợp lệ", 400);
    }

    if (!["admin", "user"].includes(role)) {
      return errorResponse(res, "Role không hợp lệ (admin hoặc user)", 400);
    }

    const updatedUser = await prisma.user.update({
      where: { id: targetUserId },
      data: { role },
    });

    return successResponse(res, `Đã cập nhật vai trò người dùng thành: ${role}`, updatedUser);
  } catch (error) {
    next(error);
  }
};

/**
 * API: Cập nhật danh sách permissions của một User
 * Body: { permission_ids: number[] }
 */
export const updateUserPermissionsApi = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const targetUserId = parseInt(String(req.params.id), 10);
    const { permission_ids } = req.body;

    if (isNaN(targetUserId)) {
      return errorResponse(res, "ID người dùng không hợp lệ", 400);
    }

    if (!Array.isArray(permission_ids)) {
      return errorResponse(res, "permission_ids phải là một mảng ID các quyền", 400);
    }

    const adminId = req.user?.id;

    // Sử dụng transaction để làm mới danh sách quyền
    await prisma.$transaction(async (tx) => {
      // 1. Xóa các quyền cũ của user
      await tx.userPermission.deleteMany({
        where: { user_id: targetUserId },
      });

      // 2. Thêm các quyền mới
      if (permission_ids.length > 0) {
        const createData = permission_ids.map((permId: number) => ({
          user_id: targetUserId,
          permission_id: permId,
          assigned_by: adminId,
        }));

        await tx.userPermission.createMany({
          data: createData,
        });
      }
    });

    // Lấy lại danh sách quyền sau cập nhật
    const updatedUserPermissions = await prisma.userPermission.findMany({
      where: { user_id: targetUserId },
      include: { permission: true },
    });

    return successResponse(
      res,
      "Cập nhật quyền cho người dùng thành công",
      updatedUserPermissions
    );
  } catch (error) {
    next(error);
  }
};

/**
 * API: Lấy tất cả danh mục Permission
 */
export const listPermissionsApi = async (
  _req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const permissions = await prisma.permission.findMany({
      orderBy: [{ resource: "asc" }, { code: "asc" }],
      include: {
        _count: {
          select: { users: true },
        },
      },
    });
    return successResponse(res, "Lấy danh mục quyền thành công", permissions);
  } catch (error) {
    next(error);
  }
};

/**
 * API: Thêm Allowed Email
 */
export const adminAddAllowedEmailApi = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { email } = req.body;
    if (!email || !email.includes("@")) {
      return errorResponse(res, "Địa chỉ email không hợp lệ", 400);
    }
    const record = await addAllowedEmail(email);
    return successResponse(res, `Đã thêm email ${email} vào danh sách được phép`, record);
  } catch (error: any) {
    return errorResponse(res, error.message || "Lỗi khi thêm email", 400);
  }
};

/**
 * API: Xóa Allowed Email
 */
export const adminDeleteAllowedEmailApi = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { email } = req.params;
    if (!email) {
      return errorResponse(res, "Vui lòng chỉ định email cần xóa", 400);
    }
    await removeAllowedEmail(String(email));
    return successResponse(res, `Đã xóa email ${email} khỏi danh sách được phép`);
  } catch (error: any) {
    return errorResponse(res, error.message || "Lỗi khi xóa email", 400);
  }
};

