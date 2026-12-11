import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import productRoutes from "./routes/productRoutes.js";
import assessmentRoutes from "./routes/assessmentRoutes.js";
import imageRoutes from "./routes/imageRoutes.js";
import analysisRoutes from "./routes/analysisRoutes.js";
import extractionReviewRoutes from "./routes/extractionReviewRoutes.js";
import ruleRoutes from "./routes/ruleRoutes.js";
import complianceRoutes from "./routes/complianceRoutes.js";
import reportRoutes from "./routes/reportRoutes.js";
import auditRoutes from "./routes/auditRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import auditMiddleware from "./middlewares/auditMiddleware.js";
import { errorHandler } from "./middlewares/errorMiddleware.js";

const app = express();

if (process.env.TRUST_PROXY) {
    app.set("trust proxy", Number(process.env.TRUST_PROXY) || 1);
}

const allowedOrigins = (process.env.CORS_ORIGINS || process.env.CLIENT_URL || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

const corsOptions = {
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }
        return callback(new Error("CORS origin not allowed"));
    },
    credentials: true
};

const stripUnsafeOperators = (value) => {
    if (Array.isArray(value)) {
        return value.map(stripUnsafeOperators);
    }
    if (value && typeof value === "object") {
        for (const key of Object.keys(value)) {
            if (key.startsWith("$") || key.includes(".")) {
                delete value[key];
            } else {
                value[key] = stripUnsafeOperators(value[key]);
            }
        }
    }
    return value;
};

const hasUnsafeQueryKey = (value) => {
    if (Array.isArray(value)) {
        return value.some(hasUnsafeQueryKey);
    }
    if (value && typeof value === "object") {
        return Object.entries(value).some(
            ([key, val]) =>
                key.startsWith("$") ||
                key.includes("[$") ||
                key.includes(".") ||
                hasUnsafeQueryKey(val)
        );
    }
    return false;
};

const sanitizeRequest = (req, res, next) => {
    if (req.body && typeof req.body === "object") {
        stripUnsafeOperators(req.body);
    }
    if (req.params && typeof req.params === "object") {
        stripUnsafeOperators(req.params);
    }
    if (req.query && hasUnsafeQueryKey(req.query)) {
        return res.status(400).json({
            success: false,
            message: "Invalid query parameters."
        });
    }
    next();
};

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many authentication requests. Please try again later."
    }
});

app.use(helmet());
app.use(cors(corsOptions));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(sanitizeRequest);
app.use(auditMiddleware);

app.get("/healthz", (req, res) => {
    res.status(200).json({
        success: true,
        status: "healthy",
        service: "labelcheckai-backend"
    });
});

app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "LabelCheck AI Backend is running!"
    });
});

// API routes
app.use("/api/v1/auth", authLimiter, authRoutes);
app.use("/api/v1/users", userRoutes);
app.use("/api/v1/products", productRoutes);
app.use("/api/v1/assessments", assessmentRoutes);
app.use("/api/v1/images", imageRoutes);
app.use("/api/v1/analysis", analysisRoutes);
app.use("/api/v1/extractions", extractionReviewRoutes);
app.use("/api/v1/rules", ruleRoutes);
app.use("/api/v1/compliance", complianceRoutes);
app.use("/api/v1/reports", reportRoutes);
app.use("/api/v1/audit-logs", auditRoutes);
app.use("/api/v1/notifications", notificationRoutes);

app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "API route not found."
    });
});

app.use(errorHandler);

export default app;
