import mongoose from "mongoose";

const reviewSchema = new mongoose.Schema(
  {
    extraction: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Extraction",
      required: true,
    },
    assessment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Assessment",
      required: true,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    fieldCorrections: [
      {
        fieldName: { type: String, required: true },
        originalValue: { type: mongoose.Schema.Types.Mixed },
        correctedValue: { type: mongoose.Schema.Types.Mixed },
        reason: { type: String },
      },
    ],
    reviewNotes: {
      type: String,
      maxlength: 2000,
    },
    reviewStatus: {
      type: String,
      enum: ["pending", "in_progress", "completed"],
      default: "pending",
    },
    completedAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

reviewSchema.index({ extraction: 1 });
reviewSchema.index({ assessment: 1 });
reviewSchema.index({ reviewedBy: 1 });

export default mongoose.model("Review", reviewSchema);
