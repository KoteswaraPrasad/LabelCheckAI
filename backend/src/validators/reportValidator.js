import { body } from "express-validator";
import validate from "./validate.js";

export const generateReportValidator = [
    body("assessmentId")
        .notEmpty()
        .withMessage("Assessment ID is required")
        .isMongoId()
        .withMessage("Invalid assessment ID"),
    body("reportType")
        .optional()
        .isIn(["compliance_summary", "detailed_analysis", "export"])
        .withMessage("Invalid report type"),
    validate,
];
