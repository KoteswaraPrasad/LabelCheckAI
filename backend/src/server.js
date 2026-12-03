import dotenv from "dotenv";
import { fileURLToPath } from "url";

dotenv.config({ path: fileURLToPath(new URL("../.env", import.meta.url)) });

import app from "./app.js";
import connectDB from "./config/db.js";
import { validateStartupEnv } from "./config/mlConfig.js";

const PORT = process.env.PORT || 5000;

process.on("unhandledRejection", (err) => { console.error("Unhandled Rejection:", err); });
process.on("uncaughtException", (err) => { console.error("Uncaught Exception:", err); process.exit(1); });

const startServer = async () => {
    try {
        const mlConfig = validateStartupEnv();
        await connectDB();

        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT} (ML mode: ${mlConfig.mode})`);
        });

    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
};

startServer();