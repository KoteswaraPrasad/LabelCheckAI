import { body } from "express-validator";
import validate from "./validate.js";

export const createReviewValidator = [
    body("extractionId")
        .notEmpty()
        .withMessage("Extraction ID is required")
        .isMongoId()
        .withMessage("Invalid extraction ID"),
    body("fieldCorrections")
        .isArray()
        .withMessage("Field corrections must be an array"),
    body("fieldCorrections.*.fieldName")
        .trim()
        .notEmpty()
        .withMessage("Field name is required for each correction"),
    body("reviewNotes")
        .optional()
        .trim()
        .isLength({ max: 2000 })
        .withMessage("Review notes must be at most 2000 characters"),
    validate,
];

export const updateReviewValidator = [
    body("fieldCorrections")
        .optional()
        .isArray()
        .withMessage("Field corrections must be an array"),
    body("fieldCorrections.*.fieldName")
        .optional()
        .trim()
        .notEmpty()
        .withMessage("Field name is required for each correction"),
    body("reviewNotes")
        .optional()
        .trim()
        .isLength({ max: 2000 })
        .withMessage("Review notes must be at most 2000 characters"),
    body("reviewStatus")
        .optional()
        .isIn(["pending", "in_progress", "completed"])
        .withMessage("Invalid review status"),
    validate,
];
