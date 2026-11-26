
import mongoose from "mongoose";

const assessmentSchema = new mongoose.Schema(
    {
        product: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Product",
            required: true
        },
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        images: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "PackageImage"
            }
        ],
        assessmentStatus: {
            type: String,
            enum: [
                "draft",
                "uploaded",
                "queued",
                "processing",
                "extraction_review",
                "ready_for_validation",
                "validation_completed",
                "manual_review",
                "failed"
            ],
            default: "draft"
        },
        notes: {
            type: String,
            trim: true,
            maxlength: 1000
        },
        completedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

assessmentSchema.index({ createdBy: 1, createdAt: -1 });
assessmentSchema.index({ product: 1 });

const Assessment = mongoose.model("Assessment", assessmentSchema);

export default Assessment;
