import express from "express";
import { protect } from "../middlewares/authMiddleware.js";
import { authorizeRoles } from "../middlewares/roleMiddleware.js";
import {
    getAllRules,
    getRuleById,
    createRule,
    updateRule,
    deleteRule,
    toggleRuleStatus
} from "../controllers/ruleController.js";
import {
    createRuleValidator,
    updateRuleValidator
} from "../validators/legalRuleValidator.js";

const router = express.Router();

// All rule routes require authentication
router.use(protect);

// Public read access for authenticated inspectors
router.get("/", getAllRules);
router.get("/:id", getRuleById);

// Admin-only write access
router.post("/", authorizeRoles("admin"), createRuleValidator, createRule);
router.put("/:id", authorizeRoles("admin"), updateRuleValidator, updateRule);
router.patch("/:id/status", authorizeRoles("admin"), toggleRuleStatus);
router.delete("/:id", authorizeRoles("admin"), deleteRule);

export default router;
