import mongoose from "mongoose";

const reportSchema = new mongoose.Schema(
  {
    assessment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Assessment",
      required: true,
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    generatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    reportType: {
      type: String,
      enum: ["compliance_summary", "detailed_analysis", "export"],
      default: "compliance_summary",
    },
    data: {
      productInfo: mongoose.Schema.Types.Mixed,
      extractionSummary: mongoose.Schema.Types.Mixed,
      complianceResults: [
        {
          ruleCode: String,
          title: String,
          status: String,
          finding: String,
          evidence: String,
          recommendation: String,
        },
      ],
      overallStatus: {
        type: String,
        enum: ["compliant", "non_compliant", "requires_review"],
      },
      statistics: {
        totalRules: Number,
        passed: Number,
        needsAttention: Number,
        manualReview: Number,
        notApplicable: Number,
      },
    },
    format: {
      type: String,
      enum: ["json"],
      default: "json",
    },
    snapshot: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    generatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

reportSchema.index({ assessment: 1 });
reportSchema.index({ generatedBy: 1 });

export default mongoose.model("Report", reportSchema);
