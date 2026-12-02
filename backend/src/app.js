import express from "express";
import cors from "cors";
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

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "LabelCheck AI Backend is running!"
    });
});

// API routes
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/users", userRoutes);
app.use("/api/v1/products", productRoutes);
app.use("/api/v1/assessments", assessmentRoutes);
app.use("/api/v1/images", imageRoutes);
app.use("/api/v1/analysis", analysisRoutes);
app.use("/api/v1/extractions", extractionReviewRoutes);
app.use("/api/v1/rules", ruleRoutes);
app.use("/api/v1/compliance", complianceRoutes);
app.use("/api/v1/reports", reportRoutes);

export default app;