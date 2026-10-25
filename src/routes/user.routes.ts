import { Router } from "express";
import {
  getProfile,
  updateProfile,
  updateTelegramChatId,
  testTelegramNotification,
} from "../controllers/user.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";

const router: Router = Router();

router.use(requireAuth);
router.get("/profile", getProfile);
router.put("/profile", updateProfile);
router.put("/telegram-chat-id", updateTelegramChatId);
router.post("/test-telegram", testTelegramNotification);

export default router;
