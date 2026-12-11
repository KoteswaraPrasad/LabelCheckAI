
import mongoose from "mongoose";
import Assessment from "../models/Assessment.js";
import PackageImage from "../models/PackageImage.js";
import {
    uploadImageToCloudinary,
    deleteImageFromCloudinary
} from "../services/imageService.js";

const getAccessibleAssessment = async (assessmentId, user) => {
    const assessment = await Assessment.findById(assessmentId);

    if (!assessment) return { error: "not_found" };

    if (
        user.role !== "admin" &&
        assessment.createdBy.toString() !== user._id.toString()
    ) {
        return { error: "forbidden" };
    }

    return { assessment };
};

export const validateImageUploadPreconditions = async (req, res, next) => {
    try {
        const { assessmentId } = req.params;

        if (!mongoose.isValidObjectId(assessmentId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid assessment ID."
            });
        }

        const result = await getAccessibleAssessment(assessmentId, req.user);

        if (result.error === "not_found") {
            return res.status(404).json({
                success: false,
                message: "Assessment not found."
            });
        }

        if (result.error === "forbidden") {
            return res.status(403).json({
                success: false,
                message: "You cannot upload images to this assessment."
            });
        }

        const { assessment } = result;

        if (!["draft", "uploaded", "failed"].includes(assessment.assessmentStatus)) {
            return res.status(400).json({
                success: false,
                message: "Images cannot be changed at this assessment stage."
            });
        }

        if (assessment.images.length >= 5) {
            return res.status(400).json({
                success: false,
                message: "An assessment can contain a maximum of 5 images."
            });
        }

        req.assessment = assessment;
        return next();
    } catch {
        return res.status(500).json({
            success: false,
            message: "Unable to validate assessment for image upload."
        });
    }
};

export const uploadAssessmentImages = async (req, res) => {
    const uploadedAssets = [];

    try {
        let assessment = req.assessment;

        if (!assessment) {
            if (!mongoose.isValidObjectId(req.params.assessmentId)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid assessment ID."
                });
            }

            const result = await getAccessibleAssessment(
                req.params.assessmentId,
                req.user
            );

            if (result.error === "not_found") {
                return res.status(404).json({
                    success: false,
                    message: "Assessment not found."
                });
            }

            if (result.error === "forbidden") {
                return res.status(403).json({
                    success: false,
                    message: "You cannot upload images to this assessment."
                });
            }

            assessment = result.assessment;
        }

        if (!["draft", "uploaded", "failed"].includes(assessment.assessmentStatus)) {
            return res.status(400).json({
                success: false,
                message: "Images cannot be changed at this assessment stage."
            });
        }

        if (!req.files || req.files.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Please select at least one image."
            });
        }

        if (assessment.images.length + req.files.length > 5) {
            return res.status(400).json({
                success: false,
                message: "An assessment can contain a maximum of 5 images."
            });
        }

        for (const file of req.files) {
            const asset = await uploadImageToCloudinary(
                file,
                assessment._id.toString()
            );

            uploadedAssets.push({ asset, file });
        }

        const imageDocuments = await PackageImage.insertMany(
            uploadedAssets.map(({ asset, file }) => ({
                assessment: assessment._id,
                product: assessment.product,
                uploadedBy: req.user._id,
                imageUrl: asset.secure_url,
                publicId: asset.public_id,
                originalName: file.originalname,
                format: asset.format,
                size: asset.bytes
            }))
        );

        assessment.images.push(...imageDocuments.map(image => image._id));
        assessment.assessmentStatus = "uploaded";

        await assessment.save();

        res.status(201).json({
            success: true,
            message: "Images uploaded successfully.",
            images: imageDocuments
        });
    } catch (error) {
        console.error("Image upload failed:", error);

        await Promise.allSettled(
            uploadedAssets.map(({ asset }) =>
                deleteImageFromCloudinary(asset.public_id)
            )
        );

        res.status(500).json({
            success: false,
            message: "Image upload failed. Please try again."
        });
    }
};

export const getAssessmentImages = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.assessmentId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid assessment ID."
            });
        }

        const result = await getAccessibleAssessment(
            req.params.assessmentId,
            req.user
        );

        if (result.error === "not_found") {
            return res.status(404).json({
                success: false,
                message: "Assessment not found."
            });
        }

        if (result.error === "forbidden") {
            return res.status(403).json({
                success: false,
                message: "You cannot access these images."
            });
        }

        const images = await PackageImage.find({
            assessment: req.params.assessmentId
        }).sort({ createdAt: 1 });

        res.status(200).json({
            success: true,
            images
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to retrieve images."
        });
    }
};

export const deleteAssessmentImage = async (req, res) => {
    try {
        const { assessmentId, imageId } = req.params;

        if (
            !mongoose.isValidObjectId(assessmentId) ||
            !mongoose.isValidObjectId(imageId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid assessment or image ID."
            });
        }

        const result = await getAccessibleAssessment(
            assessmentId,
            req.user
        );

        if (result.error === "not_found") {
            return res.status(404).json({
                success: false,
                message: "Assessment not found."
            });
        }

        if (result.error === "forbidden") {
            return res.status(403).json({
                success: false,
                message: "You cannot modify this assessment."
            });
        }

        const { assessment } = result;

        if (!["draft", "uploaded", "failed"].includes(assessment.assessmentStatus)) {
            return res.status(400).json({
                success: false,
                message: "Images cannot be deleted at this assessment stage."
            });
        }

        const image = await PackageImage.findOne({
            _id: imageId,
            assessment: assessmentId
        });

        if (!image) {
            return res.status(404).json({
                success: false,
                message: "Image not found."
            });
        }

        await deleteImageFromCloudinary(image.publicId);

        assessment.images = assessment.images.filter(
            id => id.toString() !== imageId
        );

        assessment.assessmentStatus = assessment.images.length > 0
            ? "uploaded"
            : "draft";

        await assessment.save();
        await image.deleteOne();

        res.status(200).json({
            success: true,
            message: "Image deleted successfully."
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to delete image."
        });
    }
};
