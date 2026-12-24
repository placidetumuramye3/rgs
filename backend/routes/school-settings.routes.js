import { Router } from "express";
import {
  getSchoolSettings,
  updateSchoolSettings,
} from "../controllers/school-settings.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.middleware.js";

const router = Router();
router.use(requireAuth, requireRole("super_admin", "school_admin"));
router.get("/", getSchoolSettings);
router.put("/", updateSchoolSettings);

export default router;
