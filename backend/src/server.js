import dotenv from "dotenv";
dotenv.config();

import app from "./app.js";
import connectDB from "./config/db.js";

const PORT = process.env.PORT || 5000;

process.on("unhandledRejection", (err) => { console.error("Unhandled Rejection:", err); });
process.on("uncaughtException", (err) => { console.error("Uncaught Exception:", err); process.exit(1); });

const startServer = async () => {
    try {
        await connectDB();

        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });

    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
};

startServer();