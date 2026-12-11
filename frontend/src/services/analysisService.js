import api from "./api";

export const ANALYSIS_REQUEST_TIMEOUT_MS = 615000;

export const analysisService = {
  async triggerAnalysis(assessmentId) {
    const response = await api.post(`/analysis/${assessmentId}`, {}, {
      timeout: ANALYSIS_REQUEST_TIMEOUT_MS,
    });
    return response.data;
  },

  async getExtraction(assessmentId) {
    const response = await api.get(`/analysis/${assessmentId}`);
    return response.data;
  },
};

export default analysisService;

