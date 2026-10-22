import { Router } from "express";
import { getProfile } from "../controllers/user.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";

const router: Router = Router();

router.use(requireAuth);
router.get("/profile", getProfile);

export default router;
