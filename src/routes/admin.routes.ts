import { Router } from "express";
import {
  renderAdminPage,
  listUsersApi,
  toggleUserStatusApi,
  updateUserRoleApi,
  updateUserPermissionsApi,
  listPermissionsApi,
  adminAddAllowedEmailApi,
  adminDeleteAllowedEmailApi,
} from "../controllers/admin.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { requirePermission } from "../middlewares/permission.middleware.js";

const router: Router = Router();

// Tất cả các route bên dưới bắt buộc phải đăng nhập và có quyền admin:access
router.use(requireAuth);
router.use(requirePermission("admin:access"));

// Giao diện Web Admin Portal: GET /admin
router.get("/", renderAdminPage);

// Các API Quản trị
router.get("/api/users", listUsersApi);
router.put("/api/users/:id/status", toggleUserStatusApi);
router.put("/api/users/:id/role", updateUserRoleApi);
router.put("/api/users/:id/permissions", updateUserPermissionsApi);
router.get("/api/permissions", listPermissionsApi);
router.post("/api/allowed-emails", adminAddAllowedEmailApi);
router.delete("/api/allowed-emails/:email", adminDeleteAllowedEmailApi);

export default router;

