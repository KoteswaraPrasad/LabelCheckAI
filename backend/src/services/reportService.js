import Assessment from "../models/Assessment.js";
import Extraction from "../models/Extraction.js";
import ComplianceResult from "../models/ComplianceResult.js";
import Report from "../models/Report.js";
import Product from "../models/Product.js";

/**
 * Generate a compliance report for an assessment.
 *
 * @param {string} assessmentId - Assessment ID
 * @param {string} reportType - "compliance_summary" | "detailed_analysis" | "export"
 * @param {string} userId - ID of the user generating the report
 * @returns {Object} Report document
 */
export const generateReport = async (assessmentId, reportType, userId) => {
  // Load assessment with populated product
  const assessment = await Assessment.findById(assessmentId).populate(
    "product"
  );

  if (!assessment) {
    throw new Error("Assessment not found");
  }

  const product = assessment.product;

  // Load latest extraction for this assessment
  const extraction = await Extraction.findOne({
    assessment: assessmentId,
  })
    .sort({ createdAt: -1 })
    .lean();

  // Load all compliance results for this assessment (populate rule)
  const complianceResults = await ComplianceResult.find({
    assessment: assessmentId,
  })
    .populate("rule")
    .lean();

  // Build product info
  const productInfo = {
    name: product.productName,
    category: product.category,
    brand: product.brand || null,
    id: product._id,
  };

  // Build extraction summary
  const extractionSummary = extraction
    ? {
        status: extraction.status,
        performedBy: extraction.performedBy,
        extractedAt: extraction.extractedAt,
        processingTimeMs: extraction.processingTimeMs,
        fieldCount: extraction.extractedFields
          ? Object.keys(extraction.extractedFields).length
          : 0,
      }
    : null;

  // Build compliance results array
  const mappedResults = complianceResults.map((cr) => ({
    ruleCode: cr.rule?.ruleCode || "N/A",
    title: cr.rule?.title || "Unknown Rule",
    status: cr.status,
    finding: cr.finding,
    evidence: cr.evidence || "",
    recommendation: cr.recommendation || "",
  }));

  // Calculate statistics
  const statistics = {
    totalRules: complianceResults.length,
    passed: complianceResults.filter((r) => r.status === "passed").length,
    needsAttention: complianceResults.filter(
      (r) => r.status === "needs_attention"
    ).length,
    manualReview: complianceResults.filter((r) => r.status === "manual_review")
      .length,
    notApplicable: complianceResults.filter(
      (r) => r.status === "not_applicable"
    ).length,
  };

  // Determine overall status
  let overallStatus;
  if (statistics.needsAttention > 0) {
    overallStatus = "non_compliant";
  } else if (statistics.manualReview > 0) {
    overallStatus = "requires_review";
  } else {
    overallStatus = "compliant";
  }

  // Create and return Report document
  const report = await Report.create({
    assessment: assessmentId,
    product: product._id,
    generatedBy: userId,
    reportType: reportType || "compliance_summary",
    data: {
      productInfo,
      extractionSummary,
      complianceResults: mappedResults,
      overallStatus,
      statistics,
    },
    format: "json",
    generatedAt: new Date(),
  });

  return report;
};
