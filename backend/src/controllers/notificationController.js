import {
    listUserNotifications,
    getUserUnreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    deleteUserNotification,
} from "../services/notificationService.js";

export const getNotifications = async (req, res, next) => {
    try {
        const result = await listUserNotifications(req.user._id, req.query);
        return res.status(200).json({
            success: true,
            ...result,
        });
    } catch (error) {
        next(error);
    }
};

export const getUnreadCount = async (req, res, next) => {
    try {
        const unreadCount = await getUserUnreadCount(req.user._id);
        return res.status(200).json({
            success: true,
            unreadCount,
        });
    } catch (error) {
        next(error);
    }
};

export const markAsRead = async (req, res) => {
    try {
        const result = await markNotificationRead(req.user._id, req.params.id);
        return res.status(200).json({
            success: true,
            message: "Notification marked as read.",
            ...result,
        });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                success: false,
                message: error.message,
            });
        }
        return res.status(500).json({
            success: false,
            message: "Unable to update notification.",
        });
    }
};

export const markAllAsRead = async (req, res, next) => {
    try {
        const result = await markAllNotificationsRead(req.user._id);
        return res.status(200).json({
            success: true,
            message: "All notifications marked as read.",
            ...result,
        });
    } catch (error) {
        next(error);
    }
};

export const removeNotification = async (req, res) => {
    try {
        const result = await deleteUserNotification(req.user._id, req.params.id);
        return res.status(200).json({
            success: true,
            message: "Notification deleted.",
            ...result,
        });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                success: false,
                message: error.message,
            });
        }
        return res.status(500).json({
            success: false,
            message: "Unable to delete notification.",
        });
    }
};
