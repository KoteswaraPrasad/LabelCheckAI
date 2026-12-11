import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import useAuth from "../../context/useAuth";
import reportService from "../../services/reportService";
import {
  FileText,
  Download,
  Eye,
  Search,
  RotateCw,
  CheckCircle2,
  AlertTriangle,
  Clock,
  FileCheck2,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  AlertCircle,
  ExternalLink,
  X,
} from "lucide-react";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import Input from "../../components/ui/Input";
import Select from "../../components/ui/Select";
import LoadingSpinner from "../../components/ui/LoadingSpinner";
import EmptyState from "../../components/ui/EmptyState";
import PdfPreviewModal from "../../components/reports/PdfPreviewModal";
import toast from "react-hot-toast";

const COMPLIANCE_FILTER_OPTIONS = [
  { value: "", label: "All Compliance Statuses" },
  { value: "compliant", label: "Compliant" },
  { value: "non_compliant", label: "Non-Compliant" },
  { value: "requires_review", label: "Requires Manual Review" },
  { value: "pending", label: "Pending Evaluation" },
];

const REPORT_STATUS_OPTIONS = [
  { value: "", label: "All Report Statuses" },
  { value: "generated", label: "Official Report Generated" },
  { value: "ready", label: "Ready to Generate" },
  { value: "preliminary", label: "Preliminary / In Progress" },
];

const COMPLIANCE_BADGE_MAP = {
  compliant: { variant: "success", label: "Compliant" },
  non_compliant: { variant: "danger", label: "Non-Compliant" },
  requires_review: { variant: "warning", label: "Manual Review" },
  pending: { variant: "default", label: "Pending Evaluation" },
};

const REPORT_STATUS_MAP = {
  generated: { variant: "success", label: "Official Report" },
  ready: { variant: "primary", label: "Ready to Generate" },
  preliminary: { variant: "draft", label: "Preliminary" },
};

export const ReportsList = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [reports, setReports] = useState([]);
  const [summary, setSummary] = useState({
    totalAssessments: 0,
    generatedReports: 0,
    readyToGenerate: 0,
    preliminary: 0,
    compliant: 0,
    nonCompliant: 0,
    requiresReview: 0,
  });
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
  });

  const [searchInput, setSearchInput] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [complianceFilter, setComplianceFilter] = useState("");
  const [reportStatusFilter, setReportStatusFilter] = useState("");

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [generatingId, setGeneratingId] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);
  const [previewingId, setPreviewingId] = useState(null);
  const [pdfPreview, setPdfPreview] = useState({
    isOpen: false,
    url: null,
    filename: "",
    title: "",
  });

  // Debounce search query smoothly
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchTerm(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchReports = useCallback(
    async (page = 1) => {
      setIsLoading(true);
      setError(null);
      try {
        const params = { page, limit: 10 };
        if (searchTerm) params.search = searchTerm;
        if (complianceFilter) params.complianceStatus = complianceFilter;
        if (reportStatusFilter) params.reportStatus = reportStatusFilter;

        const data = await reportService.listReports(params);
        if (data.success) {
          setReports(data.reports || []);
          if (data.summary) setSummary(data.summary);
          setPagination(
            data.pagination || { total: 0, page: 1, limit: 10, totalPages: 1 }
          );
        }
      } catch (err) {
        const message = err.message || "Failed to load compliance reports.";
        setError(message);
        toast.error(message);
      } finally {
        setIsLoading(false);
      }
    },
    [searchTerm, complianceFilter, reportStatusFilter]
  );

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const params = { page: 1, limit: 10 };
        if (searchTerm) params.search = searchTerm;
        if (complianceFilter) params.complianceStatus = complianceFilter;
        if (reportStatusFilter) params.reportStatus = reportStatusFilter;

        const data = await reportService.listReports(params);
        if (active && data.success) {
          setReports(data.reports || []);
          if (data.summary) setSummary(data.summary);
          setPagination(
            data.pagination || { total: 0, page: 1, limit: 10, totalPages: 1 }
          );
          setError(null);
        }
      } catch (err) {
        if (active) {
          const message = err.message || "Failed to load compliance reports.";
          setError(message);
          toast.error(message);
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [searchTerm, complianceFilter, reportStatusFilter]);

  // Revoke any active PDF object URL when unmounting
  useEffect(() => {
    return () => {
      if (pdfPreview.url) {
        window.URL.revokeObjectURL(pdfPreview.url);
      }
    };
  }, [pdfPreview.url]);

  const handleClosePreview = () => {
    if (pdfPreview.url) {
      window.URL.revokeObjectURL(pdfPreview.url);
    }
    setPdfPreview({ isOpen: false, url: null, filename: "", title: "" });
  };

  const handleGenerateReport = async (item) => {
    if (generatingId) return;
    setGeneratingId(item.assessmentId);
    try {
      const res = await reportService.generateReport(item.assessmentId);
      if (res.success) {
        toast.success(res.message || "Official compliance report generated!");
        await fetchReports(pagination.page);
      }
    } catch (err) {
      toast.error(err.message || "Failed to generate report.");
    } finally {
      setGeneratingId(null);
    }
  };

  const handlePreviewPdf = async (item) => {
    if (previewingId) return;
    setPreviewingId(item.assessmentId);
    try {
      const { blob, filename } = await reportService.fetchAssessmentPdfBlob(
        item.assessmentId,
        "inline"
      );
      if (pdfPreview.url) {
        window.URL.revokeObjectURL(pdfPreview.url);
      }
      const objectUrl = window.URL.createObjectURL(blob);
      setPdfPreview({
        isOpen: true,
        url: objectUrl,
        filename,
        title: `${item.product?.productName || "Assessment"} — PDF Report`,
      });
    } catch (err) {
      toast.error(err.message || "Unable to open PDF report preview.");
    } finally {
      setPreviewingId(null);
    }
  };

  const handleDownloadPdf = async (item) => {
    if (downloadingId) return;
    setDownloadingId(item.assessmentId);
    try {
      const savedAs = await reportService.downloadAssessmentPdf(item.assessmentId);
      toast.success(`Downloaded ${savedAs}`);
    } catch (err) {
      toast.error(err.message || "Failed to download PDF report.");
    } finally {
      setDownloadingId(null);
    }
  };

  const handleClearFilters = () => {
    setSearchInput("");
    setSearchTerm("");
    setComplianceFilter("");
    setReportStatusFilter("");
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const hasActiveFilters = Boolean(searchTerm || complianceFilter || reportStatusFilter);

  return (
    <div className="space-y-6 pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Compliance Reports &amp; PDF Exports
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Generate official Legal Metrology reports, inspect statutory findings, preview PDFs, and download audit documentation.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            icon={RotateCw}
            onClick={() => fetchReports(pagination.page)}
            isLoading={isLoading}
          >
            Refresh
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={ExternalLink}
            onClick={() => navigate("/assessments")}
          >
            Go to Assessments
          </Button>
        </div>
      </div>

      {/* Live Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <Card className="p-4 border-slate-200/80">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
            Total Assessments
          </span>
          <span className="text-2xl font-bold text-slate-900 font-mono mt-1 block">
            {summary.totalAssessments}
          </span>
        </Card>

        <Card className="p-4 border-emerald-200/80 bg-emerald-50/30">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider">
              Official Reports
            </span>
            <FileCheck2 className="w-4 h-4 text-emerald-600" />
          </div>
          <span className="text-2xl font-bold text-emerald-900 font-mono mt-1 block">
            {summary.generatedReports}
          </span>
        </Card>

        <Card className="p-4 border-teal-200/80 bg-teal-50/30">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-teal-800 uppercase tracking-wider">
              Ready to Generate
            </span>
            <Sparkles className="w-4 h-4 text-teal-700" />
          </div>
          <span className="text-2xl font-bold text-teal-900 font-mono mt-1 block">
            {summary.readyToGenerate}
          </span>
        </Card>

        <Card className="p-4 border-slate-200/80">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider">
              Compliant
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <span className="text-2xl font-bold text-slate-900 font-mono mt-1 block">
            {summary.compliant}
          </span>
        </Card>

        <Card className="p-4 border-slate-200/80">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-rose-700 uppercase tracking-wider">
              Non-Compliant
            </span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <span className="text-2xl font-bold text-slate-900 font-mono mt-1 block">
            {summary.nonCompliant}
          </span>
        </Card>

        <Card className="p-4 border-slate-200/80">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-amber-700 uppercase tracking-wider">
              Manual Review
            </span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <span className="text-2xl font-bold text-slate-900 font-mono mt-1 block">
            {summary.requiresReview}
          </span>
        </Card>
      </div>

      {/* Filter & Search Bar */}
      <Card className="p-4 border-slate-200/80">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-5">
            <Input
              icon={Search}
              placeholder="Search by product, brand, barcode, or report ref..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              aria-label="Search reports"
            />
          </div>

          <div className="md:col-span-3">
            <Select
              placeholder=""
              options={COMPLIANCE_FILTER_OPTIONS}
              value={complianceFilter}
              onChange={(e) => setComplianceFilter(e.target.value)}
              aria-label="Filter by compliance status"
            />
          </div>

          <div className="md:col-span-3">
            <Select
              placeholder=""
              options={REPORT_STATUS_OPTIONS}
              value={reportStatusFilter}
              onChange={(e) => setReportStatusFilter(e.target.value)}
              aria-label="Filter by report status"
            />
          </div>

          <div className="md:col-span-1 flex justify-end">
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                icon={X}
                onClick={handleClearFilters}
                title="Clear all filters"
              >
                Clear
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Main Content */}
      {isLoading ? (
        <div className="py-20 flex justify-center">
          <LoadingSpinner size="lg" message="Loading compliance reports..." />
        </div>
      ) : error ? (
        <Card className="p-8 text-center border-rose-200 space-y-3 max-w-lg mx-auto">
          <div className="w-11 h-11 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900">Unable to Load Reports</h3>
          <p className="text-xs text-rose-600">{error}</p>
          <Button
            variant="outline"
            size="sm"
            icon={RotateCw}
            onClick={() => fetchReports(pagination.page)}
          >
            Retry
          </Button>
        </Card>
      ) : reports.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={hasActiveFilters ? "No matching reports found" : "No assessment reports available yet"}
          description={
            hasActiveFilters
              ? "Try adjusting your search query or clearing the status filters."
              : "Complete an assessment's OCR extraction and Legal Metrology compliance evaluation to generate your first official report."
          }
          actionLabel={hasActiveFilters ? "Clear Filters" : "View Assessments"}
          onAction={hasActiveFilters ? handleClearFilters : () => navigate("/assessments")}
        />
      ) : (
        <Card className="p-0 overflow-hidden border-slate-200/90">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-3.5 px-4">Product &amp; Report Ref</th>
                  <th className="py-3.5 px-4">Compliance Status</th>
                  <th className="py-3.5 px-4">Report Availability</th>
                  <th className="py-3.5 px-4">Generated / Checked</th>
                  {user?.role === "admin" && <th className="py-3.5 px-4">Inspector</th>}
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reports.map((item) => {
                  const compCfg =
                    COMPLIANCE_BADGE_MAP[item.complianceStatus] || COMPLIANCE_BADGE_MAP.pending;
                  const rptCfg =
                    REPORT_STATUS_MAP[item.reportStatus] || REPORT_STATUS_MAP.preliminary;
                  const isGeneratingThis = generatingId === item.assessmentId;
                  const isPreviewingThis = previewingId === item.assessmentId;
                  const isDownloadingThis = downloadingId === item.assessmentId;

                  return (
                    <tr
                      key={item.assessmentId}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      {/* Product & Reference */}
                      <td className="py-3.5 px-4 max-w-xs">
                        <div className="font-semibold text-slate-900 truncate">
                          {item.product?.productName || "Unspecified Product"}
                        </div>
                        <div className="flex items-center gap-2 mt-1 flex-wrap text-[11px] text-slate-500">
                          <span className="font-mono font-semibold text-teal-800">
                            {item.reportReference}
                          </span>
                          {item.product?.brand && <span>• {item.product.brand}</span>}
                          <Badge variant={item.product?.category || "other"} className="text-[10px] py-0 px-2">
                            {item.product?.category?.replace(/_/g, " ") || "other"}
                          </Badge>
                        </div>
                      </td>

                      {/* Compliance Verdict */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <Badge variant={compCfg.variant}>{compCfg.label}</Badge>
                          <div className="text-[11px] text-slate-500">
                            {item.totalRulesEvaluated > 0
                              ? `${item.complianceRate}% passed (${item.totalRulesEvaluated} rules)`
                              : `Stage: ${item.assessmentStatus?.replace(/_/g, " ")}`}
                          </div>
                        </div>
                      </td>

                      {/* Report Status */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <Badge variant={rptCfg.variant}>{rptCfg.label}</Badge>
                          {item.persistedReport?.reportType && (
                            <div className="text-[10px] text-slate-400 uppercase tracking-wide">
                              {item.persistedReport.reportType.replace(/_/g, " ")}
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Date */}
                      <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                        {item.persistedReport?.generatedAt ? (
                          <div>
                            <span className="font-medium text-slate-800 block">
                              {formatDate(item.persistedReport.generatedAt)}
                            </span>
                            <span className="text-[10px] text-slate-400">Official Snapshot</span>
                          </div>
                        ) : item.complianceCheckedAt ? (
                          <div>
                            <span className="font-medium text-slate-700 block">
                              {formatDate(item.complianceCheckedAt)}
                            </span>
                            <span className="text-[10px] text-slate-400">Compliance Checked</span>
                          </div>
                        ) : (
                          <div>
                            <span className="text-slate-500 block">
                              {formatDate(item.createdAt)}
                            </span>
                            <span className="text-[10px] text-slate-400">Created</span>
                          </div>
                        )}
                      </td>

                      {/* Creator (Admin view) */}
                      {user?.role === "admin" && (
                        <td className="py-3.5 px-4 text-slate-600 max-w-[140px] truncate">
                          <span title={item.createdBy?.email}>
                            {item.createdBy?.name || "System"}
                          </span>
                        </td>
                      )}

                      {/* Actions */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-end gap-2 flex-wrap">
                          {item.canGenerate && (
                            <Button
                              variant={item.reportStatus === "generated" ? "outline" : "primary"}
                              size="sm"
                              icon={FileCheck2}
                              onClick={() => handleGenerateReport(item)}
                              isLoading={isGeneratingThis}
                              disabled={Boolean(generatingId)}
                              title={
                                item.reportStatus === "generated"
                                  ? "Regenerate persisted report snapshot"
                                  : "Generate official report"
                              }
                            >
                              {item.reportStatus === "generated" ? "Regenerate" : "Generate"}
                            </Button>
                          )}

                          {item.canDownloadPdf ? (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                icon={FileText}
                                onClick={() => navigate(`/assessments/${item.assessmentId}/report`)}
                                title="Open persisted report snapshot"
                              >
                                View
                              </Button>

                              <Button
                                variant="outline"
                                size="sm"
                                icon={Eye}
                                onClick={() => handlePreviewPdf(item)}
                                isLoading={isPreviewingThis}
                                disabled={Boolean(previewingId) || Boolean(downloadingId)}
                                title="Preview PDF from persisted snapshot"
                              >
                                PDF
                              </Button>

                              <Button
                                variant="outline"
                                size="sm"
                                icon={Download}
                                onClick={() => handleDownloadPdf(item)}
                                isLoading={isDownloadingThis}
                                disabled={Boolean(downloadingId) || Boolean(previewingId)}
                                title="Download PDF from persisted snapshot"
                              >
                                Download
                              </Button>
                            </>
                          ) : (
                            <Button
                              variant="ghost"
                              size="sm"
                              icon={ExternalLink}
                              onClick={() => navigate(`/assessments/${item.assessmentId}`)}
                              title="Open assessment workflow"
                            >
                              Assessment
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/50 flex items-center justify-between text-xs text-slate-600">
              <span>
                Showing page <strong>{pagination.page}</strong> of{" "}
                <strong>{pagination.totalPages}</strong> ({pagination.total} total)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  icon={ChevronLeft}
                  disabled={pagination.page <= 1 || isLoading}
                  onClick={() => fetchReports(pagination.page - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  icon={ChevronRight}
                  disabled={pagination.page >= pagination.totalPages || isLoading}
                  onClick={() => fetchReports(pagination.page + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* In-Browser Authenticated PDF Viewer */}
      <PdfPreviewModal
        isOpen={pdfPreview.isOpen}
        onClose={handleClosePreview}
        pdfUrl={pdfPreview.url}
        filename={pdfPreview.filename}
        title={pdfPreview.title}
      />
    </div>
  );
};

export default ReportsList;
