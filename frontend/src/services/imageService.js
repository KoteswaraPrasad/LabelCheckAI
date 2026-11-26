import api from "./api";

export const imageService = {
  async uploadAssessmentImages(assessmentId, files, onUploadProgress) {
    const formData = new FormData();
    for (let i = 0; i < files.length; i++) {
      formData.append("images", files[i]);
    }

    const response = await api.post(`/images/${assessmentId}`, formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
      onUploadProgress,
    });
    return response.data;
  },

  async getAssessmentImages(assessmentId) {
    const response = await api.get(`/images/${assessmentId}`);
    return response.data;
  },

  async deleteAssessmentImage(assessmentId, imageId) {
    const response = await api.delete(`/images/${assessmentId}/${imageId}`);
    return response.data;
  },
};

export default imageService;

