import api from "./api";

export const auditService = {
  /**
   * Fetch paginated platform audit trail records (admin-only).
   * @param {Object} params - { page, limit, search, action, resourceType, outcome, user, startDate, endDate }
   */
  async getAuditLogs(params = {}) {
    const response = await api.get("/audit-logs", { params });
    return response.data;
  },
};

export default auditService;
