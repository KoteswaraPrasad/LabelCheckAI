
import mongoose from "mongoose";
import ExtractionResult from "../models/ExtractionResult.js";
import PackageImage from "../models/PackageImage.js";
import { createNotification } from "./notificationService.js";

import { getMlConfig } from "../config/mlConfig.js";
import {
    submitToMlService,
    checkMlJobStatus,
    getMockExtractionResult,
    isMockMode,
    MlServiceError
} from "./mlService.js";

const normalizeExtractedFields = (fields, images) => {
    const validImageIds = new Set(
        (images || []).map((image) => image?._id?.toString()).filter(Boolean)
    );
    const resolveValidImageId = (candidateId) => {
        if (!candidateId) return null;
        const idStr = candidateId.toString();
        return validImageIds.has(idStr) ? idStr : null;
    };

    if (Array.isArray(fields)) {
        return fields.map((field) => ({
            fieldName: field.fieldName,
            originalFieldName: field.originalFieldName ?? null,
            value: field.value ?? null,
            normalizedValue:
                field.normalizedValue !== undefined ? field.normalizedValue : (field.value ?? null),
            originalText: field.originalText ?? null,
            confidence:
                typeof field.confidence === "number" &&
                Number.isFinite(field.confidence) &&
                field.confidence >= 0 &&
                field.confidence <= 1
                    ? field.confidence
                    : null,
            sourceOcrConfidence:
                typeof field.sourceOcrConfidence === "number" &&
                Number.isFinite(field.sourceOcrConfidence)
                    ? field.sourceOcrConfidence
                    : null,
            sourceImage: resolveValidImageId(field.sourceImageId || field.sourceImage),
            sourceImageName: field.sourceImageName ?? null,
            sourceEngine: field.sourceEngine ?? null,
            validationStatus: field.validationStatus ?? null,
            validationMessage: field.validationMessage ?? null,
            needsReview: Boolean(field.needsReview),
            isConflicting: Boolean(field.isConflicting),
            originalValue: null,
            originalConfidence: null,
            originalSourceOcrConfidence: null,
            isCorrected: Boolean(field.isCorrected),
            candidates: Array.isArray(field.candidates)
                ? field.candidates.map((cand) => ({
                      value: cand?.value ?? null,
                      normalizedValue: cand?.normalizedValue ?? cand?.value ?? null,
                      originalText: cand?.originalText ?? null,
                      confidence:
                          typeof cand?.confidence === "number" &&
                          Number.isFinite(cand.confidence) &&
                          cand.confidence >= 0 &&
                          cand.confidence <= 1
                              ? cand.confidence
                              : null,
                      sourceOcrConfidence:
                          typeof cand?.sourceOcrConfidence === "number" &&
                          Number.isFinite(cand.sourceOcrConfidence)
                              ? cand.sourceOcrConfidence
                              : null,
                      sourceImage: cand?.sourceImage ?? null,
                      sourceImageId: resolveValidImageId(cand?.sourceImageId),
                      sourceEngine: cand?.sourceEngine ?? null,
                      needsReview: Boolean(cand?.needsReview)
                  }))
                : []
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
    extraction.reviewedBy = null;
    extraction.reviewedAt = null;
    extraction.reviewNotes = null;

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

                await createNotification({
                    recipient: assessment.createdBy,
                    type: "EXTRACTION_FAILED",
                    severity: "error",
                    title: "Label Extraction Failed",
                    message: extraction.errorMessage,
                    resourceType: "Assessment",
                    resourceId: assessment._id,
                    link: `/assessments/${assessment._id}`,
                    dedupeKey: `extraction_failed:${assessment._id}:${extraction.updatedAt?.getTime() || Date.now()}`,
                });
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

        await createNotification({
            recipient: assessment.createdBy,
            type: "EXTRACTION_COMPLETED",
            severity: extraction.warnings?.length ? "warning" : "success",
            title: "Extraction Ready for Review",
            message: `Label OCR extraction finished (${extraction.extractedFields?.length || 0} fields detected). Review and approve before compliance check.`,
            resourceType: "Assessment",
            resourceId: assessment._id,
            link: `/assessments/${assessment._id}`,
            dedupeKey: `extraction_completed:${assessment._id}:${extraction.extractedAt?.getTime() || Date.now()}`,
        });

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

            await createNotification({
                recipient: assessment.createdBy,
                type: "EXTRACTION_FAILED",
                severity: "error",
                title: "Label Extraction Failed",
                message: errorMessage,
                resourceType: "Assessment",
                resourceId: assessment._id,
                link: `/assessments/${assessment._id}`,
                dedupeKey: `extraction_failed:${assessment._id}:${extraction.updatedAt?.getTime() || Date.now()}`,
            });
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

    await createNotification({
        recipient: assessment.createdBy,
        type: "EXTRACTION_COMPLETED",
        severity: extraction.warnings?.length ? "warning" : "success",
        title: "Extraction Ready for Review",
        message: `Label OCR extraction finished (${extraction.extractedFields?.length || 0} fields detected). Review and approve before compliance check.`,
        resourceType: "Assessment",
        resourceId: assessment._id,
        link: `/assessments/${assessment._id}`,
        dedupeKey: `extraction_completed:${assessment._id}:${extraction.extractedAt?.getTime() || Date.now()}`,
    });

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
