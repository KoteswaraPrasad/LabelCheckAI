import express from "express";
import { protect } from "../middlewares/authMiddleware.js";
import { authorizeRoles } from "../middlewares/roleMiddleware.js";
import { listAuditLogsValidator } from "../validators/auditValidator.js";
import { getAuditLogs } from "../controllers/auditController.js";

const router = express.Router();

// Audit trail contains global platform activity and is strictly admin-only
router.use(protect);
router.use(authorizeRoles("admin"));

router.get("/", listAuditLogsValidator, getAuditLogs);

export default router;
