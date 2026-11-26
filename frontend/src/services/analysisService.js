import api from "./api";

export const analysisService = {
  async triggerAnalysis(assessmentId) {
    const response = await api.post(`/analysis/${assessmentId}`);
    return response.data;
  },

  async getExtraction(assessmentId) {
    const response = await api.get(`/analysis/${assessmentId}`);
    return response.data;
  },
};

export default analysisService;

