
import mongoose from "mongoose";
import Assessment from "../models/Assessment.js";
import ExtractionResult from "../models/ExtractionResult.js";

import {
    startExtraction,
    refreshExtractionStatus
} from "../services/extractionService.js";
import { MlServiceError } from "../services/mlService.js";

const getAccessibleAssessment = async (assessmentId, user) => {
    if (!mongoose.isValidObjectId(assessmentId)) {
        return { error: "invalid_id" };
    }

    const assessment = await Assessment.findById(assessmentId);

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

export const analyzeAssessment = async (req, res, next) => {
    try {
        const result = await getAccessibleAssessment(
            req.params.id,
            req.user
        );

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

        if (!assessment.images?.length) {
            return res.status(400).json({
                success: false,
                message: "Upload at least one image before analysis."
            });
        }

        if (
            !["draft", "uploaded", "failed", "extraction_review"].includes(
                assessment.assessmentStatus
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "This assessment cannot be submitted for analysis at its current stage."
            });
        }

        const extraction = await startExtraction(assessment);

        return res.status(202).json({
            success: true,
            message:
                extraction.processingStatus === "completed"
                    ? "Image analysis completed."
                    : "Image analysis submitted successfully.",
            data: extraction
        });
    } catch (error) {
        if (error instanceof MlServiceError) {
            return res.status(error.statusCode || 502).json({
                success: false,
                message: error.message,
                code: error.code,
                ...(error.details ? { details: error.details } : {})
            });
        }

        console.error("Assessment analysis error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to analyze assessment images at this time."
        });
    }
};

export const getExtraction = async (req, res, next) => {
    try {
        const result = await getAccessibleAssessment(
            req.params.id,
            req.user
        );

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

        const extraction = await refreshExtractionStatus(assessment);

        if (!extraction) {
            return res.status(404).json({
                success: false,
                message: "No extraction record found for this assessment."
            });
        }

        return res.status(200).json({
            success: true,
            data: extraction
        });
    } catch (error) {
        console.error("Get extraction error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to retrieve extraction status."
        });
    }
};
