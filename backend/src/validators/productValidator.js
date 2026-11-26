import { body } from "express-validator";
import validate from "./validate.js";

export const createProductValidator = [
    body("productName")
        .trim()
        .notEmpty()
        .withMessage("Product name is required"),
    body("category")
        .trim()
        .notEmpty()
        .withMessage("Category is required")
        .isIn(["packaged_food", "cosmetics_personal_care", "household_cleaning", "consumer_electronics", "other"])
        .withMessage("Invalid category"),
    validate,
];

export const updateProductValidator = [
    body("productName")
        .optional()
        .trim()
        .notEmpty()
        .withMessage("Product name cannot be empty"),
    body("category")
        .optional()
        .trim()
        .isIn(["packaged_food", "cosmetics_personal_care", "household_cleaning", "consumer_electronics", "other"])
        .withMessage("Invalid category"),
    validate,
];
