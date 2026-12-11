
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import Product from "../models/Product.js";
import Assessment from "../models/Assessment.js";
import PackageImage from "../models/PackageImage.js";
import ExtractionResult from "../models/ExtractionResult.js";
import ComplianceResult from "../models/ComplianceResult.js";
import LegalRule from "../models/LegalRule.js";
import Notification from "../models/Notification.js";
import { deleteImageFromCloudinary } from "../services/imageService.js";
import { createNotification } from "../services/notificationService.js";

export const formatProfileUser = (userDoc) => {
    const obj = typeof userDoc.toObject === "function" ? userDoc.toObject() : { ...userDoc };
    const hasPassword = Boolean(obj.password);
    delete obj.password;
    return {
        ...obj,
        hasPassword
    };
};

export const getMyProfile = async (req, res) => {
    try {
        const user = await User.findById(req.user._id);
        if (!user || !user.isActive) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        res.status(200).json({
            success: true,
            user: formatProfileUser(user)
        });
    } catch {
        res.status(500).json({
            success: false,
            message: "Unable to retrieve profile."
        });
    }
};

export const updateMyProfile = async (req, res) => {
    try {
        if (
            req.body.role !== undefined ||
            req.body.isActive !== undefined ||
            req.body.authProvider !== undefined ||
            req.body.googleId !== undefined ||
            req.body.password !== undefined
        ) {
            return res.status(403).json({
                success: false,
                message: "Role and account security settings cannot be modified from profile settings."
            });
        }

        const { name, email } = req.body;

        if (name !== undefined && !name.trim()) {
            return res.status(400).json({
                success: false,
                message: "Name cannot be empty."
            });
        }

        const existingUser = await User.findById(req.user._id);
        if (!existingUser) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        if (
            email !== undefined &&
            existingUser.authProvider === "google" &&
            email.trim().toLowerCase() !== existingUser.email
        ) {
            return res.status(400).json({
                success: false,
                message: "Email address for Google Sign-In accounts cannot be modified here."
            });
        }

        if (name !== undefined) existingUser.name = name.trim();
        if (email !== undefined && existingUser.authProvider !== "google") {
            existingUser.email = email.trim().toLowerCase();
        }

        await existingUser.save();

        res.status(200).json({
            success: true,
            message: "Profile updated successfully.",
            user: formatProfileUser(existingUser)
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

        if (!newPassword || newPassword.length < 6 || newPassword.length > 128) {
            return res.status(400).json({
                success: false,
                message: "New password must be between 6 and 128 characters."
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
                    message: "Current password is required."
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

            if (currentPassword === newPassword) {
                return res.status(400).json({
                    success: false,
                    message: "New password must be different from your current password."
                });
            }
        }

        user.password = await bcrypt.hash(newPassword, 12);
        await user.save();

        res.status(200).json({
            success: true,
            message: "Password updated successfully.",
            hasPassword: true
        });
    } catch {
        res.status(500).json({
            success: false,
            message: "Unable to change password."
        });
    }
};

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const DISALLOWED_ADMIN_USER_FIELDS = [
    "_id",
    "id",
    "name",
    "email",
    "password",
    "authProvider",
    "googleId",
    "avatar",
];

export const getAllUsers = async (req, res) => {
    try {
        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));
        const search = req.query.search?.trim();
        const roleFilter = req.query.role?.trim();
        const isActiveParam = req.query.isActive;
        const statusParam = req.query.status?.trim()?.toLowerCase();

        const filter = {};

        if (search) {
            const safePattern = escapeRegex(search);
            filter.$or = [
                { name: { $regex: safePattern, $options: "i" } },
                { email: { $regex: safePattern, $options: "i" } }
            ];
        }

        if (roleFilter === "user" || roleFilter === "admin") {
            filter.role = roleFilter;
        }

        if (isActiveParam === "true" || isActiveParam === true || statusParam === "active") {
            filter.isActive = true;
        } else if (isActiveParam === "false" || isActiveParam === false || statusParam === "inactive") {
            filter.isActive = false;
        }

        const [users, total, totalUsers, adminUsers, activeUsers, inactiveUsers] = await Promise.all([
            User.find(filter)
                .select("-password")
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit),
            User.countDocuments(filter),
            User.countDocuments({}),
            User.countDocuments({ role: "admin" }),
            User.countDocuments({ isActive: true }),
            User.countDocuments({ isActive: false }),
        ]);

        res.status(200).json({
            success: true,
            users,
            pagination: {
                total,
                page,
                limit,
                totalPages: Math.max(1, Math.ceil(total / limit))
            },
            summary: {
                totalUsers,
                adminUsers,
                activeUsers,
                inactiveUsers
            }
        });
    } catch {
        res.status(500).json({
            success: false,
            message: "Unable to retrieve users."
        });
    }
};

export const getUserById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID."
            });
        }

        const user = await User.findById(id).select("-password");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        const [productsCount, assessmentsCount] = await Promise.all([
            Product.countDocuments({ createdBy: user._id }),
            Assessment.countDocuments({ createdBy: user._id }),
        ]);

        res.status(200).json({
            success: true,
            user,
            stats: {
                productsCount,
                assessmentsCount,
            }
        });
    } catch {
        res.status(500).json({
            success: false,
            message: "Unable to retrieve user details."
        });
    }
};

export const updateUserByAdmin = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID."
            });
        }

        const disallowedFields = DISALLOWED_ADMIN_USER_FIELDS.filter(
            (field) => req.body[field] !== undefined
        );
        if (disallowedFields.length > 0) {
            return res.status(400).json({
                success: false,
                message: `Only role and account status can be updated here. Disallowed field(s): ${disallowedFields.join(", ")}.`
            });
        }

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

        if (id === req.user._id.toString()) {
            return res.status(400).json({
                success: false,
                message: "You cannot change your own account role or status."
            });
        }

        const targetUser = await User.findById(id).select("-password");

        if (!targetUser) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        const isDemotingAdmin = role !== undefined && targetUser.role === "admin" && role !== "admin";
        const isDeactivatingAdmin = targetUser.role === "admin" && isActive === false;

        if (targetUser.isActive && (isDemotingAdmin || isDeactivatingAdmin)) {
            const otherActiveAdmins = await User.countDocuments({
                _id: { $ne: targetUser._id },
                role: "admin",
                isActive: true
            });

            if (otherActiveAdmins === 0) {
                return res.status(400).json({
                    success: false,
                    message: "Cannot demote or deactivate the only active administrator account."
                });
            }
        }

        const changes = {};
        if (role !== undefined && role !== targetUser.role) {
            changes.role = { from: targetUser.role, to: role };
            targetUser.role = role;
        }
        if (isActive !== undefined && isActive !== targetUser.isActive) {
            changes.isActive = { from: targetUser.isActive, to: isActive };
            targetUser.isActive = isActive;
        }

        await targetUser.save();

        if (Object.keys(changes).length > 0) {
            const summaryParts = [];
            if (changes.role) summaryParts.push(`role updated to ${changes.role.to}`);
            if (changes.isActive) {
                summaryParts.push(
                    changes.isActive.to ? "account activated" : "account deactivated"
                );
            }

            await createNotification({
                recipient: targetUser._id,
                actor: req.user._id,
                type: "ACCOUNT_UPDATED",
                severity: changes.isActive?.to === false ? "warning" : "info",
                title: "Account Permissions Updated",
                message: `An administrator updated your account (${summaryParts.join(", ")}).`,
                resourceType: "User",
                resourceId: targetUser._id,
                link: "/profile",
                dedupeKey: `account_updated:${targetUser._id}:${targetUser.updatedAt?.getTime() || Date.now()}`,
            });
        }

        if (changes.role && !changes.isActive) {
            req.auditAction = "USER_ROLE_UPDATED";
        } else if (changes.isActive && !changes.role) {
            req.auditAction = "USER_STATUS_UPDATED";
        } else {
            req.auditAction = "USER_UPDATED_BY_ADMIN";
        }
        req.auditResourceType = "User";
        req.auditResourceId = targetUser._id;
        req.auditDetails = {
            targetEmail: targetUser.email,
            changes,
        };

        res.status(200).json({
            success: true,
            message: "User updated successfully.",
            user: targetUser
        });
    } catch {
        res.status(500).json({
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
            ),
            Notification.deleteMany({ $or: [{ recipient: user._id }, { actor: user._id }] })
        ]);

        const deletedSummary = {
            targetEmail: user.email,
            targetRole: user.role,
            deletedProducts: productIds.length,
            deletedAssessments: assessmentIds.length,
            deletedImages: imagesToDelete.length,
        };

        await user.deleteOne();

        req.auditAction = "USER_DELETED_BY_ADMIN";
        req.auditResourceType = "User";
        req.auditResourceId = user._id;
        req.auditDetails = deletedSummary;

        return res.status(200).json({
            success: true,
            message: `User '${user.email}' deleted successfully.`,
            deletedUserId: user._id
        });
    } catch {
        return res.status(500).json({
            success: false,
            message: "Unable to delete user."
        });
    }
};
