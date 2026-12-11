import http from "http";
import "./config/loadEnv.js";
import app from "./app.js";
import connectDB from "./config/db.js";
import { validateStartupEnv } from "./config/mlConfig.js";
import { initSocketServer } from "./config/socket.js";
import { processPendingCleanupTasks } from "./services/cleanupService.js";

const PORT = process.env.PORT || 5000;

process.on("unhandledRejection", (err) => { console.error("Unhandled Rejection:", err); });
process.on("uncaughtException", (err) => { console.error("Uncaught Exception:", err); process.exit(1); });

const startServer = async () => {
    try {
        const mlConfig = validateStartupEnv();
        await connectDB();
        processPendingCleanupTasks({ forceRetryDue: true, limit: 25 }).catch((err) => {
            console.error("Pending cleanup processing skipped:", err.message);
        });

        const httpServer = http.createServer(app);
        initSocketServer(httpServer);
        httpServer.requestTimeout = Math.max(300000, mlConfig.timeoutMs + 30000);

        httpServer.listen(PORT, () => {
            console.log(`Server running on port ${PORT} (ML mode: ${mlConfig.mode})`);
            if (mlConfig.isLive) {
                console.log(`ML service target: ${mlConfig.url} (timeout: ${mlConfig.timeoutMs}ms)`);
            }
        });

    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
};

startServer();