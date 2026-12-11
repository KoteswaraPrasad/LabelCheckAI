import { queryAuditLogs } from "../services/auditService.js";

/**
 * GET /api/v1/audit-logs
 * Admin-only paginated audit trail retrieval with filters and search.
 */
export const getAuditLogs = async (req, res, next) => {
  try {
    const result = await queryAuditLogs(req.query);
    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
};

export default {
  getAuditLogs,
};
