import { Router } from "express";
import { getSchedules, createSchedule } from "../controllers/schedule.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";

const router: Router = Router();

// Yêu cầu xác thực tài khoản
router.use(requireAuth);

router.get("/", getSchedules);
router.post("/", createSchedule);

export default router;
