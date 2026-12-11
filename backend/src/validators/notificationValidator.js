import { query } from "express-validator";
import validate from "./validate.js";

export const listNotificationsValidator = [
    query("page")
        .optional()
        .isInt({ min: 1 })
        .withMessage("Page must be a positive integer"),
    query("limit")
        .optional()
        .isInt({ min: 1, max: 50 })
        .withMessage("Limit must be between 1 and 50"),
    query("unreadOnly")
        .optional({ values: "falsy" })
        .isIn(["true", "false"])
        .withMessage("unreadOnly must be 'true' or 'false'"),
    query("type")
        .optional({ values: "falsy" })
        .isIn([
            "EXTRACTION_COMPLETED",
            "EXTRACTION_FAILED",
            "EXTRACTION_APPROVED",
            "COMPLIANCE_COMPLETED",
            "REPORT_GENERATED",
            "ACCOUNT_UPDATED",
            "SYSTEM_INFO",
        ])
        .withMessage("Invalid notification type filter"),
    validate,
];
