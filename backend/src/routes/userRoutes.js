
import express from "express";

import {
    getMyProfile,
    updateMyProfile,
    changePassword,
    getAllUsers,
    getUserById,
    updateUserByAdmin,
    deleteUserByAdmin
} from "../controllers/userController.js";

import { protect } from "../middlewares/authMiddleware.js";
import { authorizeRoles } from "../middlewares/roleMiddleware.js";
import {
    updateProfileValidator,
    changePasswordValidator,
    listUsersQueryValidator,
    updateUserByAdminValidator
} from "../validators/userValidator.js";

const router = express.Router();

router.use(protect);

router.get("/profile", getMyProfile);
router.put("/profile", updateProfileValidator, updateMyProfile);
router.patch("/change-password", changePasswordValidator, changePassword);

router.get("/", authorizeRoles("admin"), listUsersQueryValidator, getAllUsers);
router.get("/:id", authorizeRoles("admin"), getUserById);
router.patch("/:id", authorizeRoles("admin"), updateUserByAdminValidator, updateUserByAdmin);
router.delete("/:id", authorizeRoles("admin"), deleteUserByAdmin);

export default router;
