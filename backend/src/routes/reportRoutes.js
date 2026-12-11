import express from "express";
import { protect } from "../middlewares/authMiddleware.js";
import {
  listReports,
  generateReport,
  getAssessmentReport,
  downloadAssessmentPdf,
  emailAssessmentReport,
} from "../controllers/reportController.js";
import { generateReportValidator } from "../validators/reportValidator.js";

const router = express.Router();

// All report routes require user authentication
router.use(protect);

router.get("/", listReports);
router.post("/", generateReportValidator, generateReport);
router.get("/:assessmentId", getAssessmentReport);
router.get("/:assessmentId/pdf", downloadAssessmentPdf);
router.post("/:assessmentId/email", emailAssessmentReport);

export default router;
