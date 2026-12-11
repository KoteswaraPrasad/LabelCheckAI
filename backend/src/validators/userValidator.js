import { body, query } from "express-validator";
import validate from "./validate.js";

export const updateProfileValidator = [
    body("name")
        .optional()
        .trim()
        .isLength({ min: 2, max: 80 })
        .withMessage("Name must be between 2 and 80 characters"),
    body("email")
        .optional()
        .trim()
        .isEmail()
        .withMessage("Please provide a valid email"),
    validate,
];

export const changePasswordValidator = [
    body("currentPassword")
        .optional({ values: "falsy" })
        .isString()
        .withMessage("Current password must be a string"),
    body("newPassword")
        .isLength({ min: 6, max: 128 })
        .withMessage("New password must be between 6 and 128 characters"),
    validate,
];

export const listUsersQueryValidator = [
    query("page")
        .optional()
        .isInt({ min: 1 })
        .withMessage("Page must be a positive integer"),
    query("limit")
        .optional()
        .isInt({ min: 1, max: 100 })
        .withMessage("Limit must be between 1 and 100"),
    query("search")
        .optional()
        .trim()
        .isLength({ max: 100 })
        .withMessage("Search query cannot exceed 100 characters"),
    query("role")
        .optional({ values: "falsy" })
        .isIn(["user", "admin"])
        .withMessage("Role filter must be 'user' or 'admin'"),
    query("isActive")
        .optional({ values: "falsy" })
        .isIn(["true", "false"])
        .withMessage("isActive filter must be 'true' or 'false'"),
    query("status")
        .optional({ values: "falsy" })
        .isIn(["active", "inactive"])
        .withMessage("Status filter must be 'active' or 'inactive'"),
    validate,
];

export const updateUserByAdminValidator = [
    body("role")
        .optional()
        .isIn(["user", "admin"])
        .withMessage("Role must be 'user' or 'admin'"),
    body("isActive")
        .optional()
        .custom((value) => typeof value === "boolean")
        .withMessage("isActive must be a boolean"),
    validate,
];
