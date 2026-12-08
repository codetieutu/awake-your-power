import { Router } from "express";
import {
  getTasks,
  getSingleTask,
  createTask,
  updateTask,
  deleteTask,
  toggleTask,
  toggleSubtask,
  reorderSubtasks,
  copyDay,
  copyWeek,
} from "../controllers/task.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";

const router: Router = Router();

// Tất cả các thao tác với công việc đều yêu cầu xác thực
router.use(requireAuth);

router.get("/", getTasks);
router.post("/copy-day", copyDay);
router.post("/copy-week", copyWeek);
router.get("/:id", getSingleTask);
router.post("/", createTask);
router.put("/:id", updateTask);
router.patch("/:id/toggle", toggleTask);
router.patch("/:id/subtasks/reorder", reorderSubtasks);
router.patch("/subtasks/:subtaskId/toggle", toggleSubtask);
router.delete("/:id", deleteTask);

export default router;
