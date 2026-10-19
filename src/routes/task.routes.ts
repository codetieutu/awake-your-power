import { Router } from "express";
import {
  getTasks,
  getSingleTask,
  createTask,
  updateTask,
  deleteTask,
} from "../controllers/task.controller.js";

const router: Router = Router();

router.get("/", getTasks);
router.get("/:id", getSingleTask);
router.post("/", createTask);
router.put("/:id", updateTask);
router.delete("/:id", deleteTask);

export default router;
