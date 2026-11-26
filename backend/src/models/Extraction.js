import mongoose from "mongoose";

const extractionSchema = new mongoose.Schema(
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
    performedBy: {
      type: String,
      enum: ["ml_service", "manual"],
      default: "ml_service",
    },
    mlRequestId: {
      type: String,
    },
    status: {
      type: String,
      enum: ["pending", "processing", "completed", "failed", "reviewed"],
      default: "pending",
    },
    rawResponse: {
      type: mongoose.Schema.Types.Mixed,
    },
    extractedFields: {
      productName: { value: String, confidence: Number },
      brand: { value: String, confidence: Number },
      netQuantity: { value: String, unit: String, confidence: Number },
      mrp: {
        value: String,
        currency: { type: String, default: "INR" },
        confidence: Number,
      },
      mfgDate: { value: String, confidence: Number },
      expDate: { value: String, confidence: Number },
      ingredients: [{ value: String, confidence: Number }],
      manufacturerName: { value: String, confidence: Number },
      manufacturerAddress: { value: String, confidence: Number },
      countryOfOrigin: { value: String, confidence: Number },
      fssaiLicense: { value: String, confidence: Number },
      nutritionalInfo: {
        type: mongoose.Schema.Types.Mixed,
        confidence: Number,
      },
      allergenInfo: { value: String, confidence: Number },
      vegetarianMark: { value: String, confidence: Number },
      batchNumber: { value: String, confidence: Number },
      storageInstructions: { value: String, confidence: Number },
      customerCareInfo: { value: String, confidence: Number },
      declarations: { value: String, confidence: Number },
    },
    extractedAt: {
      type: Date,
    },
    processingTimeMs: {
      type: Number,
    },
    errorMessage: {
      type: String,
    },
  },
  { timestamps: true }
);

extractionSchema.index({ assessment: 1 });
extractionSchema.index({ product: 1 });

export default mongoose.model("Extraction", extractionSchema);
