import api from "./api";

export const ruleService = {
  /**
   * List all legal rules with optional filtering, search, and pagination
   * @param {Object} params
   */
  async getAllRules(params = {}) {
    const response = await api.get("/rules", { params });
    return response.data;
  },

  /**
   * Retrieve a single rule by ID
   * @param {string} id
   */
  async getRuleById(id) {
    const response = await api.get(`/rules/${id}`);
    return response.data;
  },

  /**
   * Create a new legal rule (admin only)
   * @param {Object} ruleData
   */
  async createRule(ruleData) {
    const response = await api.post("/rules", ruleData);
    return response.data;
  },

  /**
   * Update an existing rule (admin only)
   * @param {string} id
   * @param {Object} updateData
   */
  async updateRule(id, updateData) {
    const response = await api.put(`/rules/${id}`, updateData);
    return response.data;
  },

  /**
   * Toggle rule active status (admin only)
   * @param {string} id
   */
  async toggleRuleStatus(id) {
    const response = await api.patch(`/rules/${id}/status`);
    return response.data;
  },

  /**
   * Safely delete or deactivate a rule (admin only)
   * @param {string} id
   */
  async deleteRule(id) {
    const response = await api.delete(`/rules/${id}`);
    return response.data;
  },
};

export default ruleService;
