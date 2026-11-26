
import express from "express";

import {
    register,
    login,
    getMe
} from "../controllers/authController.js";

import { protect } from "../middlewares/authMiddleware.js";
import { registerValidator, loginValidator } from "../validators/authValidator.js";

const router = express.Router();

router.post("/register", registerValidator, register);
router.post("/login", loginValidator, login);
router.get("/me", protect, getMe);

export default router;
