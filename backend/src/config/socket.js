import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import User from "../models/User.js";

let ioInstance = null;

const getAllowedOrigins = () =>
    (process.env.CORS_ORIGINS || process.env.CLIENT_URL || "")
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean);

/**
 * Initialize a single Socket.IO server instance attached to the HTTP server.
 * Authenticates socket connections via JWT and joins each user to `user:<id>`.
 */
export const initSocketServer = (httpServer) => {
    if (ioInstance) {
        return ioInstance;
    }

    const allowedOrigins = getAllowedOrigins();

    const io = new Server(httpServer, {
        cors: {
            origin: (origin, callback) => {
                if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
                    return callback(null, true);
                }
                return callback(new Error("CORS origin not allowed"));
            },
            credentials: true,
        },
    });

    io.use(async (socket, next) => {
        try {
            const authHeader = socket.handshake.headers?.authorization || "";
            const headerToken = authHeader.startsWith("Bearer ")
                ? authHeader.slice(7).trim()
                : null;
            const rawToken = socket.handshake.auth?.token || headerToken;

            if (!rawToken) {
                return next(new Error("Authentication required"));
            }

            const decoded = jwt.verify(rawToken, process.env.JWT_SECRET);
            const user = await User.findById(decoded.id).select("_id role isActive");

            if (!user || !user.isActive) {
                return next(new Error("Account not found or inactive"));
            }

            socket.userId = user._id.toString();
            socket.userRole = user.role;
            return next();
        } catch {
            return next(new Error("Invalid authentication token"));
        }
    });

    io.on("connection", (socket) => {
        const userRoom = `user:${socket.userId}`;
        socket.join(userRoom);
    });

    ioInstance = io;
    return ioInstance;
};

export const getSocketServer = () => ioInstance;

export const emitToUser = (userId, event, payload) => {
    if (!ioInstance || !userId) return false;
    ioInstance.to(`user:${userId.toString()}`).emit(event, payload);
    return true;
};

export const closeSocketServer = async () => {
    if (ioInstance) {
        await ioInstance.close();
        ioInstance = null;
    }
};
