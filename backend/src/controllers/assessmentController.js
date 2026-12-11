
import mongoose from "mongoose";
import Assessment from "../models/Assessment.js";
import Product from "../models/Product.js";
import PackageImage from "../models/PackageImage.js";
import ExtractionResult from "../models/ExtractionResult.js";
import ComplianceResult from "../models/ComplianceResult.js";
import LegalRule from "../models/LegalRule.js";
import Report from "../models/Report.js";
import Notification from "../models/Notification.js";
import {
    enqueueCloudinaryCleanupTasks,
    processPendingCleanupTasks
} from "../services/cleanupService.js";

export const createAssessment = async (req, res) => {
    try {
        const { productId, notes } = req.body;

        if (!mongoose.isValidObjectId(productId)) {
            return res.status(400).json({
                success: false,
                message: "A valid product ID is required."
            });
        }

        const product = await Product.findById(productId);

        if (!product) {
            return res.status(404).json({
                success: false,
                message: "Product not found."
            });
        }

        if (
            req.user.role !== "admin" &&
            product.createdBy.toString() !== req.user._id.toString()
        ) {
            return res.status(403).json({
                success: false,
                message: "You cannot create an assessment for this product."
            });
        }

        const assessment = await Assessment.create({
            product: product._id,
            createdBy: req.user._id,
            notes
        });

        res.status(201).json({
            success: true,
            message: "Assessment created successfully.",
            assessment
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to create assessment."
        });
    }
};

export const getAllAssessments = async (req, res) => {
    try {
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));

        const filter = {};

        if (req.user.role !== "admin") {
            filter.createdBy = req.user._id;
        }

        if (req.query.status) {
            filter.assessmentStatus = req.query.status;
        }

        const [assessments, total] = await Promise.all([
            Assessment.find(filter)
                .populate("product", "productName brand category")
                .populate("createdBy", "name email")
                .populate("images")
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit),
            Assessment.countDocuments(filter)
        ]);

        res.status(200).json({
            success: true,
            assessments,
            pagination: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to retrieve assessments."
        });
    }
};

export const getAssessmentById = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid assessment ID."
            });
        }

        const assessment = await Assessment.findById(req.params.id)
            .populate("product")
            .populate("createdBy", "name email")
            .populate("images");

        if (!assessment) {
            return res.status(404).json({
                success: false,
                message: "Assessment not found."
            });
        }

        if (
            req.user.role !== "admin" &&
            assessment.createdBy._id.toString() !== req.user._id.toString()
        ) {
            return res.status(403).json({
                success: false,
                message: "You cannot access this assessment."
            });
        }

        res.status(200).json({
            success: true,
            assessment
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to retrieve assessment."
        });
    }
};

export const updateAssessment = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid assessment ID."
            });
        }

        const assessment = await Assessment.findById(req.params.id);

        if (!assessment) {
            return res.status(404).json({
                success: false,
                message: "Assessment not found."
            });
        }

        if (
            req.user.role !== "admin" &&
            assessment.createdBy.toString() !== req.user._id.toString()
        ) {
            return res.status(403).json({
                success: false,
                message: "You cannot update this assessment."
            });
        }

        if (assessment.assessmentStatus !== "draft") {
            return res.status(400).json({
                success: false,
                message: "Only draft assessments can be edited."
            });
        }

        if (req.body.notes !== undefined) {
            assessment.notes = req.body.notes;
        }

        await assessment.save();

        res.status(200).json({
            success: true,
            message: "Assessment updated successfully.",
            assessment
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: "Unable to update assessment."
        });
    }
};

const isUnsupportedTransactionError = (error) => {
    const msg = String(error?.message || "");
    return (
        error?.code === 20 ||
        error?.codeName === "IllegalOperation" ||
        msg.includes("Transaction numbers are only allowed on a replica set member or mongos") ||
        msg.includes("sessions are not supported")
    );
};

const executeAssessmentCascadeDeletes = async (assessmentId, reportIds, session) => {
    const sessionOpts = { session };
    const reportResourceIds = [assessmentId, ...reportIds];

    await ComplianceResult.deleteMany({ assessment: assessmentId }, sessionOpts);
    await Report.deleteMany({ assessment: assessmentId }, sessionOpts);
    await ExtractionResult.deleteMany({ assessment: assessmentId }, sessionOpts);
    await PackageImage.deleteMany({ assessment: assessmentId }, sessionOpts);
    await Notification.deleteMany(
        {
            $or: [
                { resourceType: "Assessment", resourceId: assessmentId },
                { resourceType: "Report", resourceId: { $in: reportResourceIds } }
            ]
        },
        sessionOpts
    );
    await Assessment.deleteOne({ _id: assessmentId }, sessionOpts);
};

export const deleteAssessment = async (req, res) => {
    let session = null;
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid assessment ID."
            });
        }

        const assessment = await Assessment.findById(req.params.id);

        if (!assessment) {
            return res.status(404).json({
                success: false,
                message: "Assessment not found."
            });
        }

        if (
            req.user.role !== "admin" &&
            assessment.createdBy.toString() !== req.user._id.toString()
        ) {
            return res.status(403).json({
                success: false,
                message: "You cannot delete this assessment."
            });
        }

        if (assessment.images.length > 0) {
            return res.status(409).json({
                success: false,
                message: "Remove the assessment images before deleting this assessment."
            });
        }

        const [residualImages, reportDocs] = await Promise.all([
            PackageImage.find({ assessment: assessment._id })
                .select("publicId")
                .lean(),
            Report.find({ assessment: assessment._id })
                .select("_id")
                .lean()
        ]);

        const publicIds = residualImages.map((img) => img.publicId).filter(Boolean);
        const reportIds = reportDocs.map((doc) => doc._id);

        let enqueuedTasks = [];

        session = await mongoose.startSession();
        session.startTransaction();

        await executeAssessmentCascadeDeletes(assessment._id, reportIds, session);
        enqueuedTasks = await enqueueCloudinaryCleanupTasks(
            publicIds,
            assessment._id,
            session
        );

        await session.commitTransaction();

        let storageCleanup = null;
        if (enqueuedTasks.length > 0) {
            const summary = await processPendingCleanupTasks({
                taskIds: enqueuedTasks.map((t) => t._id),
                forceRetryDue: true
            });
            storageCleanup = {
                processed: summary.processed,
                completed: summary.completed,
                pending: summary.pending
            };
        } else {
            processPendingCleanupTasks({ limit: 10 }).catch(() => {});
        }

        return res.status(200).json({
            success: true,
            message: "Assessment deleted successfully.",
            ...(storageCleanup ? { storageCleanup } : {})
        });
    } catch (error) {
        if (session && session.inTransaction()) {
            await session.abortTransaction().catch(() => {});
        }

        if (isUnsupportedTransactionError(error)) {
            return res.status(503).json({
                success: false,
                message: "Assessment deletion requires MongoDB transaction support, which is unavailable on this database connection."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to delete assessment."
        });
    } finally {
        if (session) {
            await session.endSession().catch(() => {});
        }
    }
};

export const retryPendingCleanupTasks = async (req, res) => {
    try {
        const limit = req.body?.limit || 50;
        const cleanup = await processPendingCleanupTasks({
            forceRetryDue: true,
            limit
        });

        return res.status(200).json({
            success: true,
            message: "Pending Cloudinary cleanup tasks processed.",
            cleanup
        });
    } catch {
        return res.status(500).json({
            success: false,
            message: "Unable to process pending cleanup tasks."
        });
    }
};

export const getDashboardSummary = async (req, res) => {
    try {
        const isAdmin = req.user.role === "admin";
        const ownerFilter = isAdmin ? {} : { createdBy: req.user._id };

        const [
            statusGroups,
            accessibleAssessments,
            recentAssessments,
            totalProducts,
            totalRules
        ] = await Promise.all([
            Assessment.aggregate([
                { $match: ownerFilter },
                { $group: { _id: "$assessmentStatus", count: { $sum: 1 } } }
            ]),
            Assessment.find(ownerFilter)
                .select("_id product assessmentStatus createdAt updatedAt")
                .populate("product", "productName")
                .sort({ updatedAt: -1 })
                .lean(),
            Assessment.find(ownerFilter)
                .populate("product", "productName brand category")
                .populate("createdBy", "name email")
                .populate("images")
                .sort({ createdAt: -1 })
                .limit(6)
                .lean(),
            Product.countDocuments(ownerFilter),
            isAdmin ? LegalRule.countDocuments({}) : Promise.resolve(null)
        ]);

        const statusCounts = {
            draft: 0,
            uploaded: 0,
            queued: 0,
            processing: 0,
            extraction_review: 0,
            ready_for_validation: 0,
            validation_completed: 0,
            manual_review: 0,
            failed: 0
        };

        for (const group of statusGroups) {
            if (group?._id && Object.hasOwn(statusCounts, group._id)) {
                statusCounts[group._id] = group.count;
            }
        }

        const totalAssessments = accessibleAssessments.length;
        const statusDistribution = {
            draft: statusCounts.draft,
            uploaded: statusCounts.uploaded,
            processing: statusCounts.processing + statusCounts.queued,
            extraction_review: statusCounts.extraction_review,
            ready_for_validation: statusCounts.ready_for_validation,
            validation_completed: statusCounts.validation_completed,
            manual_review: statusCounts.manual_review,
            failed: statusCounts.failed
        };

        const accessibleIds = accessibleAssessments.map((a) => a._id);
        const complianceDistribution = {
            compliant: 0,
            non_compliant: 0,
            requires_review: 0,
            pending: totalAssessments
        };

        let recentExtractions = [];
        let complianceStatsByAssessment = [];

        if (accessibleIds.length > 0) {
            [complianceStatsByAssessment, recentExtractions] = await Promise.all([
                ComplianceResult.aggregate([
                    { $match: { assessment: { $in: accessibleIds } } },
                    {
                        $group: {
                            _id: "$assessment",
                            total: { $sum: 1 },
                            passed: { $sum: { $cond: [{ $eq: ["$status", "passed"] }, 1, 0] } },
                            needsAttention: { $sum: { $cond: [{ $eq: ["$status", "needs_attention"] }, 1, 0] } },
                            manualReview: { $sum: { $cond: [{ $eq: ["$status", "manual_review"] }, 1, 0] } },
                            latestCheckedAt: { $max: "$checkedAt" }
                        }
                    }
                ]),
                ExtractionResult.find({ assessment: { $in: accessibleIds.slice(0, 20) } })
                    .select("assessment processingStatus extractedAt reviewedAt updatedAt")
                    .sort({ updatedAt: -1 })
                    .limit(12)
                    .lean()
            ]);

            let evaluatedCount = 0;
            for (const entry of complianceStatsByAssessment) {
                const applicable = entry.passed + entry.needsAttention + entry.manualReview;
                if (entry.total === 0) continue;

                evaluatedCount += 1;
                if (entry.needsAttention > 0) {
                    complianceDistribution.non_compliant += 1;
                } else if (entry.manualReview > 0 || applicable === 0) {
                    complianceDistribution.requires_review += 1;
                } else {
                    complianceDistribution.compliant += 1;
                }
            }
            complianceDistribution.pending = Math.max(0, totalAssessments - evaluatedCount);
        }

        const assessmentNameMap = new Map(
            accessibleAssessments.map((a) => [
                a._id.toString(),
                a.product?.productName || "Packaging Assessment"
            ])
        );

        const activityEvents = [];
        for (const a of accessibleAssessments.slice(0, 8)) {
            if (a.createdAt) {
                activityEvents.push({
                    type: "assessment_created",
                    title: `Assessment created for ${a.product?.productName || "Product"}`,
                    assessmentId: a._id,
                    status: a.assessmentStatus,
                    timestamp: a.createdAt
                });
            }
        }

        for (const ext of recentExtractions) {
            const name = assessmentNameMap.get(ext.assessment.toString()) || "Product";
            if (ext.extractedAt) {
                activityEvents.push({
                    type: ext.processingStatus === "failed" ? "extraction_failed" : "extraction_completed",
                    title: `OCR extraction completed for ${name}`,
                    assessmentId: ext.assessment,
                    status: ext.processingStatus,
                    timestamp: ext.extractedAt
                });
            }
            if (ext.reviewedAt) {
                activityEvents.push({
                    type: "extraction_approved",
                    title: `Declarations approved for ${name}`,
                    assessmentId: ext.assessment,
                    status: "ready_for_validation",
                    timestamp: ext.reviewedAt
                });
            }
        }

        for (const comp of complianceStatsByAssessment) {
            if (comp.latestCheckedAt) {
                const name = assessmentNameMap.get(comp._id.toString()) || "Product";
                activityEvents.push({
                    type: "compliance_evaluated",
                    title: `Compliance check completed for ${name}`,
                    assessmentId: comp._id,
                    status: comp.needsAttention > 0 ? "non_compliant" : comp.manualReview > 0 ? "requires_review" : "compliant",
                    timestamp: comp.latestCheckedAt
                });
            }
        }

        const recentActivity = activityEvents
            .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
            .slice(0, 8);

        const inProgressAssessments =
            statusDistribution.draft +
            statusDistribution.uploaded +
            statusDistribution.processing;
        const pendingActionAssessments =
            statusDistribution.extraction_review +
            statusDistribution.ready_for_validation +
            statusDistribution.manual_review +
            statusDistribution.failed;
        const pendingAssessments =
            statusDistribution.draft +
            statusDistribution.uploaded +
            statusDistribution.extraction_review +
            statusDistribution.ready_for_validation;

        return res.status(200).json({
            success: true,
            overview: {
                totalAssessments,
                totalProducts,
                totalRules,
                completedAssessments: statusDistribution.validation_completed,
                pendingAssessments,
                processingAssessments: statusDistribution.processing,
                failedAssessments: statusDistribution.failed,
                inProgressAssessments,
                pendingActionAssessments,
                compliantAssessments: complianceDistribution.compliant,
                nonCompliantAssessments: complianceDistribution.non_compliant,
                manualReviewAssessments: statusDistribution.manual_review
            },
            statusDistribution,
            complianceDistribution,
            actionableItems: {
                extractionReview: statusDistribution.extraction_review,
                readyForValidation: statusDistribution.ready_for_validation,
                manualReview: statusDistribution.manual_review,
                failedProcessing: statusDistribution.failed
            },
            recentAssessments,
            recentActivity
        });
    } catch (error) {
        console.error("Dashboard summary error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load dashboard summary."
        });
    }
};
