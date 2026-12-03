
import express from "express";

import {
    createAssessment,
    getAllAssessments,
    getAssessmentById,
    updateAssessment,
    deleteAssessment,
    getDashboardSummary
} from "../controllers/assessmentController.js";

import { protect } from "../middlewares/authMiddleware.js";
import { createAssessmentValidator, updateAssessmentValidator } from "../validators/assessmentValidator.js";

const router = express.Router();

router.use(protect);

router.get("/dashboard-summary", getDashboardSummary);

router.route("/")
    .post(createAssessmentValidator, createAssessment)
    .get(getAllAssessments);

router.route("/:id")
    .get(getAssessmentById)
    .put(updateAssessmentValidator, updateAssessment)
    .delete(deleteAssessment);

export default router;
