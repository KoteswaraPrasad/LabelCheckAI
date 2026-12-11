import api from "./api";

const extractFilenameFromDisposition = (disposition, assessmentId) => {
  if (disposition && disposition.includes("filename=")) {
    const match = disposition.match(/filename="?([^"]+)"?/);
    if (match && match[1]) {
      return match[1];
    }
  }
  return `LabelCheckAI_Assessment_${String(assessmentId || "").slice(-8)}.pdf`;
};

const parseBlobErrorMessage = async (error) => {
  const blobData = error?.data || error?.response?.data;
  if (blobData instanceof Blob) {
    try {
      const text = await blobData.text();
      const parsed = JSON.parse(text);
      if (parsed?.message) {
        return parsed.message;
      }
    } catch {
      // Fallback to original error message if blob is not JSON
    }
  }
  return error?.message || "Failed to retrieve PDF report.";
};

export const reportService = {
  /**
   * List accessible assessments and their generated/preliminary report statuses
   */
  async listReports(params = {}) {
    const response = await api.get("/reports", { params });
    return response.data;
  },

  /**
   * Generate and persist an official Report document for a compliance-completed assessment
   */
  async generateReport(assessmentId, reportType = "compliance_summary") {
    const response = await api.post("/reports", { assessmentId, reportType });
    return response.data;
  },

  /**
   * Fetch structured assessment report data
   */
  async getAssessmentReport(assessmentId) {
    const response = await api.get(`/reports/${assessmentId}`);
    return response.data;
  },

  /**
   * Fetch authenticated PDF blob for inline viewing or download
   */
  async fetchAssessmentPdfBlob(assessmentId, disposition = "attachment") {
    try {
      const response = await api.get(`/reports/${assessmentId}/pdf`, {
        params: { disposition },
        responseType: "blob",
      });

      const filename = extractFilenameFromDisposition(
        response.headers["content-disposition"],
        assessmentId
      );

      const blob = new Blob([response.data], { type: "application/pdf" });
      if (!blob.size) {
        throw new Error("Generated PDF report is empty or unavailable.");
      }

      return { blob, filename };
    } catch (error) {
      const message = await parseBlobErrorMessage(error);
      const formatted = new Error(message);
      formatted.status = error?.status || error?.response?.status;
      throw formatted;
    }
  },

  /**
   * Download authoritative assessment PDF report as a binary file
   */
  async downloadAssessmentPdf(assessmentId, customFilename) {
    const { blob, filename } = await this.fetchAssessmentPdfBlob(
      assessmentId,
      "attachment"
    );
    const resolvedFilename = customFilename || filename;

    const downloadUrl = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = downloadUrl;
    link.download = resolvedFilename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(downloadUrl);

    return resolvedFilename;
  },

  /**
   * Send the assessment PDF report to the authenticated user's registered email
   */
  async sendAssessmentReportEmail(assessmentId) {
    const response = await api.post(`/reports/${assessmentId}/email`);
    return response.data;
  },
};

export default reportService;
