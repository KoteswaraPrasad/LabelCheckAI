import { useState, useEffect, useCallback, useRef } from "react";
import { io } from "socket.io-client";
import toast from "react-hot-toast";
import { NotificationContext } from "./NotificationContextInstance";
import useAuth from "./useAuth";
import notificationService from "../services/notificationService";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api/v1";
const SOCKET_URL = API_BASE_URL.replace(/\/api\/v1\/?$/, "");

export const NotificationProvider = ({ children }) => {
  const { isAuthenticated, token } = useAuth();

  const [recentNotifications, setRecentNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoadingRecent, setIsLoadingRecent] = useState(false);
  const [recentError, setRecentError] = useState(null);
  const [liveVersion, setLiveVersion] = useState(0);

  const socketRef = useRef(null);

  const refreshRecent = useCallback(async () => {
    if (!isAuthenticated || !token) return;
    setIsLoadingRecent(true);
    setRecentError(null);
    try {
      const res = await notificationService.getNotifications({
        page: 1,
        limit: 8,
      });
      if (res.success) {
        setRecentNotifications(res.notifications || []);
        setUnreadCount(res.unreadCount ?? 0);
      }
    } catch (err) {
      setRecentError(err.message || "Failed to load notifications.");
    } finally {
      setIsLoadingRecent(false);
    }
  }, [isAuthenticated, token]);

  // Load persisted notifications & connect Socket.io when authenticated
  useEffect(() => {
    if (!isAuthenticated || !token) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      return undefined;
    }

    let active = true;

    const loadInitial = async () => {
      try {
        const res = await notificationService.getNotifications({
          page: 1,
          limit: 8,
        });
        if (active && res.success) {
          setRecentNotifications(res.notifications || []);
          setUnreadCount(res.unreadCount ?? 0);
          setRecentError(null);
        }
      } catch (err) {
        if (active) {
          setRecentError(err.message || "Failed to load notifications.");
        }
      } finally {
        if (active) setIsLoadingRecent(false);
      }
    };

    loadInitial();

    const socket = io(SOCKET_URL, {
      auth: { token },
      transports: ["websocket", "polling"],
      reconnectionAttempts: 5,
    });
    socketRef.current = socket;

    socket.on("notification:new", (payload) => {
      if (!active || !payload?.notification) return;
      const incoming = payload.notification;
      setRecentNotifications((prev) => {
        const withoutDup = prev.filter((item) => item._id !== incoming._id);
        return [incoming, ...withoutDup].slice(0, 8);
      });
      if (typeof payload.unreadCount === "number") {
        setUnreadCount(payload.unreadCount);
      } else {
        setUnreadCount((c) => c + 1);
      }
      setLiveVersion((v) => v + 1);

      toast(incoming.title, {
        icon:
          incoming.severity === "error"
            ? "!"
            : incoming.severity === "warning"
            ? "!"
            : "i",
      });
    });

    socket.on("notification:read", (payload) => {
      if (!active || !payload?.notificationId) return;
      setRecentNotifications((prev) =>
        prev.map((item) =>
          item._id === payload.notificationId
            ? { ...item, isRead: true, readAt: new Date().toISOString() }
            : item
        )
      );
      if (typeof payload.unreadCount === "number") {
        setUnreadCount(payload.unreadCount);
      }
      setLiveVersion((v) => v + 1);
    });

    socket.on("notification:all_read", () => {
      if (!active) return;
      const nowIso = new Date().toISOString();
      setRecentNotifications((prev) =>
        prev.map((item) => ({ ...item, isRead: true, readAt: item.readAt || nowIso }))
      );
      setUnreadCount(0);
      setLiveVersion((v) => v + 1);
    });

    socket.on("notification:deleted", (payload) => {
      if (!active || !payload?.notificationId) return;
      setRecentNotifications((prev) =>
        prev.filter((item) => item._id !== payload.notificationId)
      );
      if (typeof payload.unreadCount === "number") {
        setUnreadCount(payload.unreadCount);
      }
      setLiveVersion((v) => v + 1);
    });

    return () => {
      active = false;
      socket.disconnect();
      if (socketRef.current === socket) {
        socketRef.current = null;
      }
    };
  }, [isAuthenticated, token]);

  const markAsRead = useCallback(async (id) => {
    const res = await notificationService.markAsRead(id);
    if (res.success) {
      setRecentNotifications((prev) =>
        prev.map((item) =>
          item._id === id
            ? { ...item, isRead: true, readAt: res.notification?.readAt || new Date().toISOString() }
            : item
        )
      );
      if (typeof res.unreadCount === "number") {
        setUnreadCount(res.unreadCount);
      }
      setLiveVersion((v) => v + 1);
    }
    return res;
  }, []);

  const markAllAsRead = useCallback(async () => {
    const res = await notificationService.markAllAsRead();
    if (res.success) {
      const nowIso = new Date().toISOString();
      setRecentNotifications((prev) =>
        prev.map((item) => ({ ...item, isRead: true, readAt: item.readAt || nowIso }))
      );
      setUnreadCount(0);
      setLiveVersion((v) => v + 1);
    }
    return res;
  }, []);

  const deleteNotification = useCallback(async (id) => {
    const res = await notificationService.deleteNotification(id);
    if (res.success) {
      setRecentNotifications((prev) => prev.filter((item) => item._id !== id));
      if (typeof res.unreadCount === "number") {
        setUnreadCount(res.unreadCount);
      }
      setLiveVersion((v) => v + 1);
    }
    return res;
  }, []);

  const visibleNotifications = isAuthenticated ? recentNotifications : [];
  const visibleUnreadCount = isAuthenticated ? unreadCount : 0;

  return (
    <NotificationContext.Provider
      value={{
        recentNotifications: visibleNotifications,
        unreadCount: visibleUnreadCount,
        isLoadingRecent,
        recentError,
        liveVersion,
        refreshRecent,
        markAsRead,
        markAllAsRead,
        deleteNotification,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};

export default NotificationProvider;
