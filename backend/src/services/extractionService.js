
import mongoose from "mongoose";
import ExtractionResult from "../models/ExtractionResult.js";
import PackageImage from "../models/PackageImage.js";

import {
    submitToMlService,
    checkMlJobStatus,
    getMockExtractionResult,
    isMockMode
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
    const images = await PackageImage.find({
        assessment: assessment._id
    });

    if (!images.length) {
        throw new Error("No uploaded images found for this assessment.");
    }

    let extraction = await ExtractionResult.findOne({
        assessment: assessment._id
    });

    if (extraction?.processingStatus === "processing") {
        throw new Error("An extraction is already processing.");
    }

    if (!extraction) {
        extraction = new ExtractionResult({
            assessment: assessment._id
        });
    }

    extraction.processingStatus = "pending";
    extraction.errorMessage = null;
    extraction.extractedFields = [];
    extraction.warnings = [];
    extraction.extractedAt = null;
    extraction.mlRequestId = null;

    await extraction.save();

    assessment.assessmentStatus = "queued";
    await assessment.save();

    const imageUrls = images.map(image => image.imageUrl);

    if (isMockMode()) {
        extraction.processingStatus = "processing";
        await extraction.save();

        assessment.assessmentStatus = "processing";
        await assessment.save();

        const mockResult = await getMockExtractionResult(imageUrls);

        if (!mockResult.success) {
            throw new Error(mockResult.error);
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
        extraction,
        imageUrls
    );

    if (!submission.success || !submission.data.mlRequestId) {
        extraction.processingStatus = "failed";
        extraction.errorMessage =
            submission.error || "ML service did not return a request ID.";

        await extraction.save();

        assessment.assessmentStatus = "failed";
        await assessment.save();

        throw new Error(extraction.errorMessage);
    }

    extraction.mlRequestId = submission.data.mlRequestId;
    extraction.processingStatus = "processing";

    await extraction.save();

    assessment.assessmentStatus = "processing";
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
