import { query } from "express-validator";
import validate from "./validate.js";

export const listAuditLogsValidator = [
    query("page")
        .optional()
        .isInt({ min: 1 })
        .withMessage("Page must be a positive integer"),
    query("limit")
        .optional()
        .isInt({ min: 1, max: 100 })
        .withMessage("Limit must be between 1 and 100"),
    query("user")
        .optional({ values: "falsy" })
        .isMongoId()
        .withMessage("Invalid user ID filter"),
    query("action")
        .optional({ values: "falsy" })
        .trim()
        .isLength({ max: 120 })
        .withMessage("Action filter is too long"),
    query("resourceType")
        .optional({ values: "falsy" })
        .trim()
        .isLength({ max: 80 })
        .withMessage("Resource type filter is too long"),
    query("method")
        .optional({ values: "falsy" })
        .trim()
        .toUpperCase()
        .isIn(["GET", "POST", "PUT", "PATCH", "DELETE"])
        .withMessage("Invalid HTTP method filter"),
    query("statusCode")
        .optional({ values: "falsy" })
        .isInt({ min: 100, max: 599 })
        .withMessage("Invalid status code filter"),
    query("outcome")
        .optional({ values: "falsy" })
        .trim()
        .isIn(["success", "error"])
        .withMessage("Outcome filter must be 'success' or 'error'"),
    query("startDate")
        .optional({ values: "falsy" })
        .isISO8601()
        .withMessage("Invalid startDate format"),
    query("endDate")
        .optional({ values: "falsy" })
        .isISO8601()
        .withMessage("Invalid endDate format")
        .custom((endDate, { req }) => {
            if (req.query.startDate && new Date(req.query.startDate) > new Date(endDate)) {
                throw new Error("startDate cannot be later than endDate");
            }
            return true;
        }),
    query("search")
        .optional({ values: "falsy" })
        .trim()
        .isLength({ max: 120 })
        .withMessage("Search query cannot exceed 120 characters"),
    validate,
];
