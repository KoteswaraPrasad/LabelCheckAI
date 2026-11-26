import { body } from "express-validator";
import validate from "./validate.js";

export const updateProfileValidator = [
    body("name")
        .optional()
        .trim()
        .notEmpty()
        .withMessage("Name cannot be empty"),
    body("email")
        .optional()
        .trim()
        .isEmail()
        .withMessage("Please provide a valid email"),
    validate,
];

export const changePasswordValidator = [
    body("currentPassword")
        .notEmpty()
        .withMessage("Current password is required"),
    body("newPassword")
        .isLength({ min: 6 })
        .withMessage("New password must be at least 6 characters"),
    validate,
];

export const updateUserByAdminValidator = [
    body("role")
        .optional()
        .isIn(["user", "admin"])
        .withMessage("Role must be 'user' or 'admin'"),
    body("isActive")
        .optional()
        .isBoolean()
        .withMessage("isActive must be a boolean"),
    validate,
];
