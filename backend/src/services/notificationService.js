import mongoose from "mongoose";
import Notification from "../models/Notification.js";
import { emitToUser } from "../config/socket.js";

const buildHttpError = (statusCode, message) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

/**
 * Safely creates and persists a single notification with deduplication
 * and emits real-time Socket.io notification updates to the recipient.
 * Never throws so primary workflows are not disrupted if notification delivery fails.
 */
export const createNotification = async ({
    recipient,
    actor = null,
    type,
    severity = "info",
    title,
    message,
    resourceType = null,
    resourceId = null,
    link = null,
    dedupeKey = null,
    metadata = null,
}) => {
    try {
        if (!recipient || !mongoose.isValidObjectId(recipient)) {
            return null;
        }

        const recipientId = new mongoose.Types.ObjectId(recipient);

        if (dedupeKey) {
            const existing = await Notification.findOne({
                recipient: recipientId,
                type,
                dedupeKey,
            }).lean();

            if (existing) {
                return existing;
            }
        }

        const created = await Notification.create({
            recipient: recipientId,
            actor: actor && mongoose.isValidObjectId(actor) ? actor : null,
            type,
            severity,
            title: String(title || "Notification").slice(0, 140),
            message: String(message || "").slice(0, 500),
            resourceType,
            resourceId: resourceId && mongoose.isValidObjectId(resourceId) ? resourceId : null,
            link,
            dedupeKey,
            metadata,
        });

        const unreadCount = await Notification.countDocuments({
            recipient: recipientId,
            isRead: false,
        });

        emitToUser(recipientId.toString(), "notification:new", {
            notification: created.toObject(),
            unreadCount,
        });

        return created;
    } catch (error) {
        console.error("Notification creation skipped:", error.message);
        return null;
    }
};

/**
 * Helper to notify a unique list of recipients without duplicate deliveries.
 */
export const notifyUniqueRecipients = async (recipientIds, payloadBuilder) => {
    const uniqueIds = [
        ...new Set(
            (recipientIds || [])
                .filter((id) => id && mongoose.isValidObjectId(id))
                .map((id) => id.toString())
        ),
    ];

    if (uniqueIds.length === 0) return [];

    return Promise.all(
        uniqueIds.map((recipientId) =>
            createNotification({
                recipient: recipientId,
                ...payloadBuilder(recipientId),
            })
        )
    );
};

export const listUserNotifications = async (userId, query = {}) => {
    const page = Math.max(1, parseInt(query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(query.limit, 10) || 15));
    const filter = { recipient: userId };

    if (query.unreadOnly === "true" || query.unreadOnly === true) {
        filter.isRead = false;
    }

    if (query.type && String(query.type).trim()) {
        filter.type = String(query.type).trim();
    }

    const [notifications, total, unreadCount] = await Promise.all([
        Notification.find(filter)
            .sort({ createdAt: -1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .lean(),
        Notification.countDocuments(filter),
        Notification.countDocuments({ recipient: userId, isRead: false }),
    ]);

    return {
        notifications,
        unreadCount,
        pagination: {
            total,
            page,
            limit,
            totalPages: Math.max(1, Math.ceil(total / limit)),
        },
    };
};

export const getUserUnreadCount = async (userId) => {
    return Notification.countDocuments({
        recipient: userId,
        isRead: false,
    });
};

export const markNotificationRead = async (userId, notificationId) => {
    if (!mongoose.isValidObjectId(notificationId)) {
        throw buildHttpError(400, "Invalid notification ID.");
    }

    const notification = await Notification.findById(notificationId);
    if (!notification) {
        throw buildHttpError(404, "Notification not found.");
    }

    if (notification.recipient.toString() !== userId.toString()) {
        throw buildHttpError(403, "You cannot access this notification.");
    }

    if (!notification.isRead) {
        notification.isRead = true;
        notification.readAt = new Date();
        await notification.save();
    }

    const unreadCount = await getUserUnreadCount(userId);

    emitToUser(userId.toString(), "notification:read", {
        notificationId: notification._id.toString(),
        unreadCount,
    });

    return {
        notification,
        unreadCount,
    };
};

export const markAllNotificationsRead = async (userId) => {
    const now = new Date();
    const result = await Notification.updateMany(
        { recipient: userId, isRead: false },
        { $set: { isRead: true, readAt: now } }
    );

    emitToUser(userId.toString(), "notification:all_read", {
        unreadCount: 0,
    });

    return {
        modifiedCount: result.modifiedCount || 0,
        unreadCount: 0,
    };
};

export const deleteUserNotification = async (userId, notificationId) => {
    if (!mongoose.isValidObjectId(notificationId)) {
        throw buildHttpError(400, "Invalid notification ID.");
    }

    const notification = await Notification.findById(notificationId);
    if (!notification) {
        throw buildHttpError(404, "Notification not found.");
    }

    if (notification.recipient.toString() !== userId.toString()) {
        throw buildHttpError(403, "You cannot delete this notification.");
    }

    await notification.deleteOne();

    const unreadCount = await getUserUnreadCount(userId);

    emitToUser(userId.toString(), "notification:deleted", {
        notificationId: notification._id.toString(),
        unreadCount,
    });

    return {
        deletedId: notification._id.toString(),
        unreadCount,
    };
};
