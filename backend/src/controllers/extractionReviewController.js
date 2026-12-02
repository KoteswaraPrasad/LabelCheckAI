import mongoose from "mongoose";
import Assessment from "../models/Assessment.js";
import ExtractionResult from "../models/ExtractionResult.js";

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

        // Build a map of existing fields for O(1) lookup and to index subdocuments
        const existingFieldMap = new Map();
        extraction.extractedFields.forEach((field, index) => {
            existingFieldMap.set(field.fieldName, index);
        });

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

            // Reject duplicate fieldName entries in the same request
            if (seenFieldNames.has(fieldName)) {
                return res.status(400).json({
                    success: false,
                    message: `Duplicate fieldName '${fieldName}' in request.`
                });
            }
            seenFieldNames.add(fieldName);

            // Reject unknown field names
            if (!existingFieldMap.has(fieldName)) {
                return res.status(400).json({
                    success: false,
                    message: `Field '${fieldName}' does not exist in the extracted fields.`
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

        // Correction pass: update authorized fields, preserve raw evidence, confidence, and image ref
        for (const item of fields) {
            const fieldName = item.fieldName.trim();
            const fieldIndex = existingFieldMap.get(fieldName);
            const targetField = extraction.extractedFields[fieldIndex];

            // On first correction, copy existing value into originalValue.
            // On subsequent corrections, preserve originalValue from the first correction.
            if (!targetField.isCorrected) {
                targetField.originalValue = targetField.value;
            }

            // Assign updated value (null, string, number, or nested object)
            targetField.value = item.value;

            // Set audit tracking fields
            targetField.isCorrected = true;
            targetField.correctedBy = req.user._id;
            targetField.correctedAt = now;

            // Save optional editReason
            if (item.editReason !== undefined) {
                targetField.editReason = item.editReason ? item.editReason.trim() : null;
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
