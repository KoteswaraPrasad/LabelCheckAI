import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import useAuth from "../../context/useAuth";
import reportService from "../../services/reportService";
import {
  ArrowLeft,
  Download,
  Mail,
  Printer,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Package,
  Scale,
  Sparkles,
  User,
  RotateCw,
  Check,
  Image as ImageIcon,
  FileText,
  FileCheck2,
} from "lucide-react";
import PdfPreviewModal from "../../components/reports/PdfPreviewModal";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import LoadingSpinner from "../../components/ui/LoadingSpinner";
import Modal from "../../components/ui/Modal";
import toast from "react-hot-toast";

const formatFieldLabel = (key) => {
  if (!key) return "—";
  return String(key)
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (c) => c.toUpperCase());
};

const formatFieldValue = (val) => {
  if (val === null || val === undefined || val === "") return "Not detected";
  if (typeof val === "object") {
    if (val.value !== undefined) {
      return val.unit ? `${val.value} ${val.unit}` : String(val.value);
    }
    return (
      Object.entries(val)
        .filter(([, v]) => v !== null && v !== undefined && v !== "")
        .map(([k, v]) => `${formatFieldLabel(k)}: ${v}`)
        .join(", ") || "—"
    );
  }
  return String(val);
};

const EXTRACTION_GROUPS = [
  { key: "declarations", title: "Mandatory Statutory Package Declarations" },
  { key: "identification", title: "Product & Manufacturer Identification" },
  { key: "other", title: "Additional Label Information & Metadata" },
];

export const AssessmentReport = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [reportData, setReportData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isPreviewingPdf, setIsPreviewingPdf] = useState(false);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [pdfPreview, setPdfPreview] = useState({
    isOpen: false,
    url: null,
    filename: "",
  });
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [failedImages, setFailedImages] = useState({});
  const [findingFilter, setFindingFilter] = useState("all");
  const [activeExtractionTab, setActiveExtractionTab] = useState("all");

  useEffect(() => {
    let active = true;
    const fetchReport = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const res = await reportService.getAssessmentReport(id);
        if (active && res.success && res.report) {
          setReportData(res.report);
        }
      } catch (err) {
        if (active) {
          const msg =
            err.response?.data?.message ||
            err.message ||
            "Failed to load assessment report";
          setError(msg);
          toast.error(msg);
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };

    fetchReport();
    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    return () => {
      if (pdfPreview.url) {
        window.URL.revokeObjectURL(pdfPreview.url);
      }
    };
  }, [pdfPreview.url]);

  const handleClosePdfPreview = () => {
    if (pdfPreview.url) {
      window.URL.revokeObjectURL(pdfPreview.url);
    }
    setPdfPreview({ isOpen: false, url: null, filename: "" });
  };

  const handlePreviewPdf = async () => {
    if (!reportData || isPreviewingPdf) return;
    setIsPreviewingPdf(true);
    try {
      const { blob, filename } = await reportService.fetchAssessmentPdfBlob(
        id,
        "inline"
      );
      if (pdfPreview.url) {
        window.URL.revokeObjectURL(pdfPreview.url);
      }
      setPdfPreview({
        isOpen: true,
        url: window.URL.createObjectURL(blob),
        filename,
      });
    } catch (err) {
      toast.error(err.message || "Failed to preview PDF report");
    } finally {
      setIsPreviewingPdf(false);
    }
  };

  const handleGenerateOfficialReport = async () => {
    if (isGeneratingReport) return;
    setIsGeneratingReport(true);
    try {
      const res = await reportService.generateReport(id);
      if (res.success) {
        if (res.reportData) {
          setReportData(res.reportData);
          setError(null);
        }
        toast.success(res.message || "Official compliance report saved.");
      }
    } catch (err) {
      toast.error(err.message || "Failed to generate official report");
    } finally {
      setIsGeneratingReport(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!reportData) return;
    setIsDownloading(true);
    try {
      await reportService.downloadAssessmentPdf(id);
      toast.success("Assessment PDF report downloaded");
    } catch (err) {
      toast.error(
        err.response?.data?.message ||
          err.message ||
          "Failed to download PDF report"
      );
    } finally {
      setIsDownloading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleSendEmail = async () => {
    if (!reportData) return;
    setIsSendingEmail(true);
    try {
      const res = await reportService.sendAssessmentReportEmail(id);
      toast.success(
        res.message ||
          `Compliance report sent to ${res.recipient || user?.email || "your registered email"}`
      );
    } catch (err) {
      toast.error(
        err.response?.data?.message ||
          err.message ||
          "Failed to send report to your email"
      );
    } finally {
      setIsSendingEmail(false);
    }
  };

  if (isLoading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center">
        <LoadingSpinner size="lg" message="Generating regulatory compliance report..." />
      </div>
    );
  }

  if (error || !reportData) {
    return (
      <div className="p-8 text-center bg-white rounded-2xl border border-rose-200 shadow-2xs max-w-lg mx-auto my-12 space-y-4">
        <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
          <XCircle className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-slate-900">Report Unavailable</h3>
        <p className="text-xs text-rose-600">
          {error || "Assessment report could not be assembled."}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Button
            variant="outline"
            size="sm"
            icon={ArrowLeft}
            onClick={() => navigate(`/assessments/${id}`)}
          >
            Back to Assessment
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={FileCheck2}
            onClick={handleGenerateOfficialReport}
            isLoading={isGeneratingReport}
          >
            Generate Report
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={RotateCw}
            onClick={() => {
              setIsLoading(true);
              reportService
                .getAssessmentReport(id)
                .then((res) => {
                  setReportData(res.report);
                  setError(null);
                })
                .catch((e) => setError(e.message))
                .finally(() => setIsLoading(false));
            }}
          >
            Retry
          </Button>
        </div>
      </div>
    );
  }

  const { reportMetadata, assessment, product, images, extraction, compliance } =
    reportData;

  const isCompliant = compliance.overallStatus === "compliant";
  const isNonCompliant = compliance.overallStatus === "non_compliant";
  const isRequiresReview = compliance.overallStatus === "requires_review";

  const verdictBorder = isCompliant
    ? "border-emerald-300 bg-emerald-50/50"
    : isNonCompliant
    ? "border-rose-300 bg-rose-50/50"
    : isRequiresReview
    ? "border-amber-300 bg-amber-50/50"
    : "border-slate-300 bg-slate-50";

  const verdictText = isCompliant
    ? "text-emerald-800"
    : isNonCompliant
    ? "text-rose-800"
    : isRequiresReview
    ? "text-amber-800"
    : "text-slate-800";

  const verdictTitle = isCompliant
    ? "Compliant with Statutory Standards"
    : isNonCompliant
    ? "Statutory Non-Compliance — Action Required"
    : isRequiresReview
    ? "Requires Manual / Physical Inspection"
    : "Preliminary Assessment In Progress";

  const filteredFindings =
    findingFilter === "all"
      ? compliance.findings
      : compliance.findings.filter((f) => f.status === findingFilter);

  const visibleExtractionGroups =
    activeExtractionTab === "all"
      ? EXTRACTION_GROUPS
      : EXTRACTION_GROUPS.filter((g) => g.key === activeExtractionTab);

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-16">
      {/* Top Action Toolbar (Hidden when printing) */}
      <div className="print:hidden flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs">
        <div className="flex items-center gap-4 flex-wrap">
          <Link
            to={`/assessments/${id}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-teal-700 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Assessment</span>
          </Link>
          <span className="text-slate-300">|</span>
          <Link
            to="/reports"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-800 transition-colors"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>All Reports</span>
          </Link>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <span
            className={`text-[11px] font-bold px-2.5 py-1 rounded-md border ${
              reportMetadata.isFinalReport
                ? "bg-teal-50 text-teal-800 border-teal-200"
                : "bg-amber-50 text-amber-800 border-amber-200"
            }`}
          >
            {reportMetadata.reportType} REPORT
          </span>

          {reportMetadata.isFinalReport && compliance.findings?.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              icon={FileCheck2}
              onClick={handleGenerateOfficialReport}
              isLoading={isGeneratingReport}
              disabled={isDownloading || isPreviewingPdf || isSendingEmail}
            >
              Regenerate Snapshot
            </Button>
          )}

          <Button
            variant="outline"
            size="sm"
            icon={Printer}
            onClick={handlePrint}
          >
            Print
          </Button>

          <Button
            variant="outline"
            size="sm"
            icon={Mail}
            onClick={handleSendEmail}
            isLoading={isSendingEmail}
            disabled={isDownloading || isPreviewingPdf}
            title={`Send PDF report to ${user?.email || "registered email"}`}
          >
            Email PDF
          </Button>

          <Button
            variant="outline"
            size="sm"
            icon={FileText}
            onClick={handlePreviewPdf}
            isLoading={isPreviewingPdf}
            disabled={isDownloading || isSendingEmail}
          >
            Preview PDF
          </Button>

          <Button
            variant="primary"
            size="sm"
            icon={Download}
            onClick={handleDownloadPdf}
            isLoading={isDownloading}
            disabled={isSendingEmail || isPreviewingPdf}
          >
            Download Official PDF
          </Button>
        </div>
      </div>

      {/* Main Printable Report Canvas */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden print:border-none print:shadow-none">
        {/* Executive Dark Header Strip */}
        <div className="bg-slate-950 text-white px-6 py-6 sm:px-10 sm:py-7 border-b border-slate-800">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-5">
            <div className="space-y-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-teal-700 to-teal-500 flex items-center justify-center text-white shadow-sm">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-lg font-bold tracking-tight text-white block leading-none">
                    LabelCheck<span className="text-teal-400">AI</span>
                  </span>
                  <span className="text-[10px] font-semibold text-teal-300/90 uppercase tracking-wider mt-1 block">
                    Statutory Packaging Verification Platform
                  </span>
                </div>
              </div>

              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white pt-1">
                Product Label Compliance Assessment Report
              </h1>
              <p className="text-xs text-slate-300 max-w-xl">
                Automated regulatory audit against the{" "}
                <strong className="text-white">
                  Legal Metrology (Packaged Commodities) Rules, 2011
                </strong>{" "}
                and applicable statutory declarations.
              </p>
            </div>

            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 text-xs space-y-1.5 min-w-[230px] shrink-0">
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-400">Report Ref</span>
                <span className="font-mono font-bold text-teal-300">
                  {reportMetadata.reportReference}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-400">Assessment ID</span>
                <span className="font-mono text-slate-200">
                  #{assessment._id.slice(-8)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-400">Date Issued</span>
                <span className="font-medium text-slate-200">
                  {new Date(reportMetadata.generatedAt).toLocaleDateString(
                    "en-IN",
                    { dateStyle: "medium" }
                  )}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4 pt-1 border-t border-slate-800">
                <span className="text-slate-400">Stage</span>
                <Badge
                  variant={assessment.status}
                  className="text-[10px] py-0 px-2"
                >
                  {assessment.status?.replace(/_/g, " ")}
                </Badge>
              </div>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-10 space-y-9 print:p-6">
          {/* Executive Verdict & Summary Strip */}
          <section className="space-y-4">
            <div
              className={`p-4 sm:p-5 rounded-xl border ${verdictBorder} flex flex-col sm:flex-row sm:items-center justify-between gap-4`}
            >
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-white flex items-center justify-center shadow-2xs shrink-0 border border-slate-100">
                  {isCompliant ? (
                    <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                  ) : isNonCompliant ? (
                    <AlertTriangle className="w-6 h-6 text-rose-600" />
                  ) : (
                    <AlertCircle className="w-6 h-6 text-amber-600" />
                  )}
                </div>
                <div>
                  <h2
                    className={`text-base font-bold ${verdictText} tracking-tight`}
                  >
                    {verdictTitle}
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {isCompliant
                      ? "All applicable Legal Metrology rules passed automated regulatory verification."
                      : isNonCompliant
                      ? "One or more mandatory statutory rules failed and require packaging rectification."
                      : isRequiresReview
                      ? "Certain statutory requirements require physical weighment or human verification."
                      : "Compliance evaluation is pending completion of earlier assessment stages."}
                  </p>
                </div>
              </div>

              <div className="text-left sm:text-right shrink-0 pl-14 sm:pl-0">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                  Compliance Rate
                </span>
                <span className={`text-2xl font-bold font-mono ${verdictText}`}>
                  {compliance.complianceRate}%
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                  Evaluated Rules
                </span>
                <span className="text-xl font-bold text-slate-900 mt-0.5 block font-mono">
                  {compliance.statistics.total}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200/70">
                <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider block">
                  Passed
                </span>
                <span className="text-xl font-bold text-emerald-800 mt-0.5 block font-mono">
                  {compliance.statistics.passed}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-rose-50/60 border border-rose-200/70">
                <span className="text-[10px] font-bold text-rose-800 uppercase tracking-wider block">
                  Needs Attention
                </span>
                <span className="text-xl font-bold text-rose-800 mt-0.5 block font-mono">
                  {compliance.statistics.needsAttention}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-amber-50/60 border border-amber-200/70">
                <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider block">
                  Manual Review
                </span>
                <span className="text-xl font-bold text-amber-800 mt-0.5 block font-mono">
                  {compliance.statistics.manualReview}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                  N/A or Skipped
                </span>
                <span className="text-xl font-bold text-slate-700 mt-0.5 block font-mono">
                  {compliance.statistics.notApplicable +
                    compliance.statistics.skipped}
                </span>
              </div>
            </div>
          </section>

          {/* 1. Product & Assessment Overview */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-200/80 pb-2.5">
              <div className="w-1 h-4 rounded-full bg-teal-700" />
              <Package className="w-4 h-4 text-teal-700" />
              <h3 className="text-sm font-bold text-slate-900 tracking-tight">
                1. Product & Assessment Overview
              </h3>
            </div>

            <div className="p-5 rounded-xl bg-slate-50/70 border border-slate-200/80 grid grid-cols-1 sm:grid-cols-3 gap-5 text-xs">
              <div>
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                  Product Name
                </span>
                <span className="text-sm font-bold text-slate-900 mt-1 block">
                  {product.productName}
                </span>
              </div>

              <div>
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                  Brand / Packer
                </span>
                <span className="text-sm font-semibold text-slate-800 mt-1 block">
                  {product.brand || "—"}
                </span>
              </div>

              <div>
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                  Commodity Category
                </span>
                <div className="mt-1">
                  <Badge variant={product.category || "other"} className="text-[11px]">
                    {product.category?.replace(/_/g, " ") || "Other"}
                  </Badge>
                </div>
              </div>

              <div>
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                  Barcode / GTIN
                </span>
                <span className="font-mono text-slate-800 mt-1 block">
                  {product.barcode || "None recorded"}
                </span>
              </div>

              <div>
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                  Assessment Created
                </span>
                <span className="font-medium text-slate-800 mt-1 block">
                  {assessment.createdAt
                    ? new Date(assessment.createdAt).toLocaleString("en-IN", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })
                    : "—"}
                </span>
              </div>

              <div>
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                  Submitted By
                </span>
                <span className="font-medium text-slate-800 mt-1 block">
                  {assessment.createdBy?.name || "System"}
                  {assessment.createdBy?.email && (
                    <span className="block text-[11px] text-slate-400">
                      {assessment.createdBy.email}
                    </span>
                  )}
                </span>
              </div>

              <div className="sm:col-span-3 pt-3 border-t border-slate-200/70">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                  Regulatory Jurisdiction
                </span>
                <span className="text-xs font-medium text-slate-800 mt-1 block">
                  {reportMetadata.jurisdiction || "India — Legal Metrology (Packaged Commodities) Rules, 2011"}
                </span>
              </div>

              {assessment.notes && (
                <div className="sm:col-span-3 pt-3 border-t border-slate-200/70">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                    Assessment Notes
                  </span>
                  <p className="text-xs text-slate-700 mt-1 leading-relaxed">
                    {assessment.notes}
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* 2. Packaging Documentation & Uploaded Images */}
          <section className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200/80 pb-2.5">
              <div className="flex items-center gap-2">
                <div className="w-1 h-4 rounded-full bg-teal-700" />
                <ImageIcon className="w-4 h-4 text-teal-700" />
                <h3 className="text-sm font-bold text-slate-900 tracking-tight">
                  2. Uploaded Packaging Documentation ({images.length} / 5)
                </h3>
              </div>
              {images.length > 0 && (
                <span className="text-[11px] text-slate-400 print:hidden">
                  Click any photo to inspect full resolution
                </span>
              )}
            </div>

            {images.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-slate-200">
                No packaging photographs attached to this assessment.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5">
                {images.map((img, idx) => {
                  const key = img._id || idx;
                  const hasFailed = Boolean(failedImages[key]);

                  return (
                    <div
                      key={key}
                      onClick={() => !hasFailed && setSelectedImage(img)}
                      className={`rounded-xl border border-slate-200 bg-slate-50 overflow-hidden shadow-2xs flex flex-col ${
                        hasFailed
                          ? ""
                          : "cursor-pointer hover:border-teal-500 transition-all group"
                      }`}
                    >
                      <div className="aspect-square bg-white flex items-center justify-center overflow-hidden relative p-1.5">
                        {hasFailed ? (
                          <div className="text-center p-2 text-slate-400 space-y-1">
                            <ImageIcon className="w-5 h-5 mx-auto opacity-50" />
                            <span className="text-[10px] block">Unavailable</span>
                          </div>
                        ) : (
                          <img
                            src={img.imageUrl}
                            alt={img.originalName || `Angle ${idx + 1}`}
                            className="w-full h-full object-contain group-hover:scale-105 transition-transform"
                            onError={() =>
                              setFailedImages((prev) => ({
                                ...prev,
                                [key]: true,
                              }))
                            }
                          />
                        )}
                        <span className="absolute top-1.5 left-1.5 bg-slate-900/75 text-white text-[9px] font-mono font-semibold px-1.5 py-0.5 rounded">
                          #{idx + 1}
                        </span>
                      </div>
                      <div className="px-2.5 py-2 border-t border-slate-200/70 bg-slate-50">
                        <p
                          className="text-[10px] font-medium text-slate-700 truncate"
                          title={img.originalName}
                        >
                          {img.originalName || `Package Photo #${idx + 1}`}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* 3. Detailed Statutory Compliance Findings */}
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200/80 pb-2.5">
              <div className="flex items-center gap-2">
                <div className="w-1 h-4 rounded-full bg-teal-700" />
                <Scale className="w-4 h-4 text-teal-700" />
                <h3 className="text-sm font-bold text-slate-900 tracking-tight">
                  3. Detailed Statutory Compliance Findings
                </h3>
              </div>

              {compliance.findings.length > 0 && (
                <div className="print:hidden flex items-center gap-1 text-[11px] bg-slate-100 p-1 rounded-lg flex-wrap">
                  {[
                    { key: "all", label: `All (${compliance.findings.length})` },
                    {
                      key: "needs_attention",
                      label: `Attention (${compliance.statistics.needsAttention})`,
                    },
                    {
                      key: "manual_review",
                      label: `Manual (${compliance.statistics.manualReview})`,
                    },
                    {
                      key: "passed",
                      label: `Passed (${compliance.statistics.passed})`,
                    },
                  ].map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setFindingFilter(tab.key)}
                      className={`px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer ${
                        findingFilter === tab.key
                          ? "bg-white text-teal-800 shadow-2xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {compliance.findings.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-slate-200">
                Compliance evaluation has not been executed for this assessment yet.
              </div>
            ) : filteredFindings.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
                No rules match the selected filter.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredFindings.map((finding) => {
                  const statusMeta = {
                    passed: {
                      badge: "bg-emerald-50 text-emerald-800 border-emerald-200",
                      accent: "border-l-emerald-600",
                    },
                    needs_attention: {
                      badge: "bg-rose-50 text-rose-800 border-rose-200",
                      accent: "border-l-rose-600",
                    },
                    manual_review: {
                      badge: "bg-amber-50 text-amber-800 border-amber-200",
                      accent: "border-l-amber-500",
                    },
                    not_applicable: {
                      badge: "bg-slate-100 text-slate-600 border-slate-200",
                      accent: "border-l-slate-400",
                    },
                    skipped: {
                      badge: "bg-slate-100 text-slate-600 border-slate-200",
                      accent: "border-l-slate-400",
                    },
                  }[finding.status] || {
                    badge: "bg-slate-100 text-slate-700 border-slate-200",
                    accent: "border-l-slate-400",
                  };

                  return (
                    <div
                      key={finding._id}
                      className={`p-4 rounded-xl border border-slate-200/90 border-l-4 ${statusMeta.accent} bg-white space-y-2.5 break-inside-avoid`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-[11px] font-bold text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded">
                            {finding.ruleCode}
                          </span>
                          <h4 className="text-sm font-bold text-slate-900">
                            {finding.title}
                          </h4>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${statusMeta.badge}`}
                          >
                            {finding.status?.replace(/_/g, " ")}
                          </span>
                          <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                            {finding.severity}
                          </span>
                        </div>
                      </div>

                      <div className="text-xs text-slate-500">
                        <strong className="text-slate-600">
                          Statutory Reference:{" "}
                        </strong>
                        <span>{finding.legalReference}</span>
                      </div>

                      <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 p-3 rounded-lg border border-slate-100">
                        {finding.finding}
                      </p>

                      {(finding.evidence || finding.recommendation) && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-0.5">
                          {finding.evidence && (
                            <div className="bg-slate-50/60 p-2.5 rounded-lg border border-slate-200/60">
                              <strong className="text-slate-600 block text-[10px] uppercase tracking-wider">
                                Evidence Detected
                              </strong>
                              <code className="text-[11px] font-mono text-slate-900 mt-1 block break-words">
                                {finding.evidence}
                              </code>
                            </div>
                          )}

                          {finding.recommendation && (
                            <div className="bg-teal-50/40 p-2.5 rounded-lg border border-teal-100">
                              <strong className="text-teal-800 block text-[10px] uppercase tracking-wider">
                                Recommended Corrective Action
                              </strong>
                              <span className="text-slate-700 text-[11px] block mt-1 leading-relaxed">
                                {finding.recommendation}
                              </span>
                            </div>
                          )}
                        </div>
                      )}

                      {finding.requiresPhysicalVerification && (
                        <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2">
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                          <span>
                            <strong>Physical Inspection Mandatory:</strong> This
                            requirement requires physical measurement (e.g. tare
                            weight, net content weighment, print height) and
                            cannot be certified solely from packaging images.
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* 4. AI Vision OCR Extracted Declarations */}
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200/80 pb-2.5">
              <div className="flex items-center gap-2">
                <div className="w-1 h-4 rounded-full bg-teal-700" />
                <Sparkles className="w-4 h-4 text-teal-700" />
                <h3 className="text-sm font-bold text-slate-900 tracking-tight">
                  4. Extracted Label Declarations ({extraction.totalFields || 0})
                </h3>
              </div>

              <div className="print:hidden flex items-center gap-1 text-[11px] bg-slate-100 p-1 rounded-lg flex-wrap">
                <button
                  type="button"
                  onClick={() => setActiveExtractionTab("all")}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer ${
                    activeExtractionTab === "all"
                      ? "bg-white text-teal-800 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  All Sections ({extraction.totalFields || 0})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveExtractionTab("declarations")}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer ${
                    activeExtractionTab === "declarations"
                      ? "bg-white text-teal-800 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Mandatory ({extraction.fields.declarations?.length || 0})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveExtractionTab("identification")}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer ${
                    activeExtractionTab === "identification"
                      ? "bg-white text-teal-800 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Identification (
                  {extraction.fields.identification?.length || 0})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveExtractionTab("other")}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer ${
                    activeExtractionTab === "other"
                      ? "bg-white text-teal-800 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Other ({extraction.fields.other?.length || 0})
                </button>
              </div>
            </div>

            {extraction.totalFields === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-slate-200">
                No declarations have been extracted for this assessment yet.
              </div>
            ) : (
              <div className="space-y-5">
                {visibleExtractionGroups.map((group) => {
                  const groupFields = extraction.fields[group.key] || [];
                  if (groupFields.length === 0) return null;

                  return (
                    <div key={group.key} className="space-y-2">
                      <h4 className="text-xs font-bold text-teal-800 uppercase tracking-wider">
                        {group.title}
                      </h4>
                      <div className="overflow-x-auto border border-slate-200/90 rounded-xl">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                              <th className="py-2.5 px-3.5 w-1/4">
                                Declaration Field
                              </th>
                              <th className="py-2.5 px-3.5">
                                Extracted / Verified Value
                              </th>
                              <th className="py-2.5 px-3.5 text-center w-24">
                                Confidence
                              </th>
                              <th className="py-2.5 px-3.5 w-1/4">
                                Audit Status
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {groupFields.map((f, idx) => (
                              <tr key={idx} className="hover:bg-slate-50/60">
                                <td className="py-2.5 px-3.5 font-semibold text-slate-900 align-top">
                                  {formatFieldLabel(f.fieldName)}
                                </td>
                                <td className="py-2.5 px-3.5 text-slate-800 align-top break-words">
                                  <span className="font-mono text-xs">
                                    {formatFieldValue(f.value)}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3.5 text-center align-top">
                                  {f.confidence !== null ? (
                                    <span
                                      className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded ${
                                        f.confidence >= 0.75
                                          ? "bg-emerald-50 text-emerald-700"
                                          : f.confidence >= 0.4
                                          ? "bg-amber-50 text-amber-700"
                                          : "bg-rose-50 text-rose-700"
                                      }`}
                                    >
                                      {Math.round(f.confidence * 100)}%
                                    </span>
                                  ) : (
                                    <span className="text-slate-400">Manual</span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3.5 align-top">
                                  {f.isCorrected ? (
                                    <div className="space-y-1">
                                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                                        <Check className="w-3 h-3" /> Human
                                        Corrected
                                      </span>
                                      {f.originalValue !== null && (
                                        <span className="block text-[10px] text-slate-400">
                                          Orig OCR:{" "}
                                          {formatFieldValue(f.originalValue)}
                                        </span>
                                      )}
                                      {f.editReason && (
                                        <span className="block text-[10px] text-slate-500 italic">
                                          Note: {f.editReason}
                                        </span>
                                      )}
                                    </div>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                      <Check className="w-3 h-3" /> OCR Verified
                                    </span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* 5. Review & Approval Audit Information */}
          <section className="space-y-3 pt-1">
            <div className="flex items-center gap-2 border-b border-slate-200/80 pb-2.5">
              <div className="w-1 h-4 rounded-full bg-teal-700" />
              <User className="w-4 h-4 text-teal-700" />
              <h3 className="text-sm font-bold text-slate-900 tracking-tight">
                5. Review Sign-Off & Audit Trail
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200/80">
              <div>
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                  Extraction Reviewer
                </span>
                <span className="font-semibold text-slate-900 mt-1 block">
                  {extraction.reviewedBy?.name || "System Verified"}
                </span>
                {extraction.reviewedBy?.email && (
                  <span className="text-[11px] text-slate-400 block">
                    {extraction.reviewedBy.email}
                  </span>
                )}
              </div>

              <div className="space-y-1.5">
                <div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                    Extraction Approved
                  </span>
                  <span className="font-semibold text-slate-900">
                    {extraction.reviewedAt
                      ? new Date(extraction.reviewedAt).toLocaleString("en-IN")
                      : "Pending Human Approval"}
                  </span>
                </div>
                {compliance.checkedAt && (
                  <div>
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                      Compliance Evaluated
                    </span>
                    <span className="font-semibold text-slate-900">
                      {new Date(compliance.checkedAt).toLocaleString("en-IN")}
                    </span>
                  </div>
                )}
              </div>

              <div>
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                  Reviewer Notes
                </span>
                <p className="text-slate-700 italic mt-1 leading-relaxed">
                  "
                  {extraction.reviewNotes ||
                    "Standard review completed with no recorded exceptions."}
                  "
                </p>
              </div>
            </div>
          </section>

          {/* 6. Statutory Legal Notice & Disclaimer */}
          <section className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1.5">
            <div className="flex items-center gap-1.5 font-bold text-slate-800 text-[11px] uppercase tracking-wider">
              <Scale className="w-3.5 h-3.5 text-slate-500" />
              <span>Statutory Disclaimer & Scope of Digital Inspection</span>
            </div>
            <p className="leading-relaxed text-[11px] text-slate-500">
              This report is generated by LabelCheckAI strictly for internal
              regulatory verification against the{" "}
              <strong>
                Legal Metrology (Packaged Commodities) Rules, 2011
              </strong>
              . Digital image analysis evaluates visible label declarations and
              cannot independently verify physical packaging properties (such as
              gross tare weight, net content weighment, minimum font print
              height, or tamper-evident seal integrity). This document does not
              constitute official government certification or legal approval.
            </p>
          </section>
        </div>
      </div>

      {/* Image Preview Modal */}
      {selectedImage && (
        <Modal
          isOpen={Boolean(selectedImage)}
          onClose={() => setSelectedImage(null)}
          title={selectedImage.originalName || "Packaging Photo Inspection"}
          description="High-resolution packaging documentation"
          maxWidth="max-w-3xl"
        >
          <div className="space-y-4">
            <div className="max-h-[70vh] overflow-auto rounded-xl bg-slate-950 flex items-center justify-center p-2">
              <img
                src={selectedImage.imageUrl}
                alt={selectedImage.originalName || "Packaging View"}
                className="max-h-[65vh] w-auto object-contain rounded-lg shadow-lg"
              />
            </div>
            <div className="flex justify-end">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedImage(null)}
              >
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}
      {/* In-Browser Authenticated PDF Preview Modal */}
      <PdfPreviewModal
        isOpen={pdfPreview.isOpen}
        onClose={handleClosePdfPreview}
        pdfUrl={pdfPreview.url}
        filename={pdfPreview.filename}
        title={`${product.productName || "Assessment"} — PDF Report`}
      />
    </div>
  );
};

export default AssessmentReport;
