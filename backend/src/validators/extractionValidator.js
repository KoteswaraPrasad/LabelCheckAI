import { body } from "express-validator";
import validate from "./validate.js";

export const triggerExtractionValidator = [
    body("assessmentId")
        .notEmpty()
        .withMessage("Assessment ID is required")
        .isMongoId()
        .withMessage("Invalid assessment ID"),
    validate,
];
