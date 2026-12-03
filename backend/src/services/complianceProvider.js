import ApiError from "../utils/ApiError.js";
import { evaluateCompliance } from "./complianceService.js";

/**
 * Documented Compliance Evaluation Adapter Interface.
 *
 * Isolates compliance evaluation behind a single boundary so the active
 * Node.js rules engine remains fully operational while preparing for a future
 * external compliance microservice once its API contract is finalized.
 *
 * Note: No external endpoint or payload schema is assumed here.
 */
export const getComplianceProviderMode = () =>
  (process.env.COMPLIANCE_SERVICE_MODE || "node").trim().toLowerCase();

export const evaluateAssessmentCompliance = async (extraction, product = null) => {
  const mode = getComplianceProviderMode();

  if (mode === "node") {
    return evaluateCompliance(extraction, product);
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
