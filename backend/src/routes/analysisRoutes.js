
import express from "express";

import { protect } from "../middlewares/authMiddleware.js";

import {
    analyzeAssessment,
    getExtraction
} from "../controllers/analysisController.js";

const router = express.Router();

router.use(protect);

router.post("/:id", analyzeAssessment);
router.get("/:id", getExtraction);

export default router;
