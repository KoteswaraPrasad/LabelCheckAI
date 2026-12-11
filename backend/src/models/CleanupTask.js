import mongoose from "mongoose";

const cleanupTaskSchema = new mongoose.Schema(
    {
        resourceType: {
            type: String,
            enum: ["cloudinary_image"],
            default: "cloudinary_image",
            required: true,
        },
        publicId: {
            type: String,
            required: true,
            trim: true,
        },
        assessmentId: {
            type: mongoose.Schema.Types.ObjectId,
            default: null,
            index: true,
        },
        status: {
            type: String,
            enum: ["pending", "completed"],
            default: "pending",
            index: true,
        },
        attempts: {
            type: Number,
            default: 0,
            min: 0,
        },
        lastAttemptAt: {
            type: Date,
            default: null,
        },
        completedAt: {
            type: Date,
            default: null,
        },
        nextRetryAt: {
            type: Date,
            default: Date.now,
            index: true,
        },
        lastError: {
            type: String,
            trim: true,
            maxlength: 500,
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

cleanupTaskSchema.index({ status: 1, nextRetryAt: 1 });
cleanupTaskSchema.index({ publicId: 1, status: 1 });

const CleanupTask = mongoose.model("CleanupTask", cleanupTaskSchema);

export default CleanupTask;
