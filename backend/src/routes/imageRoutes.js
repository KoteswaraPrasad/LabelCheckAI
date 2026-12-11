
import express from "express";

import {
    validateImageUploadPreconditions,
    uploadAssessmentImages,
    getAssessmentImages,
    deleteAssessmentImage
} from "../controllers/imageController.js";

import { protect } from "../middlewares/authMiddleware.js";
import upload from "../middlewares/uploadMiddleware.js";
import { uploadImagesValidator } from "../validators/imageValidator.js";

const router = express.Router();

router.use(protect);

router.post(
    "/:assessmentId",
    uploadImagesValidator,
    validateImageUploadPreconditions,
    upload.array("images", 5),
    uploadAssessmentImages
);

router.get("/:assessmentId", getAssessmentImages);

router.delete(
    "/:assessmentId/:imageId",
    deleteAssessmentImage
);

export default router;
