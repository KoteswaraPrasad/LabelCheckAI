import api from "./api";

export const extractionReviewService = {
  /**
   * Retrieve extraction results and review/correction metadata
   * @param {string} assessmentId
   */
  async getReviewedExtraction(assessmentId) {
    const response = await api.get(`/extractions/${assessmentId}`);
    return response.data;
  },

  /**
   * Safely update extracted fields with audit tracking
   * @param {string} assessmentId
   * @param {Array<{ fieldName: string, value: any, editReason?: string }>} fields
   */
  async updateExtractedFields(assessmentId, fields) {
    const response = await api.patch(`/extractions/${assessmentId}`, { fields });
    return response.data;
  },

  /**
   * Approve extraction results and advance assessment to ready_for_validation
   * @param {string} assessmentId
   * @param {string|null} [reviewNotes]
   */
  async approveExtraction(assessmentId, reviewNotes = null) {
    const payload = {};
    if (reviewNotes && typeof reviewNotes === "string" && reviewNotes.trim()) {
      payload.reviewNotes = reviewNotes.trim();
    }
    const response = await api.post(`/extractions/${assessmentId}/approve`, payload);
    return response.data;
  },
};

export default extractionReviewService;
