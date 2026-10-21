import { Router } from "express";
import {
  renderLoginPage,
  redirectToGoogle,
  handleGoogleCallback,
  handleGoogleCredential,
  logout,
  addAllowedEmailApi,
  listAllowedEmailsApi,
  deleteAllowedEmailApi,
} from "../controllers/auth.controller.js";

const router: Router = Router();

// Routes hiển thị giao diện và xác thực
router.get("/login", renderLoginPage);
router.get("/auth/google", redirectToGoogle);
router.get("/auth/google/callback", handleGoogleCallback);
router.post("/auth/google/credential", handleGoogleCredential);
router.get("/logout", logout);

// Routes API quản lý danh sách email cấp phép trước (Allowed Emails)
router.post("/api/auth/allowed-emails", addAllowedEmailApi);
router.get("/api/auth/allowed-emails", listAllowedEmailsApi);
router.delete("/api/auth/allowed-emails/:email", deleteAllowedEmailApi);

export default router;

