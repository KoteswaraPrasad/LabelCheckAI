import {
  buildReportData,
  generatePdfStream,
  generatePdfBuffer,
} from "../services/reportService.js";
import { sendAssessmentReportEmail } from "../services/emailService.js";

/**
 * 1. getAssessmentReport
 * Retrieves aggregated report data for a given assessment in structured JSON format.
 * Enforces ownership: only admins and the assessment creator can view the report.
 */
export const getAssessmentReport = async (req, res, next) => {
  try {
    const { assessmentId } = req.params;
    const report = await buildReportData(assessmentId, req.user);

    return res.status(200).json({
      success: true,
      report,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }
    next(error);
  }
};

/**
 * 2. downloadAssessmentPdf
 * Generates and streams an authoritative, downloadable PDF compliance report.
 */
export const downloadAssessmentPdf = async (req, res, next) => {
  try {
    const { assessmentId } = req.params;
    const reportData = await buildReportData(assessmentId, req.user);

    const safeRef =
      reportData.reportMetadata.reportReference || assessmentId.slice(-8);
    const filename = `LabelCheckAI_Assessment_${safeRef}.pdf`;

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);

    await generatePdfStream(reportData, res);
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }
    next(error);
  }
};

/**
 * 3. emailAssessmentReport
 * Generates the assessment PDF report and sends it to the authenticated user's registered email.
 */
export const emailAssessmentReport = async (req, res, next) => {
  try {
    const { assessmentId } = req.params;
    const reportData = await buildReportData(assessmentId, req.user);

    if (!req.user?.email) {
      return res.status(400).json({
        success: false,
        message: "Your account does not have a registered email address.",
      });
    }

    const safeRef =
      reportData.reportMetadata.reportReference || assessmentId.slice(-8);
    const filename = `LabelCheckAI_Assessment_${safeRef}.pdf`;

    const pdfBuffer = await generatePdfBuffer(reportData);

    await sendAssessmentReportEmail({
      to: req.user.email,
      recipientName: req.user.name,
      reportData,
      pdfBuffer,
      filename,
    });

    return res.status(200).json({
      success: true,
      message: `Compliance report sent to ${req.user.email}`,
      recipient: req.user.email,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }
    next(error);
  }
};

export default {
  getAssessmentReport,
  downloadAssessmentPdf,
  emailAssessmentReport,
};
