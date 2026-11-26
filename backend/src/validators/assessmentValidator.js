import { body } from "express-validator";
import validate from "./validate.js";

export const createAssessmentValidator = [
    body("productId")
        .notEmpty()
        .withMessage("Product ID is required")
        .isMongoId()
        .withMessage("Invalid product ID"),
    validate,
];

export const updateAssessmentValidator = [
    body("notes")
        .optional()
        .trim()
        .isString()
        .withMessage("Notes must be a string"),
    validate,
];
