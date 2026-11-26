import mongoose from "mongoose";

const extractedFieldSchema = new mongoose.Schema(
    {
        fieldName: {
            type: String,
            required: true,
            trim: true
        },
        value: {
            type: mongoose.Schema.Types.Mixed,
            default: null
        },
        confidence: {
            type: Number,
            min: 0,
            max: 1,
            default: null
        },
        sourceImage: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "PackageImage",
            default: null
        },
        originalValue: {
            type: mongoose.Schema.Types.Mixed,
            default: null
        },
        isCorrected: {
            type: Boolean,
            default: false
        },
        correctedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },
        correctedAt: {
            type: Date,
            default: null
        },
        editReason: {
            type: String,
            trim: true,
            default: null
        }
    },
    { _id: false }
);

const extractionResultSchema = new mongoose.Schema(
    {
        assessment: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Assessment",
            required: true,
            unique: true
        },
        mlRequestId: {
            type: String,
            default: null
        },
        extractedFields: {
            type: [extractedFieldSchema],
            default: []
        },
        warnings: {
            type: [String],
            default: []
        },
        modelVersion: {
            type: String,
            default: null
        },
        rawResponse: {
            type: mongoose.Schema.Types.Mixed,
            default: null
        },
        processingStatus: {
            type: String,
            enum: ["pending", "processing", "completed", "failed"],
            default: "pending"
        },
        errorMessage: {
            type: String,
            default: null
        },
        extractedAt: {
            type: Date,
            default: null
        },
        reviewedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },
        reviewedAt: {
            type: Date,
            default: null
        },
        reviewNotes: {
            type: String,
            trim: true,
            default: null
        }
    },
    {
        timestamps: true
    }
);

const ExtractionResult = mongoose.model(
    "ExtractionResult",
    extractionResultSchema
);

export default ExtractionResult;
