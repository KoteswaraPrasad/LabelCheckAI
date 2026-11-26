import { body } from "express-validator";
import validate from "./validate.js";

const VALID_CATEGORIES = [
    "packaged_food",
    "cosmetics_personal_care",
    "household_cleaning",
    "consumer_electronics",
    "other",
    "all"
];

export const createRuleValidator = [
    body("ruleCode")
        .trim()
        .notEmpty()
        .withMessage("Rule code is required"),
    body("title")
        .trim()
        .notEmpty()
        .withMessage("Title is required"),
    body("description")
        .trim()
        .notEmpty()
        .withMessage("Description is required"),
    body("legalReference")
        .trim()
        .notEmpty()
        .withMessage("Legal reference is required"),
    body("fieldToCheck")
        .trim()
        .notEmpty()
        .withMessage("Field to check is required"),
    body("ruleType")
        .trim()
        .notEmpty()
        .withMessage("Rule type is required")
        .isIn(["presence", "format", "range", "cross_reference", "custom"])
        .withMessage("Invalid rule type"),
    body("applicableCategories")
        .optional()
        .isArray()
        .withMessage("Applicable categories must be an array"),
    body("applicableCategories.*")
        .optional()
        .isIn(VALID_CATEGORIES)
        .withMessage("Invalid category"),
    body("severity")
        .optional()
        .isIn(["mandatory", "recommended", "informational"])
        .withMessage("Invalid severity"),
    body("isActive")
        .optional()
        .isBoolean()
        .withMessage("isActive must be a boolean"),
    body("isVerified")
        .optional()
        .isBoolean()
        .withMessage("isVerified must be a boolean"),
    body("requiresPhysicalVerification")
        .optional()
        .isBoolean()
        .withMessage("requiresPhysicalVerification must be a boolean"),
    body("validationConfig")
        .optional()
        .isObject()
        .withMessage("validationConfig must be an object"),
    body("explanationTemplate")
        .optional()
        .isString()
        .withMessage("explanationTemplate must be a string"),
    validate,
];

export const updateRuleValidator = [
    body("ruleCode")
        .optional()
        .trim()
        .notEmpty()
        .withMessage("Rule code cannot be empty"),
    body("title")
        .optional()
        .trim()
        .notEmpty()
        .withMessage("Title cannot be empty"),
    body("description")
        .optional()
        .trim()
        .notEmpty()
        .withMessage("Description cannot be empty"),
    body("legalReference")
        .optional()
        .trim()
        .notEmpty()
        .withMessage("Legal reference cannot be empty"),
    body("fieldToCheck")
        .optional()
        .trim()
        .notEmpty()
        .withMessage("Field to check cannot be empty"),
    body("ruleType")
        .optional()
        .isIn(["presence", "format", "range", "cross_reference", "custom"])
        .withMessage("Invalid rule type"),
    body("applicableCategories")
        .optional()
        .isArray()
        .withMessage("Applicable categories must be an array"),
    body("applicableCategories.*")
        .optional()
        .isIn(VALID_CATEGORIES)
        .withMessage("Invalid category"),
    body("severity")
        .optional()
        .isIn(["mandatory", "recommended", "informational"])
        .withMessage("Invalid severity"),
    body("isActive")
        .optional()
        .isBoolean()
        .withMessage("isActive must be a boolean"),
    body("isVerified")
        .optional()
        .isBoolean()
        .withMessage("isVerified must be a boolean"),
    body("requiresPhysicalVerification")
        .optional()
        .isBoolean()
        .withMessage("requiresPhysicalVerification must be a boolean"),
    body("validationConfig")
        .optional()
        .isObject()
        .withMessage("validationConfig must be an object"),
    body("explanationTemplate")
        .optional()
        .isString()
        .withMessage("explanationTemplate must be a string"),
    validate,
];
