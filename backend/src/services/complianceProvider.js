import mongoose from "mongoose";
import ApiError from "../utils/ApiError.js";
import { adaptExtractedFieldsToDictionary } from "../utils/extractionAdapter.js";
import {
  evaluateCompliance,
  persistComplianceEvaluationBatch,
} from "./complianceService.js";

const MOCK_COMPLIANCE_CHECKS = [
  {
    ruleCode: "MOCK-LMR-R6-1-B",
    title: "Common / Generic Product Name (Mock)",
    legalReference: "Mock Legal Metrology Rule 6(1)(b)",
    fieldToCheck: "productName",
    severity: "mandatory",
  },
  {
    ruleCode: "MOCK-LMR-R6-1-C",
    title: "Net Quantity Declaration (Mock)",
    legalReference: "Mock Legal Metrology Rule 6(1)(c)",
    fieldToCheck: "netQuantity",
    severity: "mandatory",
  },
  {
    ruleCode: "MOCK-LMR-R6-1-E",
    title: "Maximum Retail Price / MRP (Mock)",
    legalReference: "Mock Legal Metrology Rule 6(1)(e)",
    fieldToCheck: "mrp",
    severity: "mandatory",
  },
  {
    ruleCode: "MOCK-LMR-R6-1-A",
    title: "Manufacturer / Packer / Importer Details (Mock)",
    legalReference: "Mock Legal Metrology Rule 6(1)(a)",
    fieldToCheck: "manufacturerDetails",
    severity: "mandatory",
  },
  {
    ruleCode: "MOCK-LMR-R6-1-D",
    title: "Manufacture / Packing Date (Mock)",
    legalReference: "Mock Legal Metrology Rule 6(1)(d)",
    fieldToCheck: "manufactureDate",
    severity: "mandatory",
  },
  {
    ruleCode: "MOCK-LMR-R6-1-M",
    title: "Country of Origin (Mock)",
    legalReference: "Mock Legal Metrology Rule 6(1)(m)",
    fieldToCheck: "countryOfOrigin",
    severity: "mandatory",
  },
];

const evaluateWithMockData = async (extraction) => {
  const assessmentId = extraction.assessment?._id || extraction.assessment;
  const fields = adaptExtractedFieldsToDictionary(extraction);
  const checkedAt = new Date();

  const evaluationBatch = MOCK_COMPLIANCE_CHECKS.map((ruleDef) => {
    const field = fields[ruleDef.fieldToCheck];
    const hasValue =
      field &&
      field.value !== null &&
      field.value !== undefined &&
      String(field.value).trim() !== "";

    let status;
    let finding;
    let evidence = "";
    let recommendation = "";
    let confidence = null;

    if (hasValue) {
      status = "passed";
      finding = `[Mock Evaluation] ${ruleDef.title}: Declaration is present on the reviewed extraction.`;
      evidence =
        typeof field.rawValue === "object"
          ? JSON.stringify(field.rawValue)
          : String(field.value);
      confidence = field.confidence ?? null;
    } else if (field?.isCorrected) {
      status = "needs_attention";
      finding = `[Mock Evaluation] ${ruleDef.title}: Marked missing/empty during human review.`;
      recommendation = `Declare '${ruleDef.fieldToCheck}' clearly on the product label.`;
      confidence = 1.0;
    } else {
      status = "manual_review";
      finding = `[Mock Evaluation] ${ruleDef.title}: Declaration not detected; manual verification recommended.`;
      recommendation = `Inspect the physical label or add '${ruleDef.fieldToCheck}' during review.`;
    }

    return {
      assessment: assessmentId,
      extraction: extraction._id,
      rule: new mongoose.Types.ObjectId(),
      ruleSnapshot: {
        ruleCode: ruleDef.ruleCode,
        title: ruleDef.title,
        legalReference: ruleDef.legalReference,
        severity: ruleDef.severity,
        ruleType: "presence",
        fieldToCheck: ruleDef.fieldToCheck,
      },
      status,
      finding,
      evidence,
      recommendation,
      confidence,
      checkedAt,
    };
  });

  return persistComplianceEvaluationBatch(assessmentId, evaluationBatch);
};

/**
 * Documented Compliance Evaluation Adapter Interface.
 *
 * Supports:
 * - "node": active Node.js rules engine against MongoDB LegalRule records (default)
 * - "mock": simulated development evaluation without seeded LegalRule records
 * - external / "live": reserved for the future Model 2 compliance microservice (501 until contracted)
 */
export const getComplianceProviderMode = () =>
  (process.env.COMPLIANCE_SERVICE_MODE || "node").trim().toLowerCase();

export const evaluateAssessmentCompliance = async (extraction, product = null) => {
  const mode = getComplianceProviderMode();

  if (mode === "node") {
    return evaluateCompliance(extraction, product);
  }

  if (mode === "mock") {
    return evaluateWithMockData(extraction);
  }

  throw new ApiError(
    501,
    "External compliance service mode is not configured because the second compliance service API contract has not been finalized."
  );
};

export default {
  getComplianceProviderMode,
  evaluateAssessmentCompliance,
};
