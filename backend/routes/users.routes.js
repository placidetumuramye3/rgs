import { Router } from "express";
import { createUser, listUsers } from "../controllers/users.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.middleware.js";

const router = Router();
router.use(requireAuth, requireRole("super_admin", "school_admin"));
router.get("/", listUsers);
router.post("/", createUser);

export default router;
