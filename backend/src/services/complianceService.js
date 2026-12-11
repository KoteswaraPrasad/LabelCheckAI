import mongoose from "mongoose";
import LegalRule from "../models/LegalRule.js";
import ComplianceResult from "../models/ComplianceResult.js";
import Assessment from "../models/Assessment.js";
import ApiError from "../utils/ApiError.js";
import { adaptExtractedFieldsToDictionary } from "../utils/extractionAdapter.js";

/**
 * Evaluate compliance of an extraction against active legal rules
 * matching the product's category or marked for "all" categories.
 *
 * Safe replacement strategy:
 * - Computes all evaluation results in memory first.
 * - Uses a MongoDB session transaction where supported.
 * - If transactions are unsupported (e.g. standalone Mongo), inserts new results before deleting old ones.
 * - Does not modify or mutate Assessment document status (managed exclusively by controller).
 *
 * @param {Object} extraction - ExtractionResult document with extractedFields
 * @param {Object} [product] - Product document with category (resolved automatically if omitted)
 * @returns {Promise<{ results: ComplianceResult[], overallStatus: string, statistics: Object }>}
 */
export const evaluateCompliance = async (extraction, product = null) => {
  if (!extraction) {
    throw new Error("Extraction record is required for compliance evaluation.");
  }

  const assessmentId = extraction.assessment?._id || extraction.assessment;

  // Resolve category if not directly passed
  let category = product?.category;
  if (!category && assessmentId) {
    const assessmentDoc = await Assessment.findById(assessmentId).populate("product");
    if (assessmentDoc?.product) {
      category = assessmentDoc.product.category;
    }
  }

  // Query active rules applicable to this category OR "all" categories
  const categoryFilter = category
    ? { $in: [category, "all"] }
    : { $in: ["all"] };

  const rules = await LegalRule.find({
    isActive: true,
    applicableCategories: categoryFilter,
  }).sort({ severity: 1, ruleCode: 1 });

  if (rules.length === 0) {
    throw new ApiError(
      400,
      "No active statutory Legal Metrology rules apply to this product category. Seed or activate rules before running compliance evaluation."
    );
  }

  // Adapt extractedFields array into a standardized lookup dictionary
  const fields = adaptExtractedFieldsToDictionary(extraction);

  const evaluationBatch = [];
  const checkedAt = new Date();

  for (const rule of rules) {
    let status;
    let finding;
    let evidence = "";
    let recommendation = "";
    let confidence = null;

    // Rules requiring physical verification always route to manual_review
    if (rule.requiresPhysicalVerification) {
      status = "manual_review";
      finding =
        "This requirement cannot be verified from packaging images alone and requires physical measurement, weighment, or laboratory inspection.";
      recommendation =
        "Arrange for physical verification by a qualified inspector.";
    } else {
      switch (rule.ruleType) {
        case "presence": {
          const field = fields[rule.fieldToCheck];

          // Handle array fields (e.g. ingredients list)
          if (Array.isArray(field?.value)) {
            const list = field.value;
            if (list.length > 0 && list.some((item) => (item?.value || item))) {
              if (!field.isCorrected && typeof field.confidence === "number" && field.confidence < 0.3) {
                status = "manual_review";
                finding = `${rule.title}: Array field detected with low OCR confidence (${Math.round(field.confidence * 100)}%). Manual verification recommended.`;
                confidence = field.confidence;
              } else {
                status = "passed";
                finding = `${rule.title}: Field is present with ${list.length} entries.`;
                evidence = list.map((item) => (item?.value || item)).join(", ");
                confidence = field.confidence ?? null;
              }
            } else if (!field?.isCorrected) {
              // Absent or low-confidence uncorrected field -> manual_review
              status = "manual_review";
              finding = `${rule.title}: Declaration could not be reliably detected from packaging images. Manual verification recommended.`;
              recommendation = "Re-upload clearer packaging images or manually inspect the physical label.";
              confidence = field?.confidence ?? null;
            } else {
              // Human confirmed field was missing/empty
              status = "needs_attention";
              finding = `${rule.title}: Required array declaration is confirmed missing or empty.`;
              recommendation = `Ensure "${rule.fieldToCheck}" is clearly declared on the packaging.`;
              confidence = 1.0;
            }
            break;
          }

          // Handle regular fields
          if (field && field.value !== null && field.value !== undefined && String(field.value).trim() !== "") {
            // Field is present and has content
            if (!field.isCorrected && typeof field.confidence === "number" && field.confidence < 0.3) {
              // Low confidence OCR detection -> manual_review
              status = "manual_review";
              finding = `${rule.title}: Declaration detected with low OCR confidence (${Math.round(field.confidence * 100)}%). Manual verification required.`;
              evidence = typeof field.rawValue === "object" ? JSON.stringify(field.rawValue) : String(field.value);
              confidence = field.confidence;
              recommendation = "Inspect the physical package or provide clearer photos to confirm this text.";
            } else {
              // High confidence OCR or human-corrected field -> passed
              status = "passed";
              finding = `${rule.title}: Field is present.`;
              evidence = typeof field.rawValue === "object" ? JSON.stringify(field.rawValue) : String(field.value);
              confidence = field.confidence ?? null;
            }
          } else {
            // Field is missing or empty
            if (field?.isCorrected) {
              // Reviewer deliberately verified the field was absent on physical packaging
              status = "needs_attention";
              finding = `${rule.title}: Required field was verified as missing or empty by reviewer.`;
              recommendation = `Ensure "${rule.fieldToCheck}" is clearly declared on the product packaging.`;
              confidence = 1.0;
            } else if (!field || field.confidence === null || field.confidence === undefined || field.confidence < 0.3) {
              // Absent from extraction or low/missing confidence -> manual_review (never assume legal non-compliance)
              status = "manual_review";
              const confDisplay = field?.confidence !== null && field?.confidence !== undefined
                ? `${Math.round(field.confidence * 100)}%`
                : "none";
              finding = `${rule.title}: Declaration could not be reliably detected from packaging images (confidence: ${confDisplay}). Manual verification required.`;
              recommendation = "Inspect the physical package or upload clearer photos to verify this declaration.";
              confidence = field?.confidence ?? null;
            } else {
              // High confidence OCR (>= 0.3) confirmed empty declaration
              status = "needs_attention";
              finding = `${rule.title}: Required field is missing or empty on the packaging.`;
              evidence = field?.rawValue ? String(field.rawValue) : "";
              recommendation = `Ensure "${rule.fieldToCheck}" is clearly displayed on the product packaging.`;
              confidence = field.confidence;
            }
          }
          break;
        }

        case "format": {
          const field = fields[rule.fieldToCheck];
          if (!field || field.value === null || field.value === undefined || String(field.value).trim() === "") {
            if (field?.isCorrected) {
              status = "needs_attention";
              finding = `${rule.title}: Required field is missing, cannot validate format.`;
            } else {
              status = "manual_review";
              finding = `${rule.title}: Field could not be reliably detected to validate format. Manual verification required.`;
            }
          } else if (!field.isCorrected && typeof field.confidence === "number" && field.confidence < 0.3) {
            status = "manual_review";
            finding = `${rule.title}: Field detected with low OCR confidence (${Math.round(field.confidence * 100)}%). Manual verification required.`;
            evidence = String(field.value);
            confidence = field.confidence;
          } else {
            const pattern = rule.validationConfig?.pattern;
            if (!pattern) {
              status = "manual_review";
              finding = "No validation pattern configured for this rule.";
            } else {
              try {
                const regex = new RegExp(pattern);
                const strValue = String(field.value).trim();
                if (regex.test(strValue)) {
                  status = "passed";
                  finding = `${rule.title}: Field format is valid.`;
                  evidence = strValue;
                  confidence = field.confidence ?? null;
                } else {
                  status = "needs_attention";
                  finding = `${rule.title}: Field value "${strValue}" does not match the required regulatory format.`;
                  evidence = strValue;
                  recommendation = `Expected format: ${pattern}`;
                  confidence = field.confidence ?? null;
                }
              } catch (regexError) {
                status = "manual_review";
                finding = `Invalid regular expression pattern in rule configuration: ${regexError.message}`;
              }
            }
          }
          break;
        }

        case "range": {
          const field = fields[rule.fieldToCheck];
          if (!field || field.value === null || field.value === undefined || String(field.value).trim() === "") {
            if (field?.isCorrected) {
              status = "needs_attention";
              finding = `${rule.title}: Required numeric field is missing.`;
            } else {
              status = "manual_review";
              finding = `${rule.title}: Field could not be reliably detected for range evaluation. Manual verification required.`;
            }
          } else if (!field.isCorrected && typeof field.confidence === "number" && field.confidence < 0.3) {
            status = "manual_review";
            finding = `${rule.title}: Numeric field detected with low OCR confidence (${Math.round(field.confidence * 100)}%). Manual verification required.`;
            evidence = String(field.value);
            confidence = field.confidence;
          } else {
            const numericValue = parseFloat(field.value);
            if (isNaN(numericValue)) {
              status = "needs_attention";
              finding = `${rule.title}: Field value "${field.value}" is not a valid number.`;
              evidence = String(field.value);
              recommendation = "Ensure the declaration contains a numeric measurement.";
            } else {
              const rangeConfig = rule.validationConfig?.value;
              const min = rangeConfig?.min;
              const max = rangeConfig?.max;
              let inRange = true;

              if (min !== undefined && numericValue < min) inRange = false;
              if (max !== undefined && numericValue > max) inRange = false;

              if (inRange) {
                status = "passed";
                finding = `${rule.title}: Value ${numericValue} is within the acceptable range.`;
                evidence = String(numericValue);
                confidence = field.confidence ?? null;
              } else {
                status = "needs_attention";
                finding = `${rule.title}: Value ${numericValue} is outside the acceptable range (${min !== undefined ? min : "—"} to ${max !== undefined ? max : "—"}).`;
                evidence = String(numericValue);
                recommendation = `Value must be between ${min !== undefined ? min : "—"} and ${max !== undefined ? max : "—"}.`;
                confidence = field.confidence ?? null;
              }
            }
          }
          break;
        }

        case "cross_reference": {
          const field = fields[rule.fieldToCheck];
          const referencedFieldName = rule.validationConfig?.referencedField;
          const referencedField = referencedFieldName
            ? fields[referencedFieldName]
            : null;

          if (!field?.value || !referencedField?.value) {
            if (field?.isCorrected && referencedField?.isCorrected) {
              status = "needs_attention";
              finding = `${rule.title}: One or both cross-referenced fields are missing.`;
            } else {
              status = "manual_review";
              finding = `${rule.title}: One or both cross-referenced fields could not be reliably detected. Manual verification required.`;
            }
          } else if (
            (!field.isCorrected && typeof field.confidence === "number" && field.confidence < 0.3) ||
            (!referencedField.isCorrected && typeof referencedField.confidence === "number" && referencedField.confidence < 0.3)
          ) {
            status = "manual_review";
            finding = `${rule.title}: Cross-referenced fields contain low-confidence OCR text. Manual verification required.`;
            evidence = `${rule.fieldToCheck}: ${field.value}, ${referencedFieldName}: ${referencedField.value}`;
          } else {
            const date1 = new Date(field.value);
            const date2 = new Date(referencedField.value);

            if (isNaN(date1.getTime()) || isNaN(date2.getTime())) {
              status = "manual_review";
              finding = `${rule.title}: Could not parse date declarations for comparison.`;
              evidence = `${rule.fieldToCheck}: ${field.value}, ${referencedFieldName}: ${referencedField.value}`;
              recommendation = "Manually verify the date declarations on the physical package.";
            } else if (date1 > date2) {
              status = "passed";
              finding = `${rule.title}: ${rule.fieldToCheck} (${field.value}) is chronologically after ${referencedFieldName} (${referencedField.value}).`;
              evidence = `${rule.fieldToCheck}: ${field.value}, ${referencedFieldName}: ${referencedField.value}`;
              confidence = Math.min(
                field.confidence || 0,
                referencedField.confidence || 0
              );
            } else {
              status = "needs_attention";
              finding = `${rule.title}: ${rule.fieldToCheck} (${field.value}) must be chronologically after ${referencedFieldName} (${referencedField.value}).`;
              evidence = `${rule.fieldToCheck}: ${field.value}, ${referencedFieldName}: ${referencedField.value}`;
              recommendation = "Verify that the expiry or best-before date occurs after the manufacture/packing date.";
              confidence = Math.min(
                field.confidence || 0,
                referencedField.confidence || 0
              );
            }
          }
          break;
        }

        case "custom": {
          status = "manual_review";
          finding =
            "Custom statutory requirement requires manual evaluation by a compliance reviewer.";
          recommendation =
            "Arrange for verification by a qualified Legal Metrology reviewer.";
          break;
        }

        default: {
          status = "skipped";
          finding = `Unknown rule type: ${rule.ruleType}`;
          break;
        }
      }
    }

    evaluationBatch.push({
      assessment: assessmentId,
      extraction: extraction._id,
      rule: rule._id,
      ruleSnapshot: {
        ruleCode: rule.ruleCode,
        title: rule.title,
        legalReference: rule.legalReference,
        severity: rule.severity,
        ruleType: rule.ruleType,
        fieldToCheck: rule.fieldToCheck,
      },
      status,
      finding,
      evidence,
      recommendation,
      confidence,
      checkedAt,
    });
  }

  return persistComplianceEvaluationBatch(assessmentId, evaluationBatch);
};

export const persistComplianceEvaluationBatch = async (assessmentId, evaluationBatch) => {
  // Safe replacement strategy:
  // Try atomic session transaction first. If unsupported (standalone Mongo),
  // insert the new batch first, then remove the older batch so no data loss can occur.
  let savedResults = [];
  let session = null;

  try {
    session = await mongoose.startSession();
    session.startTransaction();

    await ComplianceResult.deleteMany({ assessment: assessmentId }, { session });
    savedResults = await ComplianceResult.insertMany(evaluationBatch, { session });

    await session.commitTransaction();
  } catch {
    if (session && session.inTransaction()) {
      await session.abortTransaction();
    }

    // Fallback replacement strategy: insert new records first, then remove prior records
    savedResults = await ComplianceResult.insertMany(evaluationBatch);
    const newResultIds = savedResults.map((r) => r._id);

    await ComplianceResult.deleteMany({
      assessment: assessmentId,
      _id: { $nin: newResultIds },
    });
  } finally {
    if (session) {
      await session.endSession();
    }
  }

  // Standardized compliance statistics
  const statistics = {
    total: savedResults.length,
    passed: savedResults.filter((r) => r.status === "passed").length,
    needsAttention: savedResults.filter((r) => r.status === "needs_attention").length,
    manualReview: savedResults.filter((r) => r.status === "manual_review").length,
    notApplicable: savedResults.filter((r) => r.status === "not_applicable").length,
    skipped: savedResults.filter((r) => r.status === "skipped").length,
  };

  const applicableRules =
    statistics.passed + statistics.needsAttention + statistics.manualReview;

  let overallStatus;
  if (statistics.needsAttention > 0) {
    overallStatus = "non_compliant";
  } else if (statistics.manualReview > 0 || applicableRules === 0) {
    overallStatus = "requires_review";
  } else {
    overallStatus = "compliant";
  }

  return { results: savedResults, overallStatus, statistics };
};

export default evaluateCompliance;
