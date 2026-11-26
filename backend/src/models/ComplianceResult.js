import mongoose from "mongoose";

const complianceResultSchema = new mongoose.Schema(
  {
    assessment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Assessment",
      required: true,
    },
    extraction: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ExtractionResult",
      required: true,
    },
    rule: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "LegalRule",
      required: true,
    },
    ruleSnapshot: {
      ruleCode: { type: String },
      title: { type: String },
      legalReference: { type: String },
      severity: { type: String },
      ruleType: { type: String },
      fieldToCheck: { type: String },
    },
    status: {
      type: String,
      enum: [
        "passed",
        "needs_attention",
        "manual_review",
        "not_applicable",
        "skipped",
      ],
      required: true,
    },
    finding: {
      type: String,
      required: true,
    },
    evidence: {
      type: String,
    },
    recommendation: {
      type: String,
    },
    confidence: {
      type: Number,
      min: 0,
      max: 1,
    },
    checkedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

complianceResultSchema.index({ assessment: 1 });
complianceResultSchema.index({ extraction: 1 });
complianceResultSchema.index({ rule: 1 });

export default mongoose.model("ComplianceResult", complianceResultSchema);
