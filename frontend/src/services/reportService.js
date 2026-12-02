import api from "./api";

export const reportService = {
  /**
   * Fetch structured assessment report data
   * @param {string} assessmentId
   * @returns {Promise<Object>}
   */
  async getAssessmentReport(assessmentId) {
    const response = await api.get(`/reports/${assessmentId}`);
    return response.data;
  },

  /**
   * Download authoritative assessment PDF report as a binary blob
   * @param {string} assessmentId
   * @param {string} [customFilename]
   * @returns {Promise<void>}
   */
  async downloadAssessmentPdf(assessmentId, customFilename) {
    const response = await api.get(`/reports/${assessmentId}/pdf`, {
      responseType: "blob",
    });

    // Extract filename from Content-Disposition header if available
    let filename = customFilename;
    if (!filename) {
      const disposition = response.headers["content-disposition"];
      if (disposition && disposition.includes("filename=")) {
        const match = disposition.match(/filename="?([^"]+)"?/);
        if (match && match[1]) {
          filename = match[1];
        }
      }
    }

    if (!filename) {
      filename = `LabelCheckAI_Assessment_${assessmentId.slice(-8)}.pdf`;
    }

    // Create a Blob download link and trigger download
    const blob = new Blob([response.data], { type: "application/pdf" });
    const downloadUrl = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = downloadUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(downloadUrl);
  },

  /**
   * Send the assessment PDF report to the authenticated user's registered email
   * @param {string} assessmentId
   * @returns {Promise<Object>}
   */
  async sendAssessmentReportEmail(assessmentId) {
    const response = await api.post(`/reports/${assessmentId}/email`);
    return response.data;
  },
};

export default reportService;
