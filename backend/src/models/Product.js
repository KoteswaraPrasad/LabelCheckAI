
import mongoose from "mongoose";

const productSchema = new mongoose.Schema(
    {
        productName: {
            type: String,
            required: [true, "Product name is required"],
            trim: true,
            maxlength: 150
        },
        brand: {
            type: String,
            trim: true,
            maxlength: 100
        },
        category: {
            type: String,
            required: [true, "Product category is required"],
            enum: [
                "packaged_food",
                "cosmetics_personal_care",
                "household_cleaning",
                "consumer_electronics",
                "other"
            ]
        },
        description: {
            type: String,
            trim: true,
            maxlength: 1000
        },
        barcode: {
            type: String,
            trim: true,
            sparse: true
        },
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        status: {
            type: String,
            enum: ["active", "archived"],
            default: "active"
        }
    },
    {
        timestamps: true
    }
);

productSchema.index({ createdBy: 1, createdAt: -1 });
productSchema.index({ productName: "text", brand: "text" });

const Product = mongoose.model("Product", productSchema);

export default Product;
