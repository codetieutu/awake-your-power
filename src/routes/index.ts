import { Router, Request, Response } from "express";
import userRoutes from "./user.routes.js";
import scheduleRoutes from "./schedule.routes.js";
import taskRoutes from "./task.routes.js";

const router: Router = Router();


// Gắn các router con
router.use("/users", userRoutes);
router.use("/schedules", scheduleRoutes);
router.use("/tasks", taskRoutes);

export default router;

