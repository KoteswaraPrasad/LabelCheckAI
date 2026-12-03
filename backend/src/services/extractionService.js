
import mongoose from "mongoose";
import ExtractionResult from "../models/ExtractionResult.js";
import PackageImage from "../models/PackageImage.js";

import { getMlConfig } from "../config/mlConfig.js";
import {
    submitToMlService,
    checkMlJobStatus,
    getMockExtractionResult,
    isMockMode,
    MlServiceError
} from "./mlService.js";

const normalizeExtractedFields = (fields, images) => {
    if (Array.isArray(fields)) {
        return fields.map(field => ({
            fieldName: field.fieldName,
            value: field.value ?? null,
            confidence: field.confidence ?? null,
            sourceImage: images.some(
                image => image._id.toString() === field.sourceImageId
            )
                ? field.sourceImageId
                : null
        }));
    }

    return Object.entries(fields || {}).map(([fieldName, field]) => {
        const isStructuredObject =
            field !== null &&
            typeof field === "object" &&
            !Array.isArray(field);

        let value = field;

        if (isStructuredObject && Object.hasOwn(field, "value")) {
            const { value: fieldValue, confidence, ...metadata } = field;

            value = Object.keys(metadata).length > 0
                ? { value: fieldValue, ...metadata }
                : fieldValue;
        } else if (
            isStructuredObject &&
            Object.hasOwn(field, "confidence")
        ) {
            const { confidence, ...remaining } = field;
            value = remaining;
        }

        return {
            fieldName,
            value: value ?? null,
            confidence:
                isStructuredObject && !Array.isArray(field)
                    ? field.confidence ?? null
                    : null,
            sourceImage: null
        };
    });
};

const saveCompletedExtraction = async (
    extraction,
    result,
    images
) => {
    const data = result.data || result;

    extraction.extractedFields = normalizeExtractedFields(
        data.extractedFields,
        images
    );

    extraction.warnings = data.warnings || [];
    extraction.modelVersion = data.modelVersion || null;
    extraction.rawResponse = data;
    extraction.processingStatus = "completed";
    extraction.errorMessage = null;
    extraction.extractedAt = new Date();

    await extraction.save();

    return extraction;
};

export const startExtraction = async (assessment) => {
    const mlConfig = getMlConfig();
    const images = await PackageImage.find({
        assessment: assessment._id
    }).sort({ createdAt: 1, _id: 1 });

    if (!images.length) {
        throw new MlServiceError("No uploaded images found for this assessment.", {
            statusCode: 400,
            code: "NO_IMAGES"
        });
    }

    if (images.length > mlConfig.maxImages) {
        throw new MlServiceError(
            `An assessment can submit at most ${mlConfig.maxImages} images for analysis.`,
            { statusCode: 400, code: "TOO_MANY_IMAGES" }
        );
    }

    let extraction = await ExtractionResult.findOne({
        assessment: assessment._id
    });

    if (extraction?.processingStatus === "processing") {
        throw new MlServiceError("An extraction is already processing.", {
            statusCode: 409,
            code: "EXTRACTION_IN_PROGRESS"
        });
    }

    const hasPreviousCompletedExtraction =
        extraction?.processingStatus === "completed" &&
        Boolean(extraction?.extractedAt);

    if (!extraction) {
        extraction = new ExtractionResult({
            assessment: assessment._id
        });
    }

    if (!hasPreviousCompletedExtraction) {
        extraction.processingStatus = "processing";
        extraction.errorMessage = null;
        extraction.extractedFields = [];
        extraction.warnings = [];
        extraction.extractedAt = null;
        extraction.mlRequestId = null;

        await extraction.save();

        assessment.assessmentStatus = "processing";
        await assessment.save();
    }

    const imageUrls = images.map(image => image.imageUrl);

    if (isMockMode()) {
        const mockResult = await getMockExtractionResult(imageUrls);

        if (!mockResult.success) {
            if (!hasPreviousCompletedExtraction) {
                extraction.processingStatus = "failed";
                extraction.errorMessage = mockResult.error || "Mock extraction failed.";
                await extraction.save();

                assessment.assessmentStatus = "failed";
                await assessment.save();
            }

            throw new MlServiceError(mockResult.error || "Mock extraction failed.", {
                statusCode: 500,
                code: "MOCK_EXTRACTION_FAILED"
            });
        }

        await saveCompletedExtraction(
            extraction,
            mockResult.data,
            images
        );

        assessment.assessmentStatus = "extraction_review";
        await assessment.save();

        return extraction;
    }

    const submission = await submitToMlService(
        assessment,
        images
    );

    if (!submission.success || !submission.data) {
        const errorMessage = submission.error || "ML image analysis failed.";

        if (!hasPreviousCompletedExtraction) {
            extraction.processingStatus = "failed";
            extraction.errorMessage = errorMessage;
            if (Array.isArray(submission.warnings) && submission.warnings.length > 0) {
                extraction.warnings = submission.warnings;
            }
            if (submission.rawFailureData) {
                extraction.rawResponse = submission.rawFailureData;
            }

            await extraction.save();

            assessment.assessmentStatus = "failed";
            await assessment.save();
        }

        throw new MlServiceError(errorMessage, {
            statusCode: submission.statusCode || 502,
            code: submission.code || "ML_SERVICE_ERROR",
            details: submission.details || null
        });
    }

    await saveCompletedExtraction(
        extraction,
        submission.data,
        images
    );

    assessment.assessmentStatus = "extraction_review";
    await assessment.save();

    return extraction;
};

export const refreshExtractionStatus = async (assessment) => {
    const extraction = await ExtractionResult.findOne({
        assessment: assessment._id
    });

    if (!extraction) {
        return null;
    }

    if (
        extraction.processingStatus === "completed" ||
        extraction.processingStatus === "failed" ||
        isMockMode()
    ) {
        return extraction;
    }

    if (!extraction.mlRequestId) {
        return extraction;
    }

    const job = await checkMlJobStatus(extraction.mlRequestId);

    if (!job.success) {
        throw new Error(job.error);
    }

    const status = String(job.data.status || "").toLowerCase();

    if (["completed", "success", "succeeded"].includes(status)) {
        if (!job.data.result) {
            throw new Error("ML service completed without returning a result.");
        }

        const images = await PackageImage.find({
            assessment: assessment._id
        });

        await saveCompletedExtraction(
            extraction,
            job.data.result,
            images
        );

        assessment.assessmentStatus = "extraction_review";
        await assessment.save();
    } else if (["failed", "error"].includes(status)) {
        extraction.processingStatus = "failed";
        extraction.errorMessage = "ML processing failed.";

        await extraction.save();

        assessment.assessmentStatus = "failed";
        await assessment.save();
    }

    return extraction;
};
