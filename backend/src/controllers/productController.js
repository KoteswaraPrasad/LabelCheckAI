
import mongoose from "mongoose";
import Product from "../models/Product.js";
import Assessment from "../models/Assessment.js";
import { escapeRegex } from "../utils/regex.js";

export const createProduct = async (req, res) => {
    try {
        const { productName, brand, category, description, barcode } = req.body;

        if (!productName?.trim() || !category) {
            return res.status(400).json({
                success: false,
                message: "Product name and category are required."
            });
        }

        const product = await Product.create({
            productName,
            brand,
            category,
            description,
            barcode,
            createdBy: req.user._id
        });

        res.status(201).json({
            success: true,
            message: "Product created successfully.",
            product
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: error.message
        });
    }
};

export const getAllProducts = async (req, res) => {
    try {
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));

        const filter = {};

        if (req.user.role !== "admin") {
            filter.createdBy = req.user._id;
        }

        if (req.query.category) {
            filter.category = req.query.category;
        }

        const searchTerm = req.query.search?.trim();
        if (searchTerm) {
            filter.productName = {
                $regex: escapeRegex(searchTerm),
                $options: "i"
            };
        }

        const [products, total] = await Promise.all([
            Product.find(filter)
                .populate("createdBy", "name email")
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit),
            Product.countDocuments(filter)
        ]);

        res.status(200).json({
            success: true,
            products,
            pagination: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to retrieve products."
        });
    }
};

export const getProductById = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid product ID."
            });
        }

        const product = await Product.findById(req.params.id)
            .populate("createdBy", "name email");

        if (!product) {
            return res.status(404).json({
                success: false,
                message: "Product not found."
            });
        }

        const ownerId = product.createdBy._id.toString();

        if (
            req.user.role !== "admin" &&
            ownerId !== req.user._id.toString()
        ) {
            return res.status(403).json({
                success: false,
                message: "You cannot access this product."
            });
        }

        res.status(200).json({
            success: true,
            product
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to retrieve product."
        });
    }
};

export const updateProduct = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid product ID."
            });
        }

        const product = await Product.findById(req.params.id);

        if (!product) {
            return res.status(404).json({
                success: false,
                message: "Product not found."
            });
        }

        if (
            req.user.role !== "admin" &&
            product.createdBy.toString() !== req.user._id.toString()
        ) {
            return res.status(403).json({
                success: false,
                message: "You cannot update this product."
            });
        }

        const allowedFields = [
            "productName",
            "brand",
            "category",
            "description",
            "barcode",
            "status"
        ];

        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                product[field] = req.body[field];
            }
        }

        await product.save();

        res.status(200).json({
            success: true,
            message: "Product updated successfully.",
            product
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: error.message
        });
    }
};

export const deleteProduct = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid product ID."
            });
        }

        const product = await Product.findById(req.params.id);

        if (!product) {
            return res.status(404).json({
                success: false,
                message: "Product not found."
            });
        }

        if (
            req.user.role !== "admin" &&
            product.createdBy.toString() !== req.user._id.toString()
        ) {
            return res.status(403).json({
                success: false,
                message: "You cannot delete this product."
            });
        }

        const hasAssessments = await Assessment.exists({ product: product._id });
        if (hasAssessments) {
            return res.status(409).json({
                success: false,
                message: "Cannot delete a product that has existing assessments."
            });
        }

        await product.deleteOne();

        res.status(200).json({
            success: true,
            message: "Product deleted successfully."
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to delete product."
        });
    }
};
