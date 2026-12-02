import nodemailer from "nodemailer";

/**
 * Escapes HTML characters for safe email template rendering
 */
const escapeHtml = (value) => {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
};

/**
 * Builds a configured Nodemailer transporter from environment variables
 */
const createTransporter = () => {
  const host = process.env.SMTP_HOST?.trim();
  const service = process.env.SMTP_SERVICE?.trim();
  const user = process.env.SMTP_USER?.trim();
  const rawPass = process.env.SMTP_PASS || "";
  const isGmail =
    (host && host.toLowerCase().includes("gmail")) ||
    (service && service.toLowerCase() === "gmail");
  const pass = isGmail ? rawPass.replace(/\s+/g, "") : rawPass.trim();
  const port = Number(process.env.SMTP_PORT) || 587;
  const secure = process.env.SMTP_SECURE === "true" || port === 465;

  if (!user || !pass || (!host && !service)) {
    const error = new Error(
      "Email service is not configured. Set SMTP_HOST (or SMTP_SERVICE), SMTP_USER, and SMTP_PASS in backend/.env."
    );
    error.statusCode = 503;
    throw error;
  }

  const transportConfig = service
    ? { service, auth: { user, pass } }
    : { host, port, secure, auth: { user, pass } };

  return nodemailer.createTransport(transportConfig);
};

/**
 * Sends a compliance assessment report email with the generated PDF attached
 */
export const sendAssessmentReportEmail = async ({
  to,
  recipientName,
  reportData,
  pdfBuffer,
  filename,
}) => {
  if (!to) {
    const error = new Error("No recipient email address found for your account.");
    error.statusCode = 400;
    throw error;
  }

  const transporter = createTransporter();

  const { reportMetadata, product, compliance } = reportData;
  const smtpUser = process.env.SMTP_USER?.trim();
  const configuredFrom = process.env.EMAIL_FROM?.trim();
  const fromAddress =
    configuredFrom && !configuredFrom.includes("example.com")
      ? configuredFrom
      : `"LabelCheckAI" <${smtpUser}>`;

  const verdictLabel =
    compliance.overallStatus === "compliant"
      ? "Compliant"
      : compliance.overallStatus === "non_compliant"
      ? "Non-Compliant (Action Required)"
      : compliance.overallStatus === "requires_review"
      ? "Requires Manual Review"
      : "Preliminary (In Progress)";

  const productName = escapeHtml(product?.productName || "Packaged Product");
  const safeRef = escapeHtml(reportMetadata.reportReference);
  const safeRecipient = escapeHtml(recipientName || "there");

  const html = `
    <div style="font-family: Arial, Helvetica, sans-serif; color: #1e293b; max-width: 580px; line-height: 1.6; font-size: 14px;">
      <p>Hi ${safeRecipient},</p>
      <p>Your LabelCheckAI compliance assessment report for <strong>${productName}</strong> (${safeRef}) is attached as a PDF.</p>
      <p style="margin: 14px 0; padding: 12px 14px; background-color: #f8fafc; border-left: 3px solid #0f766e;">
        <strong>Status:</strong> ${escapeHtml(verdictLabel)}<br />
        <strong>Compliance Rate:</strong> ${compliance.complianceRate}%<br />
        <strong>Summary:</strong> ${compliance.statistics.passed} Passed, ${compliance.statistics.needsAttention} Needs Attention, ${compliance.statistics.manualReview} Manual Review
      </p>
      <p style="font-size: 13px; color: #475569;">
        Please review the attached file (<code>${escapeHtml(filename)}</code>) for full rule citations and extracted label declarations.
      </p>
      <p style="margin-top: 20px; font-size: 13px; color: #64748b;">
        Regards,<br />
        LabelCheckAI
      </p>
    </div>
  `;

  const text = [
    `Hi ${recipientName || "there"},`,
    ``,
    `Your LabelCheckAI compliance assessment report for ${product?.productName || "Packaged Product"} (${reportMetadata.reportReference}) is attached as a PDF.`,
    ``,
    `Status: ${verdictLabel}`,
    `Compliance Rate: ${compliance.complianceRate}%`,
    `Summary: ${compliance.statistics.passed} Passed, ${compliance.statistics.needsAttention} Needs Attention, ${compliance.statistics.manualReview} Manual Review`,
    ``,
    `Attached file: ${filename}`,
    ``,
    `Regards,`,
    `LabelCheckAI`,
  ].join("\n");

  try {
    const info = await transporter.sendMail({
      from: fromAddress,
      replyTo: smtpUser,
      to,
      subject: `Assessment Report ${reportMetadata.reportReference} - ${product?.productName || "Product"}`,
      text,
      html,
      attachments: [
        {
          filename,
          content: pdfBuffer,
          contentType: "application/pdf",
        },
      ],
    });

    return info;
  } catch (err) {
    if (err.code === "EAUTH" || err.responseCode === 535) {
      const authError = new Error(
        "SMTP login rejected (535). Verify that SMTP_USER is the exact Gmail address that generated the 16-character Google App Password (do not use your normal Gmail password), then restart the backend."
      );
      authError.statusCode = 502;
      throw authError;
    }
    throw err;
  }
};

export default {
  sendAssessmentReportEmail,
};
