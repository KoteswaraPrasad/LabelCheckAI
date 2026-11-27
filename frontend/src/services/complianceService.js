import api from "./api";

export const complianceService = {
  /**
   * Trigger compliance evaluation for an assessment that is ready for validation
   * @param {string} assessmentId
   */
  async evaluateCompliance(assessmentId) {
    const response = await api.post(`/compliance/${assessmentId}`);
    return response.data;
  },

  /**
   * Retrieve saved compliance results for an assessment
   * @param {string} assessmentId
   */
  async getComplianceResults(assessmentId) {
    const response = await api.get(`/compliance/${assessmentId}`);
    return response.data;
  },
};

export default complianceService;
