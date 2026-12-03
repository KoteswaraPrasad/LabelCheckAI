import { body } from "express-validator";
import validate from "./validate.js";

export const registerValidator = [
    body("name")
        .trim()
        .notEmpty()
        .withMessage("Name is required"),
    body("email")
        .trim()
        .isEmail()
        .withMessage("Please provide a valid email"),
    body("password")
        .isLength({ min: 6 })
        .withMessage("Password must be at least 6 characters"),
    validate,
];

export const loginValidator = [
    body("email")
        .trim()
        .isEmail()
        .withMessage("Please provide a valid email"),
    body("password")
        .notEmpty()
        .withMessage("Password is required"),
    validate,
];

export const googleAuthValidator = [
    body("credential")
        .trim()
        .notEmpty()
        .withMessage("Google credential token is required"),
    validate,
];
