import express from "express";
import { protect } from "../middlewares/authMiddleware.js";
import {
    runComplianceCheck,
    getComplianceResults
} from "../controllers/complianceController.js";

const router = express.Router();

router.use(protect);

router.post("/:assessmentId", runComplianceCheck);
router.get("/:assessmentId", getComplianceResults);

export default router;
