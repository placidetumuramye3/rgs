import { Router } from "express";
import { getDashboardOverview } from "../controllers/dashboard.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.middleware.js";

const router = Router();

router.get(
  "/overview",
  requireAuth,
  requireRole("super_admin", "school_admin"),
  getDashboardOverview,
);

export default router;
