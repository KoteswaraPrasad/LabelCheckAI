import express from "express";
import {
    getNotifications,
    getUnreadCount,
    markAsRead,
    markAllAsRead,
    removeNotification,
} from "../controllers/notificationController.js";
import { protect } from "../middlewares/authMiddleware.js";
import { listNotificationsValidator } from "../validators/notificationValidator.js";

const router = express.Router();

router.use(protect);

router.get("/", listNotificationsValidator, getNotifications);
router.get("/unread-count", getUnreadCount);
router.patch("/read-all", markAllAsRead);
router.patch("/:id/read", markAsRead);
router.delete("/:id", removeNotification);

export default router;
