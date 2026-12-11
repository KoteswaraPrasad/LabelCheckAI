import { PassThrough } from "stream";
import mongoose from "mongoose";
import axios from "axios";
import PDFDocument from "pdfkit";
import Assessment from "../models/Assessment.js";
import ExtractionResult from "../models/ExtractionResult.js";
import ComplianceResult from "../models/ComplianceResult.js";
import Report from "../models/Report.js";

const FIELD_CATEGORIES = {
  identification: [
    "brand",
    "productName",
    "commodityName",
    "manufacturer",
    "manufacturerDetails",
    "manufacturerAddress",
    "packer",
    "packerDetails",
    "importer",
    "importerDetails",
    "genericName",
  ],
  declarations: [
    "netQuantity",
    "mrp",
    "manufactureDate",
    "mfgDate",
    "dateOfManufacture",
    "expiryDate",
    "bestBefore",
    "countryOfOrigin",
    "consumerCare",
    "consumerCareDetails",
    "batchNumber",
    "batchNo",
    "lotNumber",
    "unitSalePrice",
  ],
};

/**
 * Categorizes an extracted field into logical groupings
 */
const getFieldCategory = (fieldName) => {
  const lower = fieldName.toLowerCase();
  if (FIELD_CATEGORIES.identification.some((f) => f.toLowerCase() === lower)) {
    return "identification";
  }
  if (FIELD_CATEGORIES.declarations.some((f) => f.toLowerCase() === lower)) {
    return "declarations";
  }
  return "other";
};

/**
 * Formats camelCase or snake_case keys into human-readable Title Case labels
 */
const formatFieldLabel = (key) => {
  if (!key) return "—";
  return String(key)
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (c) => c.toUpperCase());
};

/**
 * Formats extracted field values cleanly for display & PDF rendering
 */
const formatFieldValue = (val) => {
  if (val === null || val === undefined || val === "") return "Not detected";
  if (typeof val === "object") {
    if (val.value !== undefined) {
      return val.unit ? `${val.value} ${val.unit}` : String(val.value);
    }
    return Object.entries(val)
      .filter(([, v]) => v !== null && v !== undefined && v !== "")
      .map(([k, v]) => `${formatFieldLabel(k)}: ${v}`)
      .join(", ") || "—";
  }
  return String(val);
};

/**
 * Converts Cloudinary URLs to PDFKit-compatible JPEG format when needed
 */
const toPdfCompatibleImageUrl = (url) => {
  if (!url || typeof url !== "string") return url;
  if (url.includes("res.cloudinary.com") && url.includes("/image/upload/")) {
    // Request compressed JPEG up to 900px wide so WEBP/HEIC/large originals work in PDFKit
    return url.replace("/image/upload/", "/image/upload/f_jpg,q_85,w_900/");
  }
  return url;
};

/**
 * Checks whether a Buffer starts with JPEG or PNG magic bytes (supported by PDFKit)
 */
const isSupportedPdfImageBuffer = (buf) => {
  if (!Buffer.isBuffer(buf) || buf.length < 8) return false;
  const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isPng =
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47;
  return isJpeg || isPng;
};

const isLoopbackUrl = (targetUrl) => {
  try {
    const hostname = new URL(targetUrl).hostname.toLowerCase();
    return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1" || hostname === "[::1]";
  } catch {
    return false;
  }
};

/**
 * Concurrently downloads remote packaging image buffers for PDF embedding
 */
const fetchEmbeddedImages = async (images = []) => {
  if (!Array.isArray(images) || images.length === 0) return [];

  const results = await Promise.allSettled(
    images.map(async (img) => {
      const targetUrl = toPdfCompatibleImageUrl(img.imageUrl);
      const response = await axios.get(targetUrl, {
        responseType: "arraybuffer",
        timeout: 10000,
        maxContentLength: 8 * 1024 * 1024,
        ...(isLoopbackUrl(targetUrl) ? { proxy: false } : {}),
      });

      const buffer = Buffer.from(response.data);
      if (!isSupportedPdfImageBuffer(buffer)) {
        return { ...img, buffer: null };
      }
      return { ...img, buffer };
    })
  );

  return results.map((res, idx) => {
    if (res.status === "fulfilled") {
      return res.value;
    }
    return { ...images[idx], buffer: null };
  });
};

/**
 * Assembles all authoritative assessment, product, extraction, and compliance data
 * for an assessment report, enforcing ownership and access control.
 */
export const buildReportData = async (assessmentId, user) => {
  if (!assessmentId || !mongoose.isValidObjectId(assessmentId)) {
    const error = new Error("Invalid assessment ID.");
    error.statusCode = 400;
    throw error;
  }

  const assessment = await Assessment.findById(assessmentId)
    .populate("product")
    .populate("images")
    .populate("createdBy", "name email")
    .lean();

  if (!assessment) {
    const error = new Error("Assessment not found.");
    error.statusCode = 404;
    throw error;
  }

  // Authorization check
  if (
    user.role !== "admin" &&
    assessment.createdBy?._id?.toString() !== user._id.toString()
  ) {
    const error = new Error("You do not have permission to view this report.");
    error.statusCode = 403;
    throw error;
  }

  // Retrieve extraction data
  const extraction = await ExtractionResult.findOne({ assessment: assessment._id })
    .populate("reviewedBy", "name email")
    .lean();

  // Retrieve compliance results
  const complianceResults = await ComplianceResult.find({ assessment: assessment._id })
    .populate("rule", "ruleCode title legalReference severity ruleType fieldToCheck requiresPhysicalVerification")
    .sort({ createdAt: 1 })
    .lean();

  // Compute compliance statistics
  const statistics = {
    total: complianceResults.length,
    passed: complianceResults.filter((r) => r.status === "passed").length,
    needsAttention: complianceResults.filter((r) => r.status === "needs_attention").length,
    manualReview: complianceResults.filter((r) => r.status === "manual_review").length,
    notApplicable: complianceResults.filter((r) => r.status === "not_applicable").length,
    skipped: complianceResults.filter((r) => r.status === "skipped").length,
  };

  const applicableRules = statistics.passed + statistics.needsAttention + statistics.manualReview;
  const complianceRate =
    applicableRules > 0
      ? Math.round((statistics.passed / applicableRules) * 100)
      : 0;

  let overallStatus = "pending";
  if (complianceResults.length > 0) {
    if (statistics.needsAttention > 0) {
      overallStatus = "non_compliant";
    } else if (statistics.manualReview > 0 || applicableRules === 0) {
      overallStatus = "requires_review";
    } else {
      overallStatus = "compliant";
    }
  }

  // Check report stage / finality
  const isFinalReport = ["validation_completed", "manual_review"].includes(
    assessment.assessmentStatus
  );
  const reportType = isFinalReport ? "FINAL" : "PRELIMINARY";

  // Organize extracted fields into structured groups
  const groupedExtractions = {
    identification: [],
    declarations: [],
    other: [],
  };

  if (extraction?.extractedFields && Array.isArray(extraction.extractedFields)) {
    extraction.extractedFields.forEach((field) => {
      const groupKey = getFieldCategory(field.fieldName);
      groupedExtractions[groupKey].push({
        fieldName: field.fieldName,
        value: field.value,
        originalValue: field.originalValue ?? null,
        confidence:
          field.confidence !== null && field.confidence !== undefined
            ? field.confidence
            : null,
        isCorrected: Boolean(field.isCorrected),
        editReason: field.editReason || null,
        correctedAt: field.correctedAt || null,
      });
    });
  }

  // Prepare normalized compliance findings using immutable snapshots
  const normalizedFindings = complianceResults.map((r) => {
    const snapshot = r.ruleSnapshot || {};
    const liveRule = r.rule || {};

    return {
      _id: r._id,
      ruleCode: snapshot.ruleCode || liveRule.ruleCode || "RULE",
      title: snapshot.title || liveRule.title || "Statutory Requirement",
      legalReference:
        snapshot.legalReference ||
        liveRule.legalReference ||
        "Legal Metrology (Packaged Commodities) Rules, 2011",
      severity: snapshot.severity || liveRule.severity || "mandatory",
      ruleType: snapshot.ruleType || liveRule.ruleType || "presence",
      fieldToCheck: snapshot.fieldToCheck || liveRule.fieldToCheck || "",
      requiresPhysicalVerification: Boolean(liveRule.requiresPhysicalVerification),
      status: r.status,
      finding: r.finding,
      evidence: r.evidence || null,
      recommendation: r.recommendation || null,
      confidence: r.confidence ?? null,
      checkedAt: r.checkedAt || r.createdAt,
    };
  });

  const latestCheckedAt =
    normalizedFindings.length > 0
      ? normalizedFindings.reduce((latest, item) => {
          const ts = item.checkedAt ? new Date(item.checkedAt).getTime() : 0;
          return ts > latest ? ts : latest;
        }, 0)
      : null;

  return {
    reportMetadata: {
      reportReference: `LCA-RPT-${assessment._id.toString().slice(-8).toUpperCase()}`,
      assessmentId: assessment._id,
      generatedAt: new Date().toISOString(),
      jurisdiction: "India — Legal Metrology (Packaged Commodities) Rules, 2011",
      reportType,
      isFinalReport,
      overallStatus,
      complianceRate,
    },
    assessment: {
      _id: assessment._id,
      status: assessment.assessmentStatus,
      createdAt: assessment.createdAt,
      updatedAt: assessment.updatedAt,
      completedAt: assessment.completedAt,
      notes: assessment.notes,
      createdBy: assessment.createdBy,
    },
    product: assessment.product || {
      productName: "Unspecified Product",
      brand: "—",
      category: "other",
      barcode: "—",
    },
    images: (assessment.images || []).map((img) => ({
      _id: img._id,
      imageUrl: img.imageUrl,
      originalName: img.originalName,
      size: img.size,
    })),
    extraction: {
      processingStatus: extraction?.processingStatus || "pending",
      modelVersion: extraction?.modelVersion || "1.0",
      extractedAt: extraction?.extractedAt || null,
      reviewedBy: extraction?.reviewedBy || null,
      reviewedAt: extraction?.reviewedAt || null,
      reviewNotes: extraction?.reviewNotes || null,
      warnings: extraction?.warnings || [],
      fields: groupedExtractions,
      totalFields: extraction?.extractedFields?.length || 0,
    },
    compliance: {
      overallStatus,
      complianceRate,
      checkedAt: latestCheckedAt ? new Date(latestCheckedAt).toISOString() : null,
      statistics,
      findings: normalizedFindings,
    },
  };
};

/**
 * Generates an executive, multi-page PDF compliance report using PDFKit,
 * including embedded packaging photographs, dynamic wrapping tables,
 * grouped OCR declarations, and statutory audit metadata.
 */
export const generatePdfStream = async (reportData, outputStream) => {
  // Fetch remote image buffers before creating the PDF stream
  const embeddedImages = await fetchEmbeddedImages(reportData.images);

  const doc = new PDFDocument({
    size: "A4",
    margin: 40,
    bufferPages: true,
    info: {
      Title: `LabelCheckAI Report - ${reportData.reportMetadata.reportReference}`,
      Author: "LabelCheckAI Regulatory Platform",
      Subject: "Product Label Statutory Metrology Compliance Audit",
    },
  });

  doc.pipe(outputStream);

  const PAGE_LEFT = 40;
  const PAGE_WIDTH = 515;
  const PAGE_BOTTOM_LIMIT = 765;

  const colors = {
    primary: "#0f766e",
    primaryLight: "#f0fdfa",
    primaryBorder: "#99f6e4",
    primaryDark: "#042f2e",
    slate900: "#0f172a",
    slate700: "#334155",
    slate500: "#64748b",
    slate400: "#94a3b8",
    slate200: "#e2e8f0",
    slate100: "#f1f5f9",
    slate50: "#f8fafc",
    emerald: "#047857",
    emeraldBg: "#ecfdf5",
    emeraldBorder: "#a7f3d0",
    rose: "#be123c",
    roseBg: "#fff1f2",
    roseBorder: "#fecdd3",
    amber: "#b45309",
    amberBg: "#fffbeb",
    amberBorder: "#fde68a",
  };

  const { reportMetadata, assessment, product, extraction, compliance } = reportData;

  let y = 40;

  const ensureSpace = (requiredHeight) => {
    if (y + requiredHeight > PAGE_BOTTOM_LIMIT) {
      doc.addPage();
      y = 45;
      return true;
    }
    return false;
  };

  const drawSectionHeading = (num, title, subtitle) => {
    ensureSpace(44);
    doc
      .rect(PAGE_LEFT, y, 4, 16)
      .fill(colors.primary);

    doc
      .font("Helvetica-Bold")
      .fontSize(11.5)
      .fillColor(colors.slate900)
      .text(`${num}. ${title}`, PAGE_LEFT + 10, y + 1);

    if (subtitle) {
      doc
        .font("Helvetica")
        .fontSize(8)
        .fillColor(colors.slate500)
        .text(subtitle, PAGE_LEFT + 10, y + 15);
      y += 30;
    } else {
      y += 22;
    }

    doc
      .moveTo(PAGE_LEFT, y)
      .lineTo(PAGE_LEFT + PAGE_WIDTH, y)
      .lineWidth(0.5)
      .strokeColor(colors.slate200)
      .stroke();

    y += 10;
  };

  // =========================================================================
  // HEADER BANNER
  // =========================================================================
  doc.roundedRect(PAGE_LEFT, y, PAGE_WIDTH, 66, 6).fill(colors.primaryDark);

  doc
    .fillColor("#ffffff")
    .font("Helvetica-Bold")
    .fontSize(17)
    .text("LabelCheckAI", PAGE_LEFT + 16, y + 14);

  doc
    .font("Helvetica")
    .fontSize(8.5)
    .fillColor("#5eead4")
    .text(
      "Legal Metrology (Packaged Commodities) Rules, 2011 • Automated Regulatory Audit",
      PAGE_LEFT + 16,
      y + 36
    );

  // Report type pill on top right
  const badgeColor = reportMetadata.isFinalReport ? "#0f766e" : "#b45309";
  doc
    .roundedRect(PAGE_LEFT + PAGE_WIDTH - 122, y + 12, 106, 17, 4)
    .fill(badgeColor);
  doc
    .font("Helvetica-Bold")
    .fontSize(7.5)
    .fillColor("#ffffff")
    .text(`${reportMetadata.reportType} REPORT`, PAGE_LEFT + PAGE_WIDTH - 122, y + 16.5, {
      align: "center",
      width: 106,
    });

  doc
    .font("Helvetica")
    .fontSize(7.5)
    .fillColor("#cbd5e1")
    .text(`Ref: ${reportMetadata.reportReference}`, PAGE_LEFT + PAGE_WIDTH - 170, y + 34, {
      align: "right",
      width: 154,
    })
    .text(
      `Issued: ${new Date(reportMetadata.generatedAt).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      })}`,
      PAGE_LEFT + PAGE_WIDTH - 170,
      y + 46,
      { align: "right", width: 154 }
    );

  y += 80;

  // Report Title
  doc
    .font("Helvetica-Bold")
    .fontSize(15)
    .fillColor(colors.slate900)
    .text("Product Label Compliance Assessment Report", PAGE_LEFT, y);

  y += 22;

  // =========================================================================
  // OVERALL VERDICT & SUMMARY STRIP
  // =========================================================================
  const verdictStyle =
    compliance.overallStatus === "compliant"
      ? {
          bg: colors.emeraldBg,
          border: colors.emeraldBorder,
          text: colors.emerald,
          title: "COMPLIANT WITH STATUTORY STANDARDS",
          desc: "All applicable Legal Metrology declarations passed automated verification.",
        }
      : compliance.overallStatus === "non_compliant"
      ? {
          bg: colors.roseBg,
          border: colors.roseBorder,
          text: colors.rose,
          title: "NON-COMPLIANT — CORRECTIVE ACTION REQUIRED",
          desc: "One or more statutory rules require packaging label rectification.",
        }
      : compliance.overallStatus === "requires_review"
      ? {
          bg: colors.amberBg,
          border: colors.amberBorder,
          text: colors.amber,
          title: "REQUIRES MANUAL / PHYSICAL INSPECTION",
          desc: "Certain statutory requirements require human or physical lab verification.",
        }
      : {
          bg: colors.slate50,
          border: colors.slate200,
          text: colors.slate700,
          title: "PRELIMINARY ASSESSMENT IN PROGRESS",
          desc: "Final compliance evaluation has not yet been completed for this assessment.",
        };

  doc.roundedRect(PAGE_LEFT, y, PAGE_WIDTH, 42, 5).fillAndStroke(verdictStyle.bg, verdictStyle.border);

  doc
    .font("Helvetica-Bold")
    .fontSize(10.5)
    .fillColor(verdictStyle.text)
    .text(verdictStyle.title, PAGE_LEFT + 14, y + 9, { width: 360 });

  doc
    .font("Helvetica")
    .fontSize(8)
    .fillColor(colors.slate700)
    .text(verdictStyle.desc, PAGE_LEFT + 14, y + 24, { width: 360 });

  doc
    .font("Helvetica-Bold")
    .fontSize(7)
    .fillColor(colors.slate500)
    .text("COMPLIANCE SCORE", PAGE_LEFT + PAGE_WIDTH - 125, y + 8, { align: "right", width: 111 });

  doc
    .font("Helvetica-Bold")
    .fontSize(15)
    .fillColor(verdictStyle.text)
    .text(`${compliance.complianceRate}%`, PAGE_LEFT + PAGE_WIDTH - 125, y + 19, {
      align: "right",
      width: 111,
    });

  y += 50;

  // 5-Card KPI Metrics Strip
  const kpis = [
    { label: "EVALUATED", value: compliance.statistics.total, bg: colors.slate50, border: colors.slate200, text: colors.slate900 },
    { label: "PASSED", value: compliance.statistics.passed, bg: colors.emeraldBg, border: colors.emeraldBorder, text: colors.emerald },
    { label: "NEEDS ATTENTION", value: compliance.statistics.needsAttention, bg: colors.roseBg, border: colors.roseBorder, text: colors.rose },
    { label: "MANUAL REVIEW", value: compliance.statistics.manualReview, bg: colors.amberBg, border: colors.amberBorder, text: colors.amber },
    { label: "N/A OR SKIPPED", value: compliance.statistics.notApplicable + compliance.statistics.skipped, bg: colors.slate50, border: colors.slate200, text: colors.slate500 },
  ];

  const kpiGap = 8;
  const kpiWidth = (PAGE_WIDTH - kpiGap * 4) / 5;

  kpis.forEach((kpi, idx) => {
    const kx = PAGE_LEFT + idx * (kpiWidth + kpiGap);
    doc.roundedRect(kx, y, kpiWidth, 38, 4).fillAndStroke(kpi.bg, kpi.border);
    doc
      .font("Helvetica-Bold")
      .fontSize(6.5)
      .fillColor(colors.slate500)
      .text(kpi.label, kx + 8, y + 7, { width: kpiWidth - 16 });
    doc
      .font("Helvetica-Bold")
      .fontSize(13)
      .fillColor(kpi.text)
      .text(String(kpi.value), kx + 8, y + 18, { width: kpiWidth - 16 });
  });

  y += 52;

  // =========================================================================
  // SECTION 1: PRODUCT & ASSESSMENT METADATA
  // =========================================================================
  drawSectionHeading(1, "Product & Assessment Overview");

  const notesHeight = assessment.notes
    ? doc.heightOfString(assessment.notes, { width: PAGE_WIDTH - 28 }) + 24
    : 0;
  const metaBoxHeight = 114 + notesHeight;
  ensureSpace(metaBoxHeight + 10);

  doc.roundedRect(PAGE_LEFT, y, PAGE_WIDTH, metaBoxHeight, 5).fillAndStroke(colors.slate50, colors.slate200);

  const col1 = PAGE_LEFT + 14;
  const col2 = PAGE_LEFT + 190;
  const col3 = PAGE_LEFT + 365;

  doc.font("Helvetica-Bold").fontSize(7).fillColor(colors.slate500);
  doc.text("PRODUCT NAME", col1, y + 10);
  doc.text("BRAND / PACKER", col2, y + 10);
  doc.text("COMMODITY CATEGORY", col3, y + 10);

  doc.font("Helvetica-Bold").fontSize(9.5).fillColor(colors.slate900);
  doc.text(product.productName || "—", col1, y + 21, { width: 165, lineBreak: false, ellipsis: true });
  doc.text(product.brand || "—", col2, y + 21, { width: 165, lineBreak: false, ellipsis: true });
  doc.text((product.category || "other").replace(/_/g, " ").toUpperCase(), col3, y + 21, { width: 140 });

  doc.font("Helvetica-Bold").fontSize(7).fillColor(colors.slate500);
  doc.text("BARCODE / GTIN", col1, y + 45);
  doc.text("ASSESSMENT LIFECYCLE", col2, y + 45);
  doc.text("SUBMITTED BY & DATE", col3, y + 45);

  doc.font("Helvetica").fontSize(8.5).fillColor(colors.slate700);
  doc.text(product.barcode || "None recorded", col1, y + 56, { width: 165 });
  doc.text((assessment.status || "draft").replace(/_/g, " ").toUpperCase(), col2, y + 56, { width: 165 });
  const createdStr = assessment.createdAt
    ? new Date(assessment.createdAt).toLocaleDateString("en-IN")
    : "—";
  doc.text(`${assessment.createdBy?.name || "System"} (${createdStr})`, col3, y + 56, { width: 140 });

  doc.font("Helvetica-Bold").fontSize(7).fillColor(colors.slate500);
  doc.text("REGULATORY JURISDICTION", col1, y + 78);
  doc.font("Helvetica").fontSize(8).fillColor(colors.slate700);
  doc.text(
    reportMetadata.jurisdiction || "India — Legal Metrology (Packaged Commodities) Rules, 2011",
    col1,
    y + 89,
    { width: PAGE_WIDTH - 28 }
  );

  if (assessment.notes) {
    doc.font("Helvetica-Bold").fontSize(7).fillColor(colors.slate500);
    doc.text("ASSESSMENT NOTES", col1, y + 108);
    doc.font("Helvetica").fontSize(8).fillColor(colors.slate700);
    doc.text(assessment.notes, col1, y + 119, { width: PAGE_WIDTH - 28 });
  }

  y += metaBoxHeight + 16;

  // =========================================================================
  // SECTION 2: UPLOADED PACKAGING PHOTOGRAPHS
  // =========================================================================
  drawSectionHeading(
    2,
    "Packaging Documentation & Uploaded Photographs",
    `${embeddedImages.length} label image(s) inspected for statutory compliance`
  );

  if (embeddedImages.length === 0) {
    ensureSpace(34);
    doc
      .roundedRect(PAGE_LEFT, y, PAGE_WIDTH, 28, 4)
      .fillAndStroke(colors.slate50, colors.slate200);
    doc
      .font("Helvetica")
      .fontSize(8.5)
      .fillColor(colors.slate500)
      .text("No packaging photographs were attached to this assessment.", PAGE_LEFT + 14, y + 9);
    y += 40;
  } else {
    // 2 images per row in clean gallery cards
    const imgGap = 15;
    const cardWidth = (PAGE_WIDTH - imgGap) / 2;
    const imgAreaHeight = 140;
    const cardHeight = imgAreaHeight + 28;

    for (let i = 0; i < embeddedImages.length; i += 2) {
      ensureSpace(cardHeight + 10);
      const rowItems = embeddedImages.slice(i, i + 2);

      rowItems.forEach((imgItem, colIdx) => {
        const cx = PAGE_LEFT + colIdx * (cardWidth + imgGap);
        doc.roundedRect(cx, y, cardWidth, cardHeight, 5).fillAndStroke("#ffffff", colors.slate200);

        // Subtle inner backdrop for image
        doc.rect(cx + 6, y + 6, cardWidth - 12, imgAreaHeight - 8).fill(colors.slate50);

        if (imgItem.buffer) {
          try {
            doc.image(imgItem.buffer, cx + 10, y + 10, {
              fit: [cardWidth - 20, imgAreaHeight - 16],
              align: "center",
              valign: "center",
            });
          } catch {
            doc
              .font("Helvetica")
              .fontSize(8)
              .fillColor(colors.slate400)
              .text("Image format could not be rendered", cx + 12, y + 66, {
                align: "center",
                width: cardWidth - 24,
              });
          }
        } else {
          doc
            .font("Helvetica")
            .fontSize(8)
            .fillColor(colors.slate400)
            .text("Image preview unavailable in offline PDF stream", cx + 12, y + 66, {
              align: "center",
              width: cardWidth - 24,
            });
        }

        // Caption strip
        doc
          .font("Helvetica-Bold")
          .fontSize(7.5)
          .fillColor(colors.slate700)
          .text(
            `Photo #${i + colIdx + 1} • ${imgItem.originalName || "Packaging Angle"}`,
            cx + 10,
            y + imgAreaHeight + 6,
            { width: cardWidth - 20, lineBreak: false, ellipsis: true }
          );
      });

      y += cardHeight + 12;
    }
    y += 4;
  }

  // =========================================================================
  // SECTION 3: DETAILED STATUTORY COMPLIANCE FINDINGS
  // =========================================================================
  drawSectionHeading(
    3,
    "Detailed Statutory Compliance Findings",
    "Evaluated using immutable historical rule snapshots under Legal Metrology Rules, 2011"
  );

  if (!compliance.findings || compliance.findings.length === 0) {
    ensureSpace(34);
    doc
      .roundedRect(PAGE_LEFT, y, PAGE_WIDTH, 28, 4)
      .fillAndStroke(colors.slate50, colors.slate200);
    doc
      .font("Helvetica")
      .fontSize(8.5)
      .fillColor(colors.slate500)
      .text("Compliance evaluation has not yet been executed for this assessment.", PAGE_LEFT + 14, y + 9);
    y += 40;
  } else {
    compliance.findings.forEach((finding) => {
      const statusBadge =
        finding.status === "passed"
          ? { fg: colors.emerald, bg: colors.emeraldBg, border: colors.emeraldBorder, label: "PASSED" }
          : finding.status === "needs_attention"
          ? { fg: colors.rose, bg: colors.roseBg, border: colors.roseBorder, label: "NEEDS ATTENTION" }
          : finding.status === "manual_review"
          ? { fg: colors.amber, bg: colors.amberBg, border: colors.amberBorder, label: "MANUAL REVIEW" }
          : { fg: colors.slate500, bg: colors.slate100, border: colors.slate200, label: finding.status.replace(/_/g, " ").toUpperCase() };

      const contentWidth = PAGE_WIDTH - 24;
      const titleH = doc.font("Helvetica-Bold").fontSize(9.5).heightOfString(finding.title || "Rule", { width: 310 });
      const refH = doc.font("Helvetica").fontSize(7.5).heightOfString(`Statutory Citation: ${finding.legalReference}`, { width: contentWidth });
      const findingH = doc.font("Helvetica").fontSize(8).heightOfString(finding.finding || "—", { width: contentWidth - 12 });
      const evidenceH = finding.evidence
        ? doc.font("Helvetica").fontSize(7.5).heightOfString(`Evidence Detected: ${finding.evidence}`, { width: contentWidth })
        : 0;
      const recH = finding.recommendation
        ? doc.font("Helvetica").fontSize(7.5).heightOfString(`Corrective Recommendation: ${finding.recommendation}`, { width: contentWidth })
        : 0;
      const physH = finding.requiresPhysicalVerification ? 22 : 0;

      const cardH =
        16 +
        Math.max(16, titleH) +
        4 +
        refH +
        8 +
        findingH +
        14 +
        (evidenceH ? evidenceH + 4 : 0) +
        (recH ? recH + 4 : 0) +
        (physH ? physH + 6 : 0) +
        8;

      ensureSpace(cardH + 8);

      // Card container
      doc.roundedRect(PAGE_LEFT, y, PAGE_WIDTH, cardH, 5).fillAndStroke("#ffffff", colors.slate200);

      // Left accent bar matching status
      doc.rect(PAGE_LEFT, y + 4, 3.5, cardH - 8).fill(statusBadge.fg);

      let cy = y + 10;

      // Rule Code Pill
      doc.roundedRect(PAGE_LEFT + 12, cy, 88, 14, 3).fill(colors.primaryLight);
      doc
        .font("Helvetica-Bold")
        .fontSize(7)
        .fillColor(colors.primary)
        .text(finding.ruleCode, PAGE_LEFT + 15, cy + 3.5, { width: 82, lineBreak: false, ellipsis: true });

      // Rule Title
      doc
        .font("Helvetica-Bold")
        .fontSize(9.5)
        .fillColor(colors.slate900)
        .text(finding.title, PAGE_LEFT + 106, cy + 1, { width: 255 });

      // Status Pill & Severity on right
      doc.roundedRect(PAGE_LEFT + PAGE_WIDTH - 142, cy, 84, 14, 3).fillAndStroke(statusBadge.bg, statusBadge.border);
      doc
        .font("Helvetica-Bold")
        .fontSize(6.8)
        .fillColor(statusBadge.fg)
        .text(statusBadge.label, PAGE_LEFT + PAGE_WIDTH - 142, cy + 3.5, { align: "center", width: 84 });

      doc
        .font("Helvetica-Bold")
        .fontSize(6.8)
        .fillColor(colors.slate500)
        .text(String(finding.severity || "mandatory").toUpperCase(), PAGE_LEFT + PAGE_WIDTH - 54, cy + 3.5, {
          align: "right",
          width: 44,
        });

      cy += Math.max(18, titleH + 4);

      // Statutory Citation
      doc
        .font("Helvetica")
        .fontSize(7.5)
        .fillColor(colors.slate500)
        .text(`Statutory Citation: ${finding.legalReference}`, PAGE_LEFT + 12, cy, { width: contentWidth });

      cy += refH + 6;

      // Finding Explanation Box
      doc.roundedRect(PAGE_LEFT + 12, cy, contentWidth, findingH + 10, 4).fill(colors.slate50);
      doc
        .font("Helvetica")
        .fontSize(8)
        .fillColor(colors.slate700)
        .text(finding.finding || "—", PAGE_LEFT + 18, cy + 5, { width: contentWidth - 12 });

      cy += findingH + 15;

      // Evidence
      if (finding.evidence) {
        doc
          .font("Helvetica-Bold")
          .fontSize(7.5)
          .fillColor(colors.slate700)
          .text(`Evidence Detected: `, PAGE_LEFT + 12, cy, { continued: true })
          .font("Helvetica")
          .fillColor(colors.slate900)
          .text(finding.evidence, { width: contentWidth });
        cy += evidenceH + 4;
      }

      // Recommendation
      if (finding.recommendation) {
        doc
          .font("Helvetica-Bold")
          .fontSize(7.5)
          .fillColor(colors.primary)
          .text(`Corrective Recommendation: `, PAGE_LEFT + 12, cy, { continued: true })
          .font("Helvetica")
          .fillColor(colors.slate700)
          .text(finding.recommendation, { width: contentWidth });
        cy += recH + 4;
      }

      // Physical Inspection Callout
      if (finding.requiresPhysicalVerification) {
        doc.roundedRect(PAGE_LEFT + 12, cy + 2, contentWidth, 18, 3).fillAndStroke(colors.amberBg, colors.amberBorder);
        doc
          .font("Helvetica-Bold")
          .fontSize(7)
          .fillColor(colors.amber)
          .text(
            "PHYSICAL INSPECTION REQUIRED: Image analysis cannot certify tare weight, font height, or seal integrity.",
            PAGE_LEFT + 18,
            cy + 7,
            { width: contentWidth - 12 }
          );
      }

      y += cardH + 8;
    });
    y += 6;
  }

  // =========================================================================
  // SECTION 4: AI VISION & OCR EXTRACTED DECLARATIONS
  // =========================================================================
  drawSectionHeading(
    4,
    "Extracted Label Declarations (AI Vision & Reviewer Verified)",
    `${extraction.totalFields || 0} structured field(s) extracted across packaging angles`
  );

  const extractionGroups = [
    { key: "declarations", label: "Mandatory Statutory Package Declarations" },
    { key: "identification", label: "Product & Manufacturer Identification" },
    { key: "other", label: "Additional Label Information & Metadata" },
  ];

  const hasAnyExtracted = extractionGroups.some(
    (g) => Array.isArray(extraction.fields[g.key]) && extraction.fields[g.key].length > 0
  );

  if (!hasAnyExtracted) {
    ensureSpace(34);
    doc
      .roundedRect(PAGE_LEFT, y, PAGE_WIDTH, 28, 4)
      .fillAndStroke(colors.slate50, colors.slate200);
    doc
      .font("Helvetica")
      .fontSize(8.5)
      .fillColor(colors.slate500)
      .text("No OCR declarations have been extracted for this assessment yet.", PAGE_LEFT + 14, y + 9);
    y += 40;
  } else {
    const drawExtractionTableHeader = () => {
      doc.rect(PAGE_LEFT, y, PAGE_WIDTH, 18).fill(colors.slate100);
      doc.font("Helvetica-Bold").fontSize(7.2).fillColor(colors.slate700);
      doc.text("FIELD DECLARATION", PAGE_LEFT + 8, y + 5);
      doc.text("VERIFIED / EXTRACTED VALUE", PAGE_LEFT + 145, y + 5);
      doc.text("CONFIDENCE", PAGE_LEFT + 345, y + 5);
      doc.text("AUDIT STATUS", PAGE_LEFT + 415, y + 5);
      y += 18;
    };

    extractionGroups.forEach((group) => {
      const items = extraction.fields[group.key] || [];
      if (items.length === 0) return;

      ensureSpace(45);
      doc
        .font("Helvetica-Bold")
        .fontSize(8.5)
        .fillColor(colors.primary)
        .text(group.label, PAGE_LEFT, y + 2);
      y += 16;

      drawExtractionTableHeader();

      items.forEach((f) => {
        const displayLabel = formatFieldLabel(f.fieldName);
        const displayValue = formatFieldValue(f.value);
        const origStr = f.isCorrected && f.originalValue !== null
          ? `Orig OCR: ${formatFieldValue(f.originalValue)}`
          : "";

        const labelH = doc.font("Helvetica-Bold").fontSize(7.5).heightOfString(displayLabel, { width: 130 });
        const valueH = doc.font("Helvetica").fontSize(7.5).heightOfString(displayValue, { width: 190 });
        const origH = origStr ? doc.font("Helvetica").fontSize(6.5).heightOfString(origStr, { width: 92 }) : 0;

        const rowH = Math.max(22, Math.max(labelH, valueH) + 10, origH + 18);

        if (ensureSpace(rowH + 4)) {
          drawExtractionTableHeader();
        }

        doc.rect(PAGE_LEFT, y, PAGE_WIDTH, rowH).stroke(colors.slate200);

        doc
          .font("Helvetica-Bold")
          .fontSize(7.5)
          .fillColor(colors.slate900)
          .text(displayLabel, PAGE_LEFT + 8, y + 6, { width: 130 });

        doc
          .font("Helvetica")
          .fontSize(7.5)
          .fillColor(colors.slate700)
          .text(displayValue, PAGE_LEFT + 145, y + 6, { width: 190 });

        const confStr = f.confidence !== null ? `${Math.round(f.confidence * 100)}%` : "Manual";
        const confColor =
          f.confidence === null
            ? colors.slate500
            : f.confidence >= 0.75
            ? colors.emerald
            : f.confidence >= 0.4
            ? colors.amber
            : colors.rose;

        doc
          .font("Helvetica-Bold")
          .fontSize(7.5)
          .fillColor(confColor)
          .text(confStr, PAGE_LEFT + 345, y + 6, { width: 60 });

        if (f.isCorrected) {
          doc
            .font("Helvetica-Bold")
            .fontSize(7)
            .fillColor(colors.amber)
            .text("Human Corrected", PAGE_LEFT + 415, y + 5, { width: 92 });
          if (origStr) {
            doc
              .font("Helvetica")
              .fontSize(6.3)
              .fillColor(colors.slate400)
              .text(origStr, PAGE_LEFT + 415, y + 14, { width: 92, ellipsis: true });
          }
        } else {
          doc
            .font("Helvetica-Bold")
            .fontSize(7)
            .fillColor(colors.emerald)
            .text("Verified OCR", PAGE_LEFT + 415, y + 6, { width: 92 });
        }

        y += rowH;
      });

      y += 12;
    });
  }

  // =========================================================================
  // SECTION 5: AUDIT TRAIL & REVIEWER SIGN-OFF
  // =========================================================================
  drawSectionHeading(5, "Review Sign-Off & Regulatory Audit Trail");

  const notesStr = extraction.reviewNotes || "Standard human verification completed with no recorded exceptions.";
  const auditNotesH = doc.font("Helvetica").fontSize(8).heightOfString(notesStr, { width: 170 });
  const auditBoxH = Math.max(54, auditNotesH + 28);

  ensureSpace(auditBoxH + 60);

  doc.roundedRect(PAGE_LEFT, y, PAGE_WIDTH, auditBoxH, 5).fillAndStroke(colors.slate50, colors.slate200);

  doc.font("Helvetica-Bold").fontSize(7).fillColor(colors.slate500);
  doc.text("EXTRACTION REVIEWER", PAGE_LEFT + 14, y + 9);
  doc.text("APPROVAL & EVALUATION TIMESTAMPS", PAGE_LEFT + 170, y + 9);
  doc.text("REVIEW NOTES", PAGE_LEFT + 335, y + 9);

  doc.font("Helvetica-Bold").fontSize(8).fillColor(colors.slate900);
  doc.text(extraction.reviewedBy?.name || "System Verified", PAGE_LEFT + 14, y + 21, { width: 145 });
  if (extraction.reviewedBy?.email) {
    doc.font("Helvetica").fontSize(7).fillColor(colors.slate500).text(extraction.reviewedBy.email, PAGE_LEFT + 14, y + 32, { width: 145 });
  }

  doc.font("Helvetica").fontSize(7.5).fillColor(colors.slate700);
  doc.text(
    `Approved: ${extraction.reviewedAt ? new Date(extraction.reviewedAt).toLocaleString("en-IN") : "Pending"}`,
    PAGE_LEFT + 170,
    y + 21,
    { width: 155 }
  );
  doc.text(
    `Evaluated: ${compliance.checkedAt ? new Date(compliance.checkedAt).toLocaleString("en-IN") : "Pending"}`,
    PAGE_LEFT + 170,
    y + 33,
    { width: 155 }
  );

  doc.font("Helvetica").fontSize(7.8).fillColor(colors.slate700).text(notesStr, PAGE_LEFT + 335, y + 21, {
    width: 170,
  });

  y += auditBoxH + 14;

  // =========================================================================
  // DISCLAIMER BOX
  // =========================================================================
  const disclaimerText =
    "This report is generated by LabelCheckAI strictly for internal regulatory verification against the Legal Metrology (Packaged Commodities) Rules, 2011. Digital image analysis evaluates visible label declarations and cannot independently verify physical packaging properties (such as net content weighment, tare mass, font print height in millimeters, or physical seal integrity). This document does not constitute official government certification or legal clearance.";
  const discH = doc.font("Helvetica").fontSize(7).heightOfString(disclaimerText, { width: PAGE_WIDTH - 24, lineGap: 1.5 }) + 26;

  ensureSpace(discH);

  doc.roundedRect(PAGE_LEFT, y, PAGE_WIDTH, discH, 4).fillAndStroke("#f8fafc", "#cbd5e1");
  doc
    .font("Helvetica-Bold")
    .fontSize(7.5)
    .fillColor(colors.slate700)
    .text("STATUTORY LEGAL NOTICE & AUDIT DISCLAIMER", PAGE_LEFT + 12, y + 8);
  doc
    .font("Helvetica")
    .fontSize(7)
    .fillColor(colors.slate500)
    .text(disclaimerText, PAGE_LEFT + 12, y + 20, { width: PAGE_WIDTH - 24, lineGap: 1.5 });

  // =========================================================================
  // PAGE NUMBERS & FOOTER ON ALL PAGES
  // =========================================================================
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    doc
      .moveTo(PAGE_LEFT, 782)
      .lineTo(PAGE_LEFT + PAGE_WIDTH, 782)
      .lineWidth(0.5)
      .strokeColor(colors.slate200)
      .stroke();

    doc
      .font("Helvetica")
      .fontSize(7.5)
      .fillColor(colors.slate400)
      .text(
        `LabelCheckAI Compliance Report  •  Ref: ${reportMetadata.reportReference}  •  ${reportMetadata.reportType}`,
        PAGE_LEFT,
        790,
        { width: 350 }
      )
      .text(`Page ${i + 1} of ${range.count}`, PAGE_LEFT + 350, 790, {
        align: "right",
        width: PAGE_WIDTH - 350,
      });
  }

  doc.end();
};

/**
 * Generates an in-memory PDF Buffer for email attachments and archival.
 */
export const generatePdfBuffer = async (reportData) => {
  const passThrough = new PassThrough();
  const chunks = [];

  const bufferPromise = new Promise((resolve, reject) => {
    passThrough.on("data", (chunk) => chunks.push(chunk));
    passThrough.on("end", () => resolve(Buffer.concat(chunks)));
    passThrough.on("error", reject);
  });

  await generatePdfStream(reportData, passThrough);
  return bufferPromise;
};

/**
 * Builds a clean, safe filename for downloaded PDF compliance reports.
 */
export const buildReportFilename = (reportData, assessmentId) => {
  const safeRef =
    reportData?.reportMetadata?.reportReference || String(assessmentId || "").slice(-8);
  const rawProductName = reportData?.product?.productName || "";
  const productSlug = String(rawProductName)
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);

  return productSlug
    ? `LabelCheckAI_${productSlug}_${safeRef}.pdf`
    : `LabelCheckAI_Assessment_${safeRef}.pdf`;
};

/**
 * Persists or refreshes an official Report snapshot document once compliance
 * evaluation has completed for an authorized assessment.
 */
export const generatePersistedReport = async (
  assessmentId,
  user,
  reportType = "compliance_summary"
) => {
  const reportData = await buildReportData(assessmentId, user);

  const isComplianceDone = ["validation_completed", "manual_review"].includes(
    reportData.assessment.status
  );

  if (!isComplianceDone || !reportData.compliance?.findings?.length) {
    const error = new Error(
      "Compliance evaluation must be completed with evaluated rules before generating an official report."
    );
    error.statusCode = 400;
    throw error;
  }

  const overallStatus = ["compliant", "non_compliant", "requires_review"].includes(
    reportData.compliance.overallStatus
  )
    ? reportData.compliance.overallStatus
    : "requires_review";

  const extractionFieldsFlat = [
    ...(reportData.extraction?.fields?.declarations || []),
    ...(reportData.extraction?.fields?.identification || []),
    ...(reportData.extraction?.fields?.other || []),
  ];

  const generatedAt = new Date();
  const snapshotPayload = {
    ...reportData,
    reportMetadata: {
      ...reportData.reportMetadata,
      generatedAt: generatedAt.toISOString(),
      persistedReportType: reportType,
    },
  };

  const payload = {
    assessment: reportData.assessment._id,
    product: reportData.product._id,
    generatedBy: user._id,
    reportType,
    data: {
      productInfo: {
        productName: reportData.product.productName,
        brand: reportData.product.brand || null,
        category: reportData.product.category,
        barcode: reportData.product.barcode || null,
      },
      extractionSummary: {
        processingStatus: reportData.extraction.processingStatus,
        modelVersion: reportData.extraction.modelVersion,
        extractedAt: reportData.extraction.extractedAt,
        reviewedAt: reportData.extraction.reviewedAt,
        reviewedBy: reportData.extraction.reviewedBy,
        totalFields: reportData.extraction.totalFields,
        correctedCount: extractionFieldsFlat.filter((f) => f.isCorrected).length,
      },
      complianceResults: reportData.compliance.findings.map((f) => ({
        ruleCode: f.ruleCode,
        title: f.title,
        status: f.status,
        finding: f.finding,
        evidence: f.evidence || "",
        recommendation: f.recommendation || "",
      })),
      overallStatus,
      statistics: {
        totalRules: reportData.compliance.statistics.total,
        passed: reportData.compliance.statistics.passed,
        needsAttention: reportData.compliance.statistics.needsAttention,
        manualReview: reportData.compliance.statistics.manualReview,
        notApplicable: reportData.compliance.statistics.notApplicable,
      },
    },
    snapshot: snapshotPayload,
    format: "json",
    generatedAt,
  };

  const savedReport = await Report.findOneAndUpdate(
    { assessment: reportData.assessment._id, reportType },
    { $set: payload },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  )
    .populate("generatedBy", "name email")
    .lean();

  return {
    report: savedReport,
    reportData: snapshotPayload,
  };
};

/**
 * Reconstructs a normalized reportData structure from legacy Report.data
 * if an older Report document pre-dates the persisted `snapshot` field.
 */
const reconstructFromLegacyReport = (persistedReport, assessment) => {
  const legacyData = persistedReport.data || {};
  const stats = legacyData.statistics || {};
  const totalRules = stats.totalRules ?? 0;
  const passed = stats.passed ?? 0;
  const needsAttention = stats.needsAttention ?? 0;
  const manualReview = stats.manualReview ?? 0;
  const notApplicable = stats.notApplicable ?? 0;
  const applicable = passed + needsAttention + manualReview;
  const idStr = assessment._id.toString();

  return {
    reportMetadata: {
      reportReference: `LCA-RPT-${idStr.slice(-8).toUpperCase()}`,
      assessmentId: assessment._id,
      generatedAt: (persistedReport.generatedAt || new Date()).toISOString(),
      jurisdiction: "India — Legal Metrology (Packaged Commodities) Rules, 2011",
      reportType: "FINAL",
      persistedReportType: persistedReport.reportType,
      isFinalReport: true,
      overallStatus: legacyData.overallStatus || "requires_review",
      complianceRate: applicable > 0 ? Math.round((passed / applicable) * 100) : 0,
    },
    assessment: {
      _id: assessment._id,
      status: assessment.assessmentStatus,
      createdAt: assessment.createdAt,
      updatedAt: assessment.updatedAt,
      completedAt: assessment.completedAt,
      notes: assessment.notes,
      createdBy: assessment.createdBy,
    },
    product: {
      productName: legacyData.productInfo?.productName || "Unspecified Product",
      brand: legacyData.productInfo?.brand || "—",
      category: legacyData.productInfo?.category || "other",
      barcode: legacyData.productInfo?.barcode || "—",
    },
    images: [],
    extraction: {
      processingStatus: legacyData.extractionSummary?.processingStatus || "completed",
      modelVersion: legacyData.extractionSummary?.modelVersion || "1.0",
      extractedAt: legacyData.extractionSummary?.extractedAt || null,
      reviewedBy: legacyData.extractionSummary?.reviewedBy || null,
      reviewedAt: legacyData.extractionSummary?.reviewedAt || null,
      reviewNotes: null,
      warnings: [],
      fields: { identification: [], declarations: [], other: [] },
      totalFields: legacyData.extractionSummary?.totalFields || 0,
    },
    compliance: {
      overallStatus: legacyData.overallStatus || "requires_review",
      complianceRate: applicable > 0 ? Math.round((passed / applicable) * 100) : 0,
      checkedAt: persistedReport.generatedAt ? new Date(persistedReport.generatedAt).toISOString() : null,
      statistics: {
        total: totalRules,
        passed,
        needsAttention,
        manualReview,
        notApplicable,
        skipped: Math.max(0, totalRules - passed - needsAttention - manualReview - notApplicable),
      },
      findings: Array.isArray(legacyData.complianceResults) ? legacyData.complianceResults : [],
    },
  };
};

/**
 * Authoritatively retrieves the persisted Report snapshot for an authorized user.
 * Never rebuilds or substitutes live mutable assessment/compliance data.
 * Throws HTTP 404 if no persisted Report exists for the assessment.
 */
export const getPersistedReportData = async (assessmentId, user, reportType = null) => {
  if (!assessmentId || !mongoose.isValidObjectId(assessmentId)) {
    const error = new Error("Invalid assessment ID.");
    error.statusCode = 400;
    throw error;
  }

  const assessment = await Assessment.findById(assessmentId)
    .populate("createdBy", "name email")
    .lean();

  if (!assessment) {
    const error = new Error("Assessment not found.");
    error.statusCode = 404;
    throw error;
  }

  if (
    user.role !== "admin" &&
    assessment.createdBy?._id?.toString() !== user._id.toString()
  ) {
    const error = new Error("You do not have permission to view this report.");
    error.statusCode = 403;
    throw error;
  }

  const reportQuery = { assessment: assessment._id };
  if (reportType && typeof reportType === "string" && reportType.trim()) {
    reportQuery.reportType = reportType.trim();
  }

  const persistedReport = await Report.findOne(reportQuery)
    .sort({ generatedAt: -1, updatedAt: -1 })
    .lean();

  if (!persistedReport) {
    const error = new Error(
      "No generated report found for this assessment. Generate an official report first."
    );
    error.statusCode = 404;
    throw error;
  }

  if (persistedReport.snapshot && typeof persistedReport.snapshot === "object") {
    return persistedReport.snapshot;
  }

  return reconstructFromLegacyReport(persistedReport, assessment);
};

/**
 * Lists authorized assessments along with persisted Report status,
 * compliance verdict, search/filtering, and pagination.
 */
export const listReportsForUser = async (user, query = {}) => {
  const isAdmin = user.role === "admin";
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(query.limit, 10) || 10));
  const search = String(query.search || "").trim().toLowerCase();
  const complianceStatusFilter = String(query.complianceStatus || "").trim().toLowerCase();
  const reportStatusFilter = String(query.reportStatus || "").trim().toLowerCase();

  const ownerFilter = isAdmin ? {} : { createdBy: user._id };

  const assessments = await Assessment.find(ownerFilter)
    .populate("product", "productName brand category barcode")
    .populate("createdBy", "name email")
    .sort({ updatedAt: -1, createdAt: -1 })
    .lean();

  const assessmentIds = assessments.map((a) => a._id);

  let persistedReports = [];
  let complianceStats = [];

  if (assessmentIds.length > 0) {
    [persistedReports, complianceStats] = await Promise.all([
      Report.find({ assessment: { $in: assessmentIds } })
        .populate("generatedBy", "name email")
        .sort({ generatedAt: -1 })
        .lean(),
      ComplianceResult.aggregate([
        { $match: { assessment: { $in: assessmentIds } } },
        {
          $group: {
            _id: "$assessment",
            total: { $sum: 1 },
            passed: { $sum: { $cond: [{ $eq: ["$status", "passed"] }, 1, 0] } },
            needsAttention: {
              $sum: { $cond: [{ $eq: ["$status", "needs_attention"] }, 1, 0] },
            },
            manualReview: {
              $sum: { $cond: [{ $eq: ["$status", "manual_review"] }, 1, 0] },
            },
            latestCheckedAt: { $max: "$checkedAt" },
          },
        },
      ]),
    ]);
  }

  const latestReportByAssessment = new Map();
  for (const rpt of persistedReports) {
    const key = rpt.assessment.toString();
    if (!latestReportByAssessment.has(key)) {
      latestReportByAssessment.set(key, rpt);
    }
  }

  const complianceMap = new Map(
    complianceStats.map((item) => [item._id.toString(), item])
  );

  const enriched = assessments.map((assessment) => {
    const idStr = assessment._id.toString();
    const reportReference = `LCA-RPT-${idStr.slice(-8).toUpperCase()}`;
    const persisted = latestReportByAssessment.get(idStr) || null;
    const comp = complianceMap.get(idStr) || null;

    let complianceStatus = "pending";
    let complianceRate = 0;

    if (comp && comp.total > 0) {
      const applicable = comp.passed + comp.needsAttention + comp.manualReview;
      complianceRate = applicable > 0 ? Math.round((comp.passed / applicable) * 100) : 0;

      if (comp.needsAttention > 0) {
        complianceStatus = "non_compliant";
      } else if (comp.manualReview > 0 || applicable === 0) {
        complianceStatus = "requires_review";
      } else {
        complianceStatus = "compliant";
      }
    }

    const isFinalStage = ["validation_completed", "manual_review"].includes(
      assessment.assessmentStatus
    );
    const hasFindings = Boolean(comp && comp.total > 0);
    const canGenerate = isFinalStage && hasFindings;

    let reportStatus = "preliminary";
    if (persisted) {
      reportStatus = "generated";
    } else if (canGenerate) {
      reportStatus = "ready";
    }

    return {
      assessmentId: assessment._id,
      reportReference,
      assessmentStatus: assessment.assessmentStatus,
      createdAt: assessment.createdAt,
      updatedAt: assessment.updatedAt,
      completedAt: assessment.completedAt,
      imageCount: assessment.images?.length || 0,
      product: assessment.product || {
        productName: "Unspecified Product",
        brand: "—",
        category: "other",
        barcode: null,
      },
      createdBy: assessment.createdBy || null,
      complianceStatus,
      complianceRate,
      complianceCheckedAt: comp?.latestCheckedAt || null,
      totalRulesEvaluated: comp?.total || 0,
      reportStatus,
      canGenerate,
      canDownloadPdf: Boolean(persisted),
      persistedReport: persisted
        ? {
            _id: persisted._id,
            reportType: persisted.reportType,
            generatedAt: persisted.generatedAt,
            generatedBy: persisted.generatedBy || null,
            overallStatus: persisted.data?.overallStatus || complianceStatus,
          }
        : null,
    };
  });

  const summary = {
    totalAssessments: enriched.length,
    generatedReports: enriched.filter((r) => r.reportStatus === "generated").length,
    readyToGenerate: enriched.filter((r) => r.reportStatus === "ready").length,
    preliminary: enriched.filter((r) => r.reportStatus === "preliminary").length,
    compliant: enriched.filter((r) => r.complianceStatus === "compliant").length,
    nonCompliant: enriched.filter((r) => r.complianceStatus === "non_compliant").length,
    requiresReview: enriched.filter((r) => r.complianceStatus === "requires_review").length,
  };

  const filtered = enriched.filter((item) => {
    if (complianceStatusFilter && item.complianceStatus !== complianceStatusFilter) {
      return false;
    }
    if (reportStatusFilter && item.reportStatus !== reportStatusFilter) {
      return false;
    }
    if (search) {
      const haystack = [
        item.reportReference,
        item.assessmentId.toString(),
        item.product?.productName,
        item.product?.brand,
        item.product?.barcode,
        item.createdBy?.name,
        item.createdBy?.email,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(search)) {
        return false;
      }
    }
    return true;
  });

  const total = filtered.length;
  const totalPages = Math.ceil(total / limit) || 1;
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * limit;
  const reports = filtered.slice(start, start + limit);

  return {
    reports,
    summary,
    pagination: {
      total,
      page: safePage,
      limit,
      totalPages,
    },
  };
};

export default {
  buildReportData,
  getPersistedReportData,
  buildReportFilename,
  generatePersistedReport,
  listReportsForUser,
  generatePdfStream,
  generatePdfBuffer,
};
