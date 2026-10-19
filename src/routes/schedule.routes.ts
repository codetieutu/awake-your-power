import { Router } from "express";
import { getSchedules, createSchedule } from "../controllers/schedule.controller.js";

const router: Router = Router();

router.get("/", getSchedules);
router.post("/", createSchedule);

export default router;

