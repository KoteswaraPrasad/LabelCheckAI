import mongoose from "mongoose";

const legalRuleSchema = new mongoose.Schema(
  {
    ruleCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
    },
    legalReference: {
      type: String,
      required: true,
    },
    applicableCategories: [
      {
        type: String,
        enum: [
          "packaged_food",
          "cosmetics_personal_care",
          "household_cleaning",
          "consumer_electronics",
          "other",
          "all",
        ],
      },
    ],
    fieldToCheck: {
      type: String,
      required: true,
    },
    ruleType: {
      type: String,
      enum: ["presence", "format", "range", "cross_reference", "custom"],
      required: true,
    },
    validationConfig: {
      operator: String,
      value: mongoose.Schema.Types.Mixed,
      pattern: String,
      referencedField: String,
      customLogicKey: String,
    },
    severity: {
      type: String,
      enum: ["mandatory", "recommended", "informational"],
      default: "mandatory",
    },
    isActive: {
      type: Boolean,
      default: false,
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    requiresPhysicalVerification: {
      type: Boolean,
      default: false,
    },
    explanationTemplate: {
      type: String,
    },
    version: {
      type: Number,
      default: 1,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

legalRuleSchema.index({ ruleCode: 1 });
legalRuleSchema.index({ applicableCategories: 1, isActive: 1 });

export default mongoose.model("LegalRule", legalRuleSchema);
