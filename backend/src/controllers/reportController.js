import {
  getPersistedReportData,
  buildReportFilename,
  generatePersistedReport,
  listReportsForUser,
  generatePdfStream,
  generatePdfBuffer,
} from "../services/reportService.js";
import { sendAssessmentReportEmail } from "../services/emailService.js";
import { notifyUniqueRecipients } from "../services/notificationService.js";

/**
 * 0a. listReports
 * Lists accessible assessments and their official/preliminary report status.
 */
export const listReports = async (req, res, next) => {
  try {
    const result = await listReportsForUser(req.user, req.query);
    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * 0b. generateReport
 * Generates and persists a Report record for a compliance-completed assessment.
 */
export const generateReport = async (req, res, next) => {
  try {
    const { assessmentId, reportType = "compliance_summary" } = req.body;
    const { report, reportData } = await generatePersistedReport(
      assessmentId,
      req.user,
      reportType
    );

    await notifyUniqueRecipients(
      [req.user._id, reportData?.assessment?.createdBy?._id || reportData?.assessment?.createdBy],
      () => ({
        actor: req.user._id,
        type: "REPORT_GENERATED",
        severity: "success",
        title: "Compliance Report Generated",
        message: `${reportData?.product?.productName || "Assessment"} report (${reportData?.reportMetadata?.reportReference || reportType}) is ready to view and download.`,
        resourceType: "Report",
        resourceId: report?._id || assessmentId,
        link: `/assessments/${assessmentId}/report`,
        dedupeKey: `report_generated:${report?._id || assessmentId}:${report?.generatedAt ? new Date(report.generatedAt).getTime() : Date.now()}`,
      })
    );

    return res.status(201).json({
      success: true,
      message: "Official compliance report generated successfully.",
      report,
      reportData,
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
 * 1. getAssessmentReport
 * Retrieves aggregated report data for a given assessment in structured JSON format.
 * Enforces ownership: only admins and the assessment creator can view the report.
 */
export const getAssessmentReport = async (req, res, next) => {
  try {
    const { assessmentId } = req.params;
    const report = await getPersistedReportData(
      assessmentId,
      req.user,
      req.query.reportType || null
    );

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
 * Generates and streams an authoritative, downloadable PDF from the persisted report snapshot.
 */
export const downloadAssessmentPdf = async (req, res, next) => {
  try {
    const { assessmentId } = req.params;
    const reportData = await getPersistedReportData(
      assessmentId,
      req.user,
      req.query.reportType || null
    );

    const filename = buildReportFilename(reportData, assessmentId);
    const disposition =
      req.query.disposition === "inline" ? "inline" : "attachment";

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `${disposition}; filename="${filename}"`);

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
 * Generates the assessment PDF report from its persisted snapshot and emails it to the user.
 */
export const emailAssessmentReport = async (req, res, next) => {
  try {
    const { assessmentId } = req.params;
    const reportData = await getPersistedReportData(
      assessmentId,
      req.user,
      req.query.reportType || null
    );

    if (!req.user?.email) {
      return res.status(400).json({
        success: false,
        message: "Your account does not have a registered email address.",
      });
    }

    const filename = buildReportFilename(reportData, assessmentId);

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
  listReports,
  generateReport,
  getAssessmentReport,
  downloadAssessmentPdf,
  emailAssessmentReport,
};
