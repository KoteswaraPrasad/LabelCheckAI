import api from "./api";

export const assessmentService = {
  async getAssessments(params = {}) {
    const response = await api.get("/assessments", { params });
    return response.data;
  },

  async getAssessmentById(id) {
    const response = await api.get(`/assessments/${id}`);
    return response.data;
  },

  async createAssessment(assessmentData) {
    const response = await api.post("/assessments", assessmentData);
    return response.data;
  },

  async updateAssessment(id, updateData) {
    const response = await api.put(`/assessments/${id}`, updateData);
    return response.data;
  },

  async deleteAssessment(id) {
    const response = await api.delete(`/assessments/${id}`);
    return response.data;
  },
};

export default assessmentService;

