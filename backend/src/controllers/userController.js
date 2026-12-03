
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import Product from "../models/Product.js";
import Assessment from "../models/Assessment.js";
import PackageImage from "../models/PackageImage.js";
import ExtractionResult from "../models/ExtractionResult.js";
import ComplianceResult from "../models/ComplianceResult.js";
import LegalRule from "../models/LegalRule.js";
import { deleteImageFromCloudinary } from "../services/imageService.js";

export const getMyProfile = async (req, res) => {
    res.status(200).json({
        success: true,
        user: req.user
    });
};

export const updateMyProfile = async (req, res) => {
    try {
        const { name, email } = req.body;

        if (name !== undefined && !name.trim()) {
            return res.status(400).json({
                success: false,
                message: "Name cannot be empty."
            });
        }

        const updates = {};

        if (name !== undefined) updates.name = name.trim();
        if (email !== undefined) updates.email = email.trim().toLowerCase();

        const user = await User.findByIdAndUpdate(
            req.user._id,
            { $set: updates },
            { new: true, runValidators: true }
        ).select("-password");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        res.status(200).json({
            success: true,
            message: "Profile updated successfully.",
            user
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "Email is already registered."
            });
        }

        res.status(500).json({
            success: false,
            message: "Unable to update profile."
        });
    }
};

export const changePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;

        if (!newPassword || newPassword.length < 6) {
            return res.status(400).json({
                success: false,
                message: "New password must be at least 6 characters."
            });
        }

        const user = await User.findById(req.user._id);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        if (user.password) {
            if (!currentPassword) {
                return res.status(400).json({
                    success: false,
                    message: "Provide your current password and a new password of at least 6 characters."
                });
            }

            const isMatch = await bcrypt.compare(
                currentPassword,
                user.password
            );

            if (!isMatch) {
                return res.status(400).json({
                    success: false,
                    message: "Current password is incorrect."
                });
            }
        }

        user.password = await bcrypt.hash(newPassword, 12);
        await user.save();

        res.status(200).json({
            success: true,
            message: "Password changed successfully."
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to change password."
        });
    }
};

export const getAllUsers = async (req, res) => {
    try {
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
        const search = req.query.search?.trim();

        const filter = {};

        if (search) {
            filter.$or = [
                { name: { $regex: search, $options: "i" } },
                { email: { $regex: search, $options: "i" } }
            ];
        }

        const [users, total] = await Promise.all([
            User.find(filter)
                .select("-password")
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit),
            User.countDocuments(filter)
        ]);

        res.status(200).json({
            success: true,
            users,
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
            message: "Unable to retrieve users."
        });
    }
};

export const getUserById = async (req, res) => {
    try {
        const user = await User.findById(req.params.id).select("-password");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        res.status(200).json({
            success: true,
            user
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: "Invalid user ID."
        });
    }
};

export const updateUserByAdmin = async (req, res) => {
    try {
        const { role, isActive } = req.body;

        if (role === undefined && isActive === undefined) {
            return res.status(400).json({
                success: false,
                message: "Provide a role or account status to update."
            });
        }

        if (role !== undefined && !["user", "admin"].includes(role)) {
            return res.status(400).json({
                success: false,
                message: "Invalid role."
            });
        }

        if (isActive !== undefined && typeof isActive !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "isActive must be a boolean."
            });
        }

        if (req.params.id === req.user._id.toString()) {
            return res.status(400).json({
                success: false,
                message: "You cannot change your own account role or status."
            });
        }

        const updates = {};

        if (role !== undefined) updates.role = role;
        if (isActive !== undefined) updates.isActive = isActive;

        const user = await User.findByIdAndUpdate(
            req.params.id,
            { $set: updates },
            { new: true, runValidators: true }
        ).select("-password");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        res.status(200).json({
            success: true,
            message: "User updated successfully.",
            user
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: "Unable to update user."
        });
    }
};

export const deleteUserByAdmin = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID."
            });
        }

        if (id === req.user._id.toString()) {
            return res.status(400).json({
                success: false,
                message: "You cannot delete your own administrator account."
            });
        }

        const user = await User.findById(id);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        if (user.role === "admin" && user.isActive) {
            const otherActiveAdmins = await User.countDocuments({
                _id: { $ne: user._id },
                role: "admin",
                isActive: true
            });

            if (otherActiveAdmins === 0) {
                return res.status(400).json({
                    success: false,
                    message: "Cannot delete the only active administrator account."
                });
            }
        }

        const userProducts = await Product.find({ createdBy: user._id }).select("_id").lean();
        const productIds = userProducts.map((p) => p._id);

        const assessmentQuery =
            productIds.length > 0
                ? { $or: [{ createdBy: user._id }, { product: { $in: productIds } }] }
                : { createdBy: user._id };

        const userAssessments = await Assessment.find(assessmentQuery).select("_id").lean();
        const assessmentIds = userAssessments.map((a) => a._id);

        const imageOrConditions = [{ uploadedBy: user._id }];
        if (assessmentIds.length > 0) {
            imageOrConditions.push({ assessment: { $in: assessmentIds } });
        }
        if (productIds.length > 0) {
            imageOrConditions.push({ product: { $in: productIds } });
        }

        const imagesToDelete = await PackageImage.find({ $or: imageOrConditions })
            .select("_id publicId")
            .lean();

        if (imagesToDelete.length > 0) {
            await Promise.allSettled(
                imagesToDelete
                    .filter((img) => img.publicId)
                    .map((img) => deleteImageFromCloudinary(img.publicId))
            );
            await PackageImage.deleteMany({
                _id: { $in: imagesToDelete.map((img) => img._id) }
            });
        }

        if (assessmentIds.length > 0) {
            await Promise.all([
                ComplianceResult.deleteMany({ assessment: { $in: assessmentIds } }),
                ExtractionResult.deleteMany({ assessment: { $in: assessmentIds } }),
                Assessment.deleteMany({ _id: { $in: assessmentIds } })
            ]);
        }

        if (productIds.length > 0) {
            await Product.deleteMany({ _id: { $in: productIds } });
        }

        await Promise.all([
            LegalRule.updateMany({ createdBy: user._id }, { $set: { createdBy: null } }),
            LegalRule.updateMany({ updatedBy: user._id }, { $set: { updatedBy: null } }),
            ExtractionResult.updateMany({ reviewedBy: user._id }, { $set: { reviewedBy: null } }),
            ExtractionResult.updateMany(
                { "extractedFields.correctedBy": user._id },
                { $set: { "extractedFields.$[elem].correctedBy": null } },
                { arrayFilters: [{ "elem.correctedBy": user._id }] }
            )
        ]);

        await user.deleteOne();

        return res.status(200).json({
            success: true,
            message: `User '${user.email}' deleted successfully.`,
            deletedUserId: user._id
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message || "Unable to delete user."
        });
    }
};
