import { Router, Request, Response } from "express";
import userRoutes from "./user.routes.js";
import scheduleRoutes from "./schedule.routes.js";
import taskRoutes from "./task.routes.js";

const router: Router = Router();

// Endpoint kiểm tra hoạt động của API
router.get("/hello", (_req: Request, res: Response) => {
  res.json({
    success: true,
    message: "Xin chào Nguyễn Đức Hà Nha! API /api/hello đang chạy trên nền tảng TypeScript.",
  });
});

// Gắn các router con
router.use("/users", userRoutes);
router.use("/schedules", scheduleRoutes);
router.use("/tasks", taskRoutes);

export default router;

