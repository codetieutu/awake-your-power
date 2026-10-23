import { Router } from "express";
import { getProfile, updateTelegramChatId } from "../controllers/user.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";

const router: Router = Router();

router.use(requireAuth);
router.get("/profile", getProfile);
router.put("/telegram-chat-id", updateTelegramChatId);

export default router;
