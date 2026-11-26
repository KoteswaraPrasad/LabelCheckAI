
import mongoose from "mongoose";

const packageImageSchema = new mongoose.Schema(
    {
        assessment: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Assessment",
            required: true
        },
        product: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Product",
            required: true
        },
        uploadedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        imageUrl: {
            type: String,
            required: true
        },
        publicId: {
            type: String,
            required: true
        },
        originalName: {
            type: String,
            required: true
        },
        format: String,
        size: Number
    },
    {
        timestamps: true
    }
);

packageImageSchema.index({ assessment: 1 });

const PackageImage = mongoose.model("PackageImage", packageImageSchema);

export default PackageImage;
