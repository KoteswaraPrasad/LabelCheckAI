import mongoose from "mongoose";

const fieldCandidateSchema = new mongoose.Schema(
    {
        value: {
            type: mongoose.Schema.Types.Mixed,
            default: null
        },
        normalizedValue: {
            type: mongoose.Schema.Types.Mixed,
            default: null
        },
        originalText: {
            type: String,
            default: null
        },
        confidence: {
            type: Number,
            min: 0,
            max: 1,
            default: null
        },
        sourceOcrConfidence: {
            type: Number,
            default: null
        },
        sourceImage: {
            type: String,
            default: null
        },
        sourceImageId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "PackageImage",
            default: null
        },
        sourceEngine: {
            type: String,
            default: null
        },
        needsReview: {
            type: Boolean,
            default: false
        }
    },
    { _id: false }
);

const extractedFieldSchema = new mongoose.Schema(
    {
        fieldName: {
            type: String,
            required: true,
            trim: true
        },
        originalFieldName: {
            type: String,
            trim: true,
            default: null
        },
        value: {
            type: mongoose.Schema.Types.Mixed,
            default: null
        },
        normalizedValue: {
            type: mongoose.Schema.Types.Mixed,
            default: null
        },
        originalText: {
            type: String,
            default: null
        },
        confidence: {
            type: Number,
            min: 0,
            max: 1,
            default: null
        },
        sourceOcrConfidence: {
            type: Number,
            default: null
        },
        sourceImage: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "PackageImage",
            default: null
        },
        sourceImageName: {
            type: String,
            default: null
        },
        sourceEngine: {
            type: String,
            default: null
        },
        validationStatus: {
            type: String,
            default: null
        },
        validationMessage: {
            type: String,
            default: null
        },
        needsReview: {
            type: Boolean,
            default: false
        },
        isConflicting: {
            type: Boolean,
            default: false
        },
        candidates: {
            type: [fieldCandidateSchema],
            default: []
        },
        originalValue: {
            type: mongoose.Schema.Types.Mixed,
            default: null
        },
        originalConfidence: {
            type: Number,
            min: 0,
            max: 1,
            default: null
        },
        originalSourceOcrConfidence: {
            type: Number,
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
