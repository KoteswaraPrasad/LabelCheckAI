import mongoose from "mongoose";
import LegalRule from "../models/LegalRule.js";
import ComplianceResult from "../models/ComplianceResult.js";
import { escapeRegex } from "../utils/regex.js";

/**
 * 1. getAllRules
 * Retrieves rules with filtering, text search, and pagination.
 * Accessible to all authenticated users.
 */
export const getAllRules = async (req, res, next) => {
    try {
        const {
            category,
            ruleType,
            severity,
            isActive,
            isVerified,
            search,
            page = 1,
            limit = 20
        } = req.query;

        const filter = {};

        // Category filter (matches specific category or rules applicable to "all")
        if (category) {
            filter.applicableCategories = { $in: [category, "all"] };
        }

        if (ruleType) {
            filter.ruleType = ruleType;
        }

        if (severity) {
            filter.severity = severity;
        }

        if (isActive !== undefined) {
            filter.isActive = isActive === "true";
        }

        if (isVerified !== undefined) {
            filter.isVerified = isVerified === "true";
        }

        // Text search across ruleCode, title, description, or legalReference
        const trimmedSearch = search?.trim();
        if (trimmedSearch) {
            const searchRegex = new RegExp(escapeRegex(trimmedSearch), "i");
            filter.$or = [
                { ruleCode: searchRegex },
                { title: searchRegex },
                { description: searchRegex },
                { legalReference: searchRegex },
                { fieldToCheck: searchRegex }
            ];
        }

        const pageNum = Math.max(1, parseInt(page, 10) || 1);
        const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
        const skip = (pageNum - 1) * limitNum;

        const [rules, total] = await Promise.all([
            LegalRule.find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limitNum)
                .populate("createdBy", "name email")
                .populate("updatedBy", "name email")
                .lean(),
            LegalRule.countDocuments(filter)
        ]);

        return res.status(200).json({
            success: true,
            count: rules.length,
            total,
            currentPage: pageNum,
            totalPages: Math.ceil(total / limitNum) || 1,
            rules
        });
    } catch (error) {
        next(error);
    }
};

/**
 * 2. getRuleById
 * Retrieves a single rule by its MongoDB ObjectId.
 */
export const getRuleById = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid rule ID."
            });
        }

        const rule = await LegalRule.findById(id)
            .populate("createdBy", "name email")
            .populate("updatedBy", "name email");

        if (!rule) {
            return res.status(404).json({
                success: false,
                message: "Legal rule not found."
            });
        }

        return res.status(200).json({
            success: true,
            rule
        });
    } catch (error) {
        next(error);
    }
};

/**
 * 3. createRule
 * Creates a new Legal Metrology compliance rule (admin only).
 */
export const createRule = async (req, res, next) => {
    try {
        const {
            ruleCode,
            title,
            description,
            legalReference,
            applicableCategories,
            fieldToCheck,
            ruleType,
            validationConfig,
            severity,
            isActive,
            isVerified,
            requiresPhysicalVerification,
            explanationTemplate
        } = req.body;

        // Ensure unique ruleCode
        const existingRule = await LegalRule.findOne({ ruleCode: ruleCode.trim() });
        if (existingRule) {
            return res.status(409).json({
                success: false,
                message: `Rule with code '${ruleCode}' already exists.`
            });
        }

        const newRule = await LegalRule.create({
            ruleCode: ruleCode.trim(),
            title: title.trim(),
            description: description.trim(),
            legalReference: legalReference.trim(),
            applicableCategories: Array.isArray(applicableCategories) && applicableCategories.length > 0
                ? applicableCategories
                : ["all"],
            fieldToCheck: fieldToCheck.trim(),
            ruleType,
            validationConfig: validationConfig || {},
            severity: severity || "mandatory",
            isActive: isActive !== undefined ? Boolean(isActive) : false,
            isVerified: isVerified !== undefined ? Boolean(isVerified) : false,
            requiresPhysicalVerification: Boolean(requiresPhysicalVerification),
            explanationTemplate: explanationTemplate ? explanationTemplate.trim() : null,
            version: 1,
            createdBy: req.user._id,
            updatedBy: req.user._id
        });

        return res.status(201).json({
            success: true,
            message: "Legal rule created successfully.",
            rule: newRule
        });
    } catch (error) {
        next(error);
    }
};

/**
 * 4. updateRule
 * Updates an existing rule with version tracking (admin only).
 */
export const updateRule = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid rule ID."
            });
        }

        const rule = await LegalRule.findById(id);

        if (!rule) {
            return res.status(404).json({
                success: false,
                message: "Legal rule not found."
            });
        }

        // If ruleCode is being changed, verify uniqueness
        if (req.body.ruleCode && req.body.ruleCode.trim() !== rule.ruleCode) {
            const conflict = await LegalRule.findOne({
                ruleCode: req.body.ruleCode.trim(),
                _id: { $ne: rule._id }
            });
            if (conflict) {
                return res.status(409).json({
                    success: false,
                    message: `Rule with code '${req.body.ruleCode}' already exists.`
                });
            }
            rule.ruleCode = req.body.ruleCode.trim();
        }

        // Apply provided updates while preserving existing fields
        if (req.body.title !== undefined) rule.title = req.body.title.trim();
        if (req.body.description !== undefined) rule.description = req.body.description.trim();
        if (req.body.legalReference !== undefined) rule.legalReference = req.body.legalReference.trim();
        if (req.body.applicableCategories !== undefined) rule.applicableCategories = req.body.applicableCategories;
        if (req.body.fieldToCheck !== undefined) rule.fieldToCheck = req.body.fieldToCheck.trim();
        if (req.body.ruleType !== undefined) rule.ruleType = req.body.ruleType;
        if (req.body.validationConfig !== undefined) rule.validationConfig = req.body.validationConfig;
        if (req.body.severity !== undefined) rule.severity = req.body.severity;
        if (req.body.isActive !== undefined) rule.isActive = Boolean(req.body.isActive);
        if (req.body.isVerified !== undefined) rule.isVerified = Boolean(req.body.isVerified);
        if (req.body.requiresPhysicalVerification !== undefined) {
            rule.requiresPhysicalVerification = Boolean(req.body.requiresPhysicalVerification);
        }
        if (req.body.explanationTemplate !== undefined) {
            rule.explanationTemplate = req.body.explanationTemplate ? req.body.explanationTemplate.trim() : null;
        }

        // Increment version number and track updating user
        rule.version = (rule.version || 1) + 1;
        rule.updatedBy = req.user._id;

        await rule.save();

        return res.status(200).json({
            success: true,
            message: "Legal rule updated successfully.",
            rule
        });
    } catch (error) {
        next(error);
    }
};

/**
 * 5. deleteRule
 * Safely handles rule removal (admin only).
 * If the rule is linked to historical ComplianceResult records, it is safely deactivated
 * rather than hard-deleted to preserve historical audit integrity.
 */
export const deleteRule = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid rule ID."
            });
        }

        const rule = await LegalRule.findById(id);

        if (!rule) {
            return res.status(404).json({
                success: false,
                message: "Legal rule not found."
            });
        }

        // Check if rule is referenced in compliance history
        const hasHistory = await ComplianceResult.exists({ rule: rule._id });

        if (hasHistory) {
            // Safe deactivation to preserve compliance record references
            rule.isActive = false;
            rule.updatedBy = req.user._id;
            await rule.save();

            return res.status(200).json({
                success: true,
                message: "Rule is referenced in historical compliance assessments. It has been safely deactivated rather than deleted to preserve audit integrity.",
                deactivated: true,
                rule
            });
        }

        // If no historical records exist, hard delete is safe
        await LegalRule.findByIdAndDelete(rule._id);

        return res.status(200).json({
            success: true,
            message: "Legal rule deleted successfully."
        });
    } catch (error) {
        next(error);
    }
};

/**
 * 6. toggleRuleStatus
 * Activates or deactivates a rule (admin only).
 */
export const toggleRuleStatus = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid rule ID."
            });
        }

        const rule = await LegalRule.findById(id);

        if (!rule) {
            return res.status(404).json({
                success: false,
                message: "Legal rule not found."
            });
        }

        rule.isActive = !rule.isActive;
        rule.updatedBy = req.user._id;

        await rule.save();

        return res.status(200).json({
            success: true,
            message: `Rule successfully ${rule.isActive ? "activated" : "deactivated"}.`,
            rule
        });
    } catch (error) {
        next(error);
    }
};
