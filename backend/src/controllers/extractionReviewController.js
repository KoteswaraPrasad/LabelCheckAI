import mongoose from "mongoose";
import Assessment from "../models/Assessment.js";
import ExtractionResult from "../models/ExtractionResult.js";
import { notifyUniqueRecipients } from "../services/notificationService.js";
import { resolveCanonicalExtractionFieldName } from "../utils/extractionAdapter.js";

/**
 * Validates the assessment ID, checks existence, and enforces ownership rules.
 * Admins have full access; standard users are restricted to their own assessments.
 */
const getAccessibleAssessment = async (assessmentId, user) => {
    if (!assessmentId || !mongoose.isValidObjectId(assessmentId)) {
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

/**
 * 1. getReviewedExtraction
 * Retrieves extraction results, field confidence, image references,
 * and review/correction metadata for a given assessment.
 */
export const getReviewedExtraction = async (req, res, next) => {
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

        const extraction = await ExtractionResult.findOne({
            assessment: assessment._id
        })
            .populate("extractedFields.sourceImage", "imageUrl originalName")
            .populate("extractedFields.correctedBy", "name email")
            .populate("reviewedBy", "name email");

        if (!extraction) {
            return res.status(404).json({
                success: false,
                message: "Extraction record not found for this assessment."
            });
        }

        return res.status(200).json({
            success: true,
            data: extraction
        });
    } catch (error) {
        next(error);
    }
};

/**
 * 2. updateExtractedFields
 * Safely applies reviewer corrections to extracted fields without mutating
 * original OCR evidence, unrelated fields, or system metadata.
 */
export const updateExtractedFields = async (req, res, next) => {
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

        // Corrections only permitted in extraction_review status
        if (assessment.assessmentStatus !== "extraction_review") {
            return res.status(400).json({
                success: false,
                message: `Corrections are only permitted when assessment status is 'extraction_review'. Current status is '${assessment.assessmentStatus}'.`
            });
        }

        const { fields } = req.body;

        if (!Array.isArray(fields) || fields.length === 0) {
            return res.status(400).json({
                success: false,
                message: "A non-empty 'fields' array is required."
            });
        }

        const extraction = await ExtractionResult.findOne({
            assessment: assessment._id
        });

        if (!extraction) {
            return res.status(404).json({
                success: false,
                message: "Extraction record not found for this assessment."
            });
        }

        // Corrections only permitted when extraction processing is completed
        if (extraction.processingStatus !== "completed") {
            return res.status(400).json({
                success: false,
                message: `Corrections can only be made on completed extractions. Current processing status is '${extraction.processingStatus}'.`
            });
        }

        // Build lookup for existing extractedFields and actual reported missing fields
        const toCanonicalKey = (key) => resolveCanonicalExtractionFieldName(key);

        const existingFieldMap = new Map();
        const existingCanonicalMap = new Map();
        extraction.extractedFields.forEach((field, index) => {
            existingFieldMap.set(field.fieldName, index);
            if (field.originalFieldName) {
                existingFieldMap.set(field.originalFieldName, index);
            }
            existingCanonicalMap.set(toCanonicalKey(field.fieldName), index);
        });

        const rawMissingList = Array.isArray(extraction.rawResponse?.missingFields)
            ? extraction.rawResponse.missingFields
            : Array.isArray(extraction.rawResponse?.missing_fields)
            ? extraction.rawResponse.missing_fields
            : [];

        const allowedMissingFields = new Set();
        for (const missingKey of rawMissingList) {
            if (typeof missingKey === "string" && missingKey.trim()) {
                const trimmed = missingKey.trim();
                allowedMissingFields.add(trimmed);
                allowedMissingFields.add(toCanonicalKey(trimmed));
            }
        }

        const allowedKeys = new Set(["fieldName", "value", "editReason"]);
        const seenFieldNames = new Set();

        // Validation pass: strict schema enforcement, anti-pollution, duplicate check
        for (const item of fields) {
            // Validate that every correction item is a plain object
            if (
                typeof item !== "object" ||
                item === null ||
                Array.isArray(item)
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Each field correction item must be a valid object."
                });
            }

            // Reject unexpected properties other than fieldName, value, and editReason
            const unexpectedKeys = Object.keys(item).filter(
                (key) => !allowedKeys.has(key)
            );
            if (unexpectedKeys.length > 0) {
                return res.status(400).json({
                    success: false,
                    message: `Unexpected property '${unexpectedKeys[0]}' in correction item for field '${item.fieldName || "unknown"}'. Only 'fieldName', 'value', and 'editReason' are allowed.`
                });
            }

            // Validate fieldName property
            if (
                typeof item.fieldName !== "string" ||
                !item.fieldName.trim()
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Each field correction must include a valid 'fieldName' string."
                });
            }

            const fieldName = item.fieldName.trim();

            // Reject duplicate fieldName entries in the same request (including snake/camel and alias variants)
            const canonicalFieldKey = toCanonicalKey(fieldName);
            if (seenFieldNames.has(fieldName) || seenFieldNames.has(canonicalFieldKey)) {
                return res.status(400).json({
                    success: false,
                    message: `Duplicate fieldName '${fieldName}' in request.`
                });
            }
            seenFieldNames.add(fieldName);
            seenFieldNames.add(canonicalFieldKey);

            // Allow updating existing extracted fields or adding actual missing fields reported by extraction
            const existsInExtraction =
                existingFieldMap.has(fieldName) || existingCanonicalMap.has(canonicalFieldKey);
            const isReportedMissing =
                allowedMissingFields.has(fieldName) || allowedMissingFields.has(canonicalFieldKey);

            if (!existsInExtraction && !isReportedMissing) {
                return res.status(400).json({
                    success: false,
                    message: `Field '${fieldName}' does not exist in the extracted fields or reported missing fields.`
                });
            }

            // Require every correction item to contain its own value property (null is permitted)
            if (!Object.prototype.hasOwnProperty.call(item, "value")) {
                return res.status(400).json({
                    success: false,
                    message: `Correction item for field '${fieldName}' must contain a 'value' property.`
                });
            }

            // Validate editReason: accept null, omit it, or a string up to 500 characters
            if (
                Object.prototype.hasOwnProperty.call(item, "editReason") &&
                item.editReason !== undefined &&
                item.editReason !== null
            ) {
                if (typeof item.editReason !== "string") {
                    return res.status(400).json({
                        success: false,
                        message: `'editReason' for field '${fieldName}' must be a string.`
                    });
                }
                if (item.editReason.length > 500) {
                    return res.status(400).json({
                        success: false,
                        message: `'editReason' for field '${fieldName}' cannot exceed 500 characters.`
                    });
                }
            }
        }

        const now = new Date();

        // Correction pass: update existing fields or add reported missing fields while preserving history
        for (const item of fields) {
            const fieldName = item.fieldName.trim();
            const canonicalKey = toCanonicalKey(fieldName);
            const existingIndex = existingFieldMap.get(fieldName) ?? existingCanonicalMap.get(canonicalKey);

            if (existingIndex !== undefined) {
                const targetField = extraction.extractedFields[existingIndex];

                // On first correction, copy existing value & ML confidence metadata into original* fields.
                // Manually corrected values must not inherit the prior ML confidence.
                if (!targetField.isCorrected) {
                    targetField.originalValue = targetField.value;
                    targetField.originalConfidence = targetField.confidence ?? null;
                    targetField.originalSourceOcrConfidence = targetField.sourceOcrConfidence ?? null;
                }

                // Assign updated value (null, string, number, or nested object) and clear active ML confidence
                targetField.value = item.value;
                targetField.confidence = null;
                targetField.sourceOcrConfidence = null;

                // Set audit tracking fields
                targetField.isCorrected = true;
                targetField.needsReview = false;
                targetField.correctedBy = req.user._id;
                targetField.correctedAt = now;

                // Save optional editReason
                if (item.editReason !== undefined) {
                    targetField.editReason = item.editReason ? item.editReason.trim() : null;
                }
            } else {
                const newIndex = extraction.extractedFields.length;
                const persistedFieldName = canonicalKey || fieldName;
                extraction.extractedFields.push({
                    fieldName: persistedFieldName,
                    value: item.value,
                    confidence: null,
                    sourceOcrConfidence: null,
                    sourceImage: null,
                    originalValue: null,
                    originalConfidence: null,
                    originalSourceOcrConfidence: null,
                    isCorrected: true,
                    needsReview: false,
                    correctedBy: req.user._id,
                    correctedAt: now,
                    editReason:
                        item.editReason !== undefined
                            ? item.editReason
                                ? item.editReason.trim()
                                : null
                            : null
                });
                existingFieldMap.set(persistedFieldName, newIndex);
                existingCanonicalMap.set(canonicalKey, newIndex);
            }

            // Confidence and sourceImage remain untouched
        }

        // Notify Mongoose of mutations to Mixed types in the subdocument array
        extraction.markModified("extractedFields");

        await extraction.save();

        // Populate references for the response
        await extraction.populate([
            { path: "extractedFields.sourceImage", select: "imageUrl originalName" },
            { path: "extractedFields.correctedBy", select: "name email" },
            { path: "reviewedBy", select: "name email" }
        ]);

        return res.status(200).json({
            success: true,
            message: "Extracted fields updated successfully.",
            data: extraction
        });
    } catch (error) {
        next(error);
    }
};

/**
 * 3. approveExtraction
 * Approves the reviewed extraction, records reviewer audit metadata,
 * and advances the assessment workflow to 'ready_for_validation'.
 */
export const approveExtraction = async (req, res, next) => {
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

        // Allow approval only when assessmentStatus is extraction_review
        if (assessment.assessmentStatus !== "extraction_review") {
            return res.status(400).json({
                success: false,
                message: `Approval is only permitted when assessment status is 'extraction_review'. Current status is '${assessment.assessmentStatus}'.`
            });
        }

        // Retrieve associated ExtractionResult
        const extraction = await ExtractionResult.findOne({
            assessment: assessment._id
        });

        if (!extraction) {
            return res.status(404).json({
                success: false,
                message: "Extraction record not found for this assessment."
            });
        }

        // Require processingStatus to be completed
        if (extraction.processingStatus !== "completed") {
            return res.status(400).json({
                success: false,
                message: `Only completed extractions can be approved. Current processing status is '${extraction.processingStatus}'.`
            });
        }

        const { reviewNotes } = req.body || {};

        // Validate reviewNotes if provided
        if (reviewNotes !== undefined && reviewNotes !== null) {
            if (typeof reviewNotes !== "string") {
                return res.status(400).json({
                    success: false,
                    message: "'reviewNotes' must be a string."
                });
            }

            if (reviewNotes.length > 1000) {
                return res.status(400).json({
                    success: false,
                    message: "'reviewNotes' cannot exceed 1000 characters."
                });
            }
        }

        const now = new Date();

        // Save review metadata on extraction
        extraction.reviewedBy = req.user._id;
        extraction.reviewedAt = now;
        extraction.reviewNotes =
            reviewNotes && typeof reviewNotes === "string" && reviewNotes.trim()
                ? reviewNotes.trim()
                : null;

        // Update assessment status
        assessment.assessmentStatus = "ready_for_validation";

        // Save both documents
        await extraction.save();
        await assessment.save();

        await notifyUniqueRecipients([assessment.createdBy, req.user._id], () => ({
            actor: req.user._id,
            type: "EXTRACTION_APPROVED",
            severity: "success",
            title: "Extraction Approved",
            message: "Extracted label declarations were approved. Assessment is ready for compliance validation.",
            resourceType: "Assessment",
            resourceId: assessment._id,
            link: `/assessments/${assessment._id}`,
            dedupeKey: `extraction_approved:${assessment._id}:${now.getTime()}`,
        }));

        // Populate extraction references for clean response
        await extraction.populate([
            { path: "extractedFields.sourceImage", select: "imageUrl originalName" },
            { path: "extractedFields.correctedBy", select: "name email" },
            { path: "reviewedBy", select: "name email" }
        ]);

        return res.status(200).json({
            success: true,
            message: "Extraction approved successfully. Assessment is ready for validation.",
            data: {
                assessment,
                extraction
            }
        });
    } catch (error) {
        next(error);
    }
};
