import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.middleware.js";
import {
  createClass,
  createBookLoan,
  createExpense,
  createHostelAllocation,
  createHostelWelfareRecord,
  createLibraryBook,
  endHostelAllocation,
  getAcademics,
  getExpenses,
  getFees,
  getHostel,
  getLibrary,
  recordPayment,
  returnBook,
} from "../controllers/school-modules.controller.js";

const router = Router();
router.use(requireAuth);

router.get("/academics", getAcademics);
router.post("/academics/classes", requireRole("super_admin", "school_admin"), createClass);

router.get("/library", requireRole("super_admin", "school_admin", "librarian"), getLibrary);
router.post(
  "/library/books",
  requireRole("super_admin", "school_admin", "librarian"),
  createLibraryBook,
);
router.post(
  "/library/loans",
  requireRole("super_admin", "school_admin", "librarian"),
  createBookLoan,
);
router.patch(
  "/library/loans/:id/return",
  requireRole("super_admin", "school_admin", "librarian"),
  returnBook,
);

router.get("/fees", requireRole("super_admin", "school_admin", "accountant", "parent"), getFees);
router.post(
  "/fees/payments",
  requireRole("super_admin", "school_admin", "accountant"),
  recordPayment,
);

router.get("/hostel", requireRole("super_admin", "school_admin", "patron"), getHostel);
router.post(
  "/hostel/allocations",
  requireRole("super_admin", "school_admin", "patron"),
  createHostelAllocation,
);
router.patch(
  "/hostel/allocations/:id/end",
  requireRole("super_admin", "school_admin", "patron"),
  endHostelAllocation,
);
router.post(
  "/hostel/welfare",
  requireRole("super_admin", "school_admin", "patron"),
  createHostelWelfareRecord,
);

router.get("/expenses", requireRole("super_admin", "school_admin", "accountant"), getExpenses);
router.post("/expenses", requireRole("super_admin", "school_admin", "accountant"), createExpense);

export default router;
