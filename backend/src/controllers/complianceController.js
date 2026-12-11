import mongoose from "mongoose";
import Assessment from "../models/Assessment.js";
import ExtractionResult from "../models/ExtractionResult.js";
import ComplianceResult from "../models/ComplianceResult.js";
import { evaluateAssessmentCompliance } from "../services/complianceProvider.js";
import { notifyUniqueRecipients } from "../services/notificationService.js";

/**
 * Validates assessment ID, checks existence, and enforces ownership rules.
 * Admins have full access; standard users are restricted to their own assessments.
 */
const getAccessibleAssessment = async (assessmentId, user, populateProduct = false) => {
    if (!assessmentId || !mongoose.isValidObjectId(assessmentId)) {
        return { error: "invalid_id" };
    }

    let query = Assessment.findById(assessmentId);
    if (populateProduct) {
        query = query.populate("product");
    }

    const assessment = await query.exec();

    if (!assessment) {
        return { error: "not_found" };
    }

    if (
        user.role !== "admin" &&
        assessment.createdBy.toString() !== user._id.toString()
    ) {
        return { error: "forbidden" };
    }

    return { assessment };
};

/**
 * 1. runComplianceCheck
 * Evaluates extracted product label data against applicable Legal Metrology rules.
 */
export const runComplianceCheck = async (req, res, next) => {
    try {
        const assessmentId = req.params.assessmentId || req.params.id;
        const result = await getAccessibleAssessment(assessmentId, req.user, true);

        if (result.error === "invalid_id") {
            return res.status(400).json({
                success: false,
                message: "Invalid assessment ID."
            });
        }

        if (result.error === "not_found") {
            return res.status(404).json({
                success: false,
                message: "Assessment not found."
            });
        }

        if (result.error === "forbidden") {
            return res.status(403).json({
                success: false,
                message: "Access denied."
            });
        }

        const { assessment } = result;

        // Ensure assessment is in ready_for_validation (or allows re-evaluation if already validated)
        if (!["ready_for_validation", "validation_completed", "manual_review"].includes(assessment.assessmentStatus)) {
            return res.status(400).json({
                success: false,
                message: `Assessment is not ready for compliance validation. Current status is '${assessment.assessmentStatus}'. It must be in 'ready_for_validation' status.`
            });
        }

        // Retrieve the approved ExtractionResult
        const extraction = await ExtractionResult.findOne({
            assessment: assessment._id
        });

        if (!extraction) {
            return res.status(404).json({
                success: false,
                message: "Extraction record not found for this assessment."
            });
        }

        if (extraction.processingStatus !== "completed") {
            return res.status(400).json({
                success: false,
                message: `Extraction is not completed (current status: '${extraction.processingStatus}').`
            });
        }

        if (!extraction.reviewedAt) {
            return res.status(400).json({
                success: false,
                message: "Extraction must be reviewed and approved before running compliance check."
            });
        }

        // Run evaluation using compliance provider boundary
        const { results, overallStatus, statistics } = await evaluateAssessmentCompliance(
            extraction,
            assessment.product
        );

        // Update assessment lifecycle status according to evaluation outcome
        if (overallStatus === "requires_review") {
            assessment.assessmentStatus = "manual_review";
        } else {
            assessment.assessmentStatus = "validation_completed";
        }
        assessment.completedAt = new Date();
        await assessment.save();

        const complianceHeadline =
            overallStatus === "compliant"
                ? "Compliance Check Passed"
                : overallStatus === "requires_review"
                ? "Compliance Requires Manual Review"
                : "Compliance Check Completed with Findings";

        await notifyUniqueRecipients([assessment.createdBy, req.user._id], () => ({
            actor: req.user._id,
            type: "COMPLIANCE_COMPLETED",
            severity: overallStatus === "compliant" ? "success" : "warning",
            title: complianceHeadline,
            message: `Evaluation finished for ${assessment.product?.productName || "assessment"}: ${statistics?.passed ?? 0} passed, ${statistics?.needsAttention ?? 0} needs attention, ${statistics?.manualReview ?? 0} manual review.`,
            resourceType: "Assessment",
            resourceId: assessment._id,
            link: `/assessments/${assessment._id}`,
            dedupeKey: `compliance_completed:${assessment._id}:${assessment.completedAt.getTime()}`,
        }));

        return res.status(200).json({
            success: true,
            message: "Legal Metrology compliance check completed successfully.",
            overallStatus,
            statistics,
            results,
            assessment
        });
    } catch (error) {
        next(error);
    }
};

/**
 * 2. getComplianceResults
 * Retrieves saved compliance results and statutory evaluation findings for an assessment.
 */
export const getComplianceResults = async (req, res, next) => {
    try {
        const assessmentId = req.params.assessmentId || req.params.id;
        const result = await getAccessibleAssessment(assessmentId, req.user);

        if (result.error === "invalid_id") {
            return res.status(400).json({
                success: false,
                message: "Invalid assessment ID."
            });
        }

        if (result.error === "not_found") {
            return res.status(404).json({
                success: false,
                message: "Assessment not found."
            });
        }

        if (result.error === "forbidden") {
            return res.status(403).json({
                success: false,
                message: "Access denied."
            });
        }

        const { assessment } = result;

        const results = await ComplianceResult.find({ assessment: assessment._id })
            .populate("rule", "ruleCode title legalReference severity ruleType fieldToCheck")
            .sort({ createdAt: 1 })
            .lean();

        const statistics = {
            total: results.length,
            passed: results.filter((r) => r.status === "passed").length,
            needsAttention: results.filter((r) => r.status === "needs_attention").length,
            manualReview: results.filter((r) => r.status === "manual_review").length,
            notApplicable: results.filter((r) => r.status === "not_applicable").length,
            skipped: results.filter((r) => r.status === "skipped").length
        };

        const applicableRules =
            statistics.passed + statistics.needsAttention + statistics.manualReview;

        let overallStatus = "pending";
        if (results.length > 0) {
            if (statistics.needsAttention > 0) {
                overallStatus = "non_compliant";
            } else if (statistics.manualReview > 0 || applicableRules === 0) {
                overallStatus = "requires_review";
            } else {
                overallStatus = "compliant";
            }
        }

        return res.status(200).json({
            success: true,
            overallStatus,
            statistics,
            results,
            assessment
        });
    } catch (error) {
        next(error);
    }
};
