import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
    {
        recipient: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },
        actor: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },
        type: {
            type: String,
            enum: [
                "EXTRACTION_COMPLETED",
                "EXTRACTION_FAILED",
                "EXTRACTION_APPROVED",
                "COMPLIANCE_COMPLETED",
                "REPORT_GENERATED",
                "ACCOUNT_UPDATED",
                "SYSTEM_INFO",
            ],
            required: true,
        },
        severity: {
            type: String,
            enum: ["info", "success", "warning", "error"],
            default: "info",
        },
        title: {
            type: String,
            required: true,
            trim: true,
            maxlength: 140,
        },
        message: {
            type: String,
            required: true,
            trim: true,
            maxlength: 500,
        },
        resourceType: {
            type: String,
            enum: ["Assessment", "Report", "User", null],
            default: null,
        },
        resourceId: {
            type: mongoose.Schema.Types.ObjectId,
            default: null,
        },
        link: {
            type: String,
            trim: true,
            default: null,
        },
        isRead: {
            type: Boolean,
            default: false,
            index: true,
        },
        readAt: {
            type: Date,
            default: null,
        },
        dedupeKey: {
            type: String,
            trim: true,
            default: null,
        },
        metadata: {
            type: mongoose.Schema.Types.Mixed,
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

notificationSchema.index({ recipient: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, type: 1, dedupeKey: 1 });

const Notification = mongoose.model("Notification", notificationSchema);

export default Notification;
