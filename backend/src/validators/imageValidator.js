import { param } from "express-validator";
import validate from "./validate.js";

export const uploadImagesValidator = [
    param("assessmentId")
        .isMongoId()
        .withMessage("Invalid assessment ID"),
    validate,
];
