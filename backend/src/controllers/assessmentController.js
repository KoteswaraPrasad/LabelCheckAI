
import mongoose from "mongoose";
import Assessment from "../models/Assessment.js";
import Product from "../models/Product.js";
import PackageImage from "../models/PackageImage.js";

export const createAssessment = async (req, res) => {
    try {
        const { productId, notes } = req.body;

        if (!mongoose.isValidObjectId(productId)) {
            return res.status(400).json({
                success: false,
                message: "A valid product ID is required."
            });
        }

        const product = await Product.findById(productId);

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
                message: "You cannot create an assessment for this product."
            });
        }

        const assessment = await Assessment.create({
            product: product._id,
            createdBy: req.user._id,
            notes
        });

        res.status(201).json({
            success: true,
            message: "Assessment created successfully.",
            assessment
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to create assessment."
        });
    }
};

export const getAllAssessments = async (req, res) => {
    try {
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));

        const filter = {};

        if (req.user.role !== "admin") {
            filter.createdBy = req.user._id;
        }

        if (req.query.status) {
            filter.assessmentStatus = req.query.status;
        }

        const [assessments, total] = await Promise.all([
            Assessment.find(filter)
                .populate("product", "productName brand category")
                .populate("createdBy", "name email")
                .populate("images")
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit),
            Assessment.countDocuments(filter)
        ]);

        res.status(200).json({
            success: true,
            assessments,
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
            message: "Unable to retrieve assessments."
        });
    }
};

export const getAssessmentById = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid assessment ID."
            });
        }

        const assessment = await Assessment.findById(req.params.id)
            .populate("product")
            .populate("createdBy", "name email")
            .populate("images");

        if (!assessment) {
            return res.status(404).json({
                success: false,
                message: "Assessment not found."
            });
        }

        if (
            req.user.role !== "admin" &&
            assessment.createdBy._id.toString() !== req.user._id.toString()
        ) {
            return res.status(403).json({
                success: false,
                message: "You cannot access this assessment."
            });
        }

        res.status(200).json({
            success: true,
            assessment
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to retrieve assessment."
        });
    }
};

export const updateAssessment = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid assessment ID."
            });
        }

        const assessment = await Assessment.findById(req.params.id);

        if (!assessment) {
            return res.status(404).json({
                success: false,
                message: "Assessment not found."
            });
        }

        if (
            req.user.role !== "admin" &&
            assessment.createdBy.toString() !== req.user._id.toString()
        ) {
            return res.status(403).json({
                success: false,
                message: "You cannot update this assessment."
            });
        }

        if (assessment.assessmentStatus !== "draft") {
            return res.status(400).json({
                success: false,
                message: "Only draft assessments can be edited."
            });
        }

        if (req.body.notes !== undefined) {
            assessment.notes = req.body.notes;
        }

        await assessment.save();

        res.status(200).json({
            success: true,
            message: "Assessment updated successfully.",
            assessment
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: "Unable to update assessment."
        });
    }
};

export const deleteAssessment = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid assessment ID."
            });
        }

        const assessment = await Assessment.findById(req.params.id);

        if (!assessment) {
            return res.status(404).json({
                success: false,
                message: "Assessment not found."
            });
        }

        if (
            req.user.role !== "admin" &&
            assessment.createdBy.toString() !== req.user._id.toString()
        ) {
            return res.status(403).json({
                success: false,
                message: "You cannot delete this assessment."
            });
        }

        if (assessment.images.length > 0) {
            return res.status(409).json({
                success: false,
                message: "Remove the assessment images before deleting this assessment."
            });
        }

        await assessment.deleteOne();

        res.status(200).json({
            success: true,
            message: "Assessment deleted successfully."
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to delete assessment."
        });
    }
};
