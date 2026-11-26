import express from "express";
import { protect } from "../middlewares/authMiddleware.js";
import {
    getReviewedExtraction,
    updateExtractedFields,
    approveExtraction
} from "../controllers/extractionReviewController.js";

const router = express.Router();

router.use(protect);

router.get("/:assessmentId", getReviewedExtraction);
router.patch("/:assessmentId", updateExtractedFields);
router.post("/:assessmentId/approve", approveExtraction);

export default router;
