import express from "express";
import { protect } from "../middlewares/authMiddleware.js";
import {
  getAssessmentReport,
  downloadAssessmentPdf,
  emailAssessmentReport,
} from "../controllers/reportController.js";

const router = express.Router();

// All report routes require user authentication
router.use(protect);

router.get("/:assessmentId", getAssessmentReport);
router.get("/:assessmentId/pdf", downloadAssessmentPdf);
router.post("/:assessmentId/email", emailAssessmentReport);

export default router;
