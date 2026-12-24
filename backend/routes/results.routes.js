import { Router } from "express";
import rateLimit from "express-rate-limit";
import {
  getPublishedTermOptions,
  getGuardianChildResults,
  getGuardianChildren,
  getGuardianChildTerms,
  getResultsConfiguration,
  getStudentResults,
  issueStudentCredentials,
  linkGuardianAccount,
  listMarkSubmissions,
  publishClassTermResults,
  registerStudent,
  reviewMarkSubmission,
  reopenPublishedCorrection,
  saveGradingBands,
  setClassCodeSegment,
  setExamComponents,
} from "../controllers/results.controller.js";
import {
  decideMarkAppeal,
  getAppealWindowConfiguration,
  getOwnAppealOptions,
  getPublicAppealOptions,
  getPublicAppealWindows,
  listMarkAppeals,
  respondToMarkAppeal,
  saveAppealWindow,
  submitOwnAppeal,
  submitPublicAppeal,
} from "../controllers/appeals.controller.js";
import {
  getOwnResultTerms,
  getOwnResults,
  getStudentAccountLinks,
  linkStudentAccount,
} from "../controllers/student-results.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.middleware.js";

const router = Router();
const resultLookupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many result lookup attempts. Try again later." },
});

router.post("/lookup/terms", resultLookupLimiter, getPublishedTermOptions);
router.post("/lookup", resultLookupLimiter, getStudentResults);
router.get("/appeal-windows", getPublicAppealWindows);
router.post("/appeals/lookup", resultLookupLimiter, getPublicAppealOptions);
router.post("/appeals", resultLookupLimiter, submitPublicAppeal);

router.use(requireAuth);
router.get("/me/terms", requireRole("student"), getOwnResultTerms);
router.get("/me/results", requireRole("student"), getOwnResults);
router.get("/me/appeal-options", requireRole("student"), getOwnAppealOptions);
router.post("/me/appeals", requireRole("student"), submitOwnAppeal);
router.get("/children", requireRole("parent"), getGuardianChildren);
router.get("/children/:studentId/terms", requireRole("parent"), getGuardianChildTerms);
router.get("/children/:studentId/results", requireRole("parent"), getGuardianChildResults);
router.get(
  "/configuration",
  requireRole("super_admin", "school_admin", "head_teacher", "secretary"),
  getResultsConfiguration,
);
router.get(
  "/student-account-links",
  requireRole("super_admin", "school_admin"),
  getStudentAccountLinks,
);
router.put(
  "/students/:studentId/account",
  requireRole("super_admin", "school_admin"),
  linkStudentAccount,
);
router.get(
  "/appeal-window-configuration",
  requireRole("super_admin", "school_admin"),
  getAppealWindowConfiguration,
);
router.put(
  "/appeal-windows/:examinationId",
  requireRole("super_admin", "school_admin"),
  saveAppealWindow,
);
router.get(
  "/appeals",
  requireRole("teacher", "head_teacher", "school_admin", "super_admin"),
  listMarkAppeals,
);
router.post("/appeals/:id/teacher-response", requireRole("teacher"), respondToMarkAppeal);
router.post(
  "/appeals/:id/decision",
  requireRole("head_teacher", "school_admin", "super_admin"),
  decideMarkAppeal,
);
router.post(
  "/students/:studentId/credentials",
  requireRole("super_admin", "school_admin", "secretary"),
  issueStudentCredentials,
);
router.post("/students", requireRole("super_admin", "school_admin", "secretary"), registerStudent);
router.put(
  "/classes/:classId/code-segment",
  requireRole("super_admin", "school_admin"),
  setClassCodeSegment,
);
router.put(
  "/guardians/:guardianId/account",
  requireRole("super_admin", "school_admin"),
  linkGuardianAccount,
);
router.put(
  "/academic-years/grading-bands",
  requireRole("super_admin", "school_admin"),
  saveGradingBands,
);
router.put(
  "/exam-subjects/:examSubjectId/components",
  requireRole("super_admin", "school_admin", "head_teacher"),
  setExamComponents,
);
router.get(
  "/submissions",
  requireRole("super_admin", "school_admin", "head_teacher"),
  listMarkSubmissions,
);
router.patch(
  "/submissions/:id/review",
  requireRole("super_admin", "school_admin", "head_teacher"),
  reviewMarkSubmission,
);
router.post(
  "/submissions/:id/correction",
  requireRole("super_admin", "school_admin", "head_teacher"),
  reopenPublishedCorrection,
);
router.post(
  "/publications",
  requireRole("super_admin", "school_admin", "head_teacher"),
  publishClassTermResults,
);

export default router;
