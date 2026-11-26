import LegalRule from "../models/LegalRule.js";
import ComplianceResult from "../models/ComplianceResult.js";
import Assessment from "../models/Assessment.js";
import { adaptExtractedFieldsToDictionary } from "../utils/extractionAdapter.js";

/**
 * Evaluate compliance of an extraction against active legal rules
 * matching the product's category or marked for "all" categories.
 *
 * @param {Object} extraction - ExtractionResult document with extractedFields
 * @param {Object} [product] - Product document with category (resolved automatically if omitted)
 * @returns {Promise<{ results: ComplianceResult[], overallStatus: string, statistics: Object }>}
 */
export const evaluateCompliance = async (extraction, product = null) => {
  if (!extraction) {
    throw new Error("Extraction record is required for compliance evaluation.");
  }

  // Resolve product and category if not directly supplied
  let category = product?.category;
  let assessmentDoc = null;

  if (!category && extraction.assessment) {
    assessmentDoc = await Assessment.findById(
      extraction.assessment._id || extraction.assessment
    ).populate("product");

    if (assessmentDoc?.product) {
      category = assessmentDoc.product.category;
    }
  }

  // Query active rules applicable to this category OR "all" categories
  const categoryFilter = category
    ? { $in: [category, "all"] }
    : "all";

  const rules = await LegalRule.find({
    isActive: true,
    applicableCategories: categoryFilter,
  }).sort({ severity: 1, ruleCode: 1 });

  const results = [];

  // Adapt extractedFields array into a standardized lookup dictionary
  const fields = adaptExtractedFieldsToDictionary(extraction);
  const avgConfidence = _getAverageConfidence(fields);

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
              status = "passed";
              finding = `${rule.title}: Field is present with ${list.length} entries.`;
              evidence = list.map((item) => (item?.value || item)).join(", ");
              confidence = field.confidence || null;
            } else if (avgConfidence < 0.3 || !field) {
              // Low confidence or missing detection -> manual_review
              status = "manual_review";
              finding =
                "Field could not be reliably detected from the provided images. Manual verification recommended.";
              recommendation =
                "Re-upload clearer images or manually inspect the physical label.";
            } else {
              status = "needs_attention";
              finding = `${rule.title}: Required field is missing or empty.`;
              recommendation = `Ensure "${rule.fieldToCheck}" is clearly declared on the principal display panel.`;
            }
            break;
          }

          // Handle regular fields
          if (field && field.value !== null && field.value !== undefined && String(field.value).trim() !== "") {
            status = "passed";
            finding = `${rule.title}: Field is present.`;
            evidence = typeof field.rawValue === "object" ? JSON.stringify(field.rawValue) : String(field.value);
            confidence = field.confidence || null;
          } else {
            // Never treat failed/missing OCR detection as definitive proof of legal non-compliance
            if (avgConfidence < 0.3 || !field) {
              status = "manual_review";
              finding =
                "Field could not be reliably detected from the provided images. Manual verification recommended.";
              recommendation =
                "Re-upload clearer packaging images or manually verify this declaration.";
            } else {
              status = "needs_attention";
              finding = `${rule.title}: Required field is missing or empty.`;
              recommendation = `Ensure "${rule.fieldToCheck}" is clearly displayed on the product packaging.`;
            }
          }
          break;
        }

        case "format": {
          const field = fields[rule.fieldToCheck];
          if (!field || field.value === null || field.value === undefined || String(field.value).trim() === "") {
            status = "manual_review";
            finding =
              "Field could not be reliably detected from the provided images. Manual verification recommended.";
            recommendation =
              "Re-upload clearer packaging images or manually verify this field.";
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
                  confidence = field.confidence || null;
                } else {
                  status = "needs_attention";
                  finding = `${rule.title}: Field value "${strValue}" does not match the required regulatory format.`;
                  evidence = strValue;
                  recommendation = `Expected format: ${pattern}`;
                  confidence = field.confidence || null;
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
            status = "manual_review";
            finding =
              "Field could not be reliably detected from the provided images. Manual verification recommended.";
            recommendation =
              "Re-upload clearer images or manually verify this field.";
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
                confidence = field.confidence || null;
              } else {
                status = "needs_attention";
                finding = `${rule.title}: Value ${numericValue} is outside the acceptable range (${min !== undefined ? min : "—"} to ${max !== undefined ? max : "—"}).`;
                evidence = String(numericValue);
                recommendation = `Value must be between ${min !== undefined ? min : "—"} and ${max !== undefined ? max : "—"}.`;
                confidence = field.confidence || null;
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
            status = "manual_review";
            finding =
              "One or both cross-referenced fields could not be reliably detected from the provided images. Manual verification recommended.";
            recommendation =
              "Re-upload clearer images or manually verify the declarations on the label.";
          } else {
            // Compare dates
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
              recommendation = `Verify that the expiry or best-before date occurs after the manufacture/packing date.`;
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

    // Persist ComplianceResult with immutable rule snapshot for historical audit integrity
    const complianceResult = await ComplianceResult.create({
      assessment: extraction.assessment._id || extraction.assessment,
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
      checkedAt: new Date(),
    });

    results.push(complianceResult);
  }

  // Calculate compliance statistics
  const statistics = {
    totalRules: results.length,
    passed: results.filter((r) => r.status === "passed").length,
    needsAttention: results.filter((r) => r.status === "needs_attention").length,
    manualReview: results.filter((r) => r.status === "manual_review").length,
    notApplicable: results.filter((r) => r.status === "not_applicable").length,
    skipped: results.filter((r) => r.status === "skipped").length,
  };

  let overallStatus;
  if (statistics.needsAttention > 0) {
    overallStatus = "non_compliant";
  } else if (statistics.manualReview > 0) {
    overallStatus = "requires_review";
  } else {
    overallStatus = "compliant";
  }

  // If assessment document is present, update its lifecycle status to validation_completed
  if (assessmentDoc && assessmentDoc.assessmentStatus === "ready_for_validation") {
    assessmentDoc.assessmentStatus = "validation_completed";
    assessmentDoc.completedAt = new Date();
    await assessmentDoc.save();
  }

  return { results, overallStatus, statistics };
};

/**
 * Calculate average confidence across all extracted fields in dictionary form.
 */
function _getAverageConfidence(fields) {
  const confidences = [];

  for (const key of Object.keys(fields)) {
    const field = fields[key];
    if (field && typeof field.confidence === "number") {
      confidences.push(field.confidence);
    }
  }

  if (confidences.length === 0) return 0;
  return confidences.reduce((sum, c) => sum + c, 0) / confidences.length;
}

export default evaluateCompliance;
