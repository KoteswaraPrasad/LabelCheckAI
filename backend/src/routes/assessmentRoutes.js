
import express from "express";

import {
    createAssessment,
    getAllAssessments,
    getAssessmentById,
    updateAssessment,
    deleteAssessment,
    getDashboardSummary,
    retryPendingCleanupTasks
} from "../controllers/assessmentController.js";

import { protect } from "../middlewares/authMiddleware.js";
import { authorizeRoles } from "../middlewares/roleMiddleware.js";
import { createAssessmentValidator, updateAssessmentValidator } from "../validators/assessmentValidator.js";

const router = express.Router();

router.use(protect);

router.get("/dashboard-summary", getDashboardSummary);
router.post("/cleanup-tasks/retry", authorizeRoles("admin"), retryPendingCleanupTasks);

router.route("/")
    .post(createAssessmentValidator, createAssessment)
    .get(getAllAssessments);

router.route("/:id")
    .get(getAssessmentById)
    .put(updateAssessmentValidator, updateAssessment)
    .delete(deleteAssessment);

export default router;
