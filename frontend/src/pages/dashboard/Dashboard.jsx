import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import useAuth from "../../context/useAuth";
import dashboardService from "../../services/dashboardService";
import {
  ClipboardCheck,
  CheckCircle2,
  AlertTriangle,
  Layers,
  Package,
  Scale,
  PlusCircle,
  ArrowRight,
  RotateCw,
  ShieldCheck,
  Sparkles,
  FileSearch,
  AlertCircle,
  Eye,
  User,
  Plus,
  Clock,
  XCircle,
} from "lucide-react";
import Card, { CardHeader } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import LoadingSpinner from "../../components/ui/LoadingSpinner";
import EmptyState from "../../components/ui/EmptyState";
import toast from "react-hot-toast";

const STATUS_CONFIGS = [
  { key: "draft", label: "Draft", color: "bg-slate-300", badgeVariant: "draft" },
  { key: "uploaded", label: "Uploaded", color: "bg-sky-400", badgeVariant: "uploaded" },
  { key: "processing", label: "Processing", color: "bg-teal-500", badgeVariant: "processing" },
  { key: "extraction_review", label: "Extraction Review", color: "bg-cyan-500", badgeVariant: "extraction_review" },
  { key: "ready_for_validation", label: "Ready for Validation", color: "bg-teal-600", badgeVariant: "ready_for_validation" },
  { key: "validation_completed", label: "Validation Completed", color: "bg-emerald-500", badgeVariant: "validation_completed" },
  { key: "manual_review", label: "Manual Review", color: "bg-amber-500", badgeVariant: "manual_review" },
  { key: "failed", label: "Failed", color: "bg-rose-500", badgeVariant: "failed" },
];

const COMPLIANCE_CONFIGS = [
  { key: "compliant", label: "Compliant", color: "bg-emerald-500", text: "text-emerald-700", bg: "bg-emerald-50/70 border-emerald-200/80" },
  { key: "non_compliant", label: "Non-Compliant", color: "bg-rose-500", text: "text-rose-700", bg: "bg-rose-50/70 border-rose-200/80" },
  { key: "requires_review", label: "Manual Review", color: "bg-amber-500", text: "text-amber-700", bg: "bg-amber-50/70 border-amber-200/80" },
  { key: "pending", label: "Not Evaluated Yet", color: "bg-slate-300", text: "text-slate-600", bg: "bg-slate-50 border-slate-200/80" },
];

export const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const [dashboardData, setDashboardData] = useState({
    overview: {
      totalAssessments: 0,
      totalProducts: 0,
      totalRules: null,
      completedAssessments: 0,
      pendingAssessments: 0,
      processingAssessments: 0,
      failedAssessments: 0,
      inProgressAssessments: 0,
      pendingActionAssessments: 0,
      compliantAssessments: 0,
      nonCompliantAssessments: 0,
      manualReviewAssessments: 0,
    },
    statusDistribution: {
      draft: 0,
      uploaded: 0,
      processing: 0,
      extraction_review: 0,
      ready_for_validation: 0,
      validation_completed: 0,
      manual_review: 0,
      failed: 0,
    },
    complianceDistribution: {
      compliant: 0,
      non_compliant: 0,
      requires_review: 0,
      pending: 0,
    },
    actionableItems: {
      extractionReview: 0,
      readyForValidation: 0,
      manualReview: 0,
      failedProcessing: 0,
    },
    recentAssessments: [],
    recentActivity: [],
  });

  useEffect(() => {
    let active = true;
    const loadDashboard = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const data = await dashboardService.getDashboardData({
          role: user?.role || "inspector",
        });
        if (active) {
          setDashboardData(data);
        }
      } catch (err) {
        if (active) {
          const message =
            err.response?.data?.message || err.message || "Failed to load dashboard metrics";
          setError(message);
          toast.error(message);
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };

    loadDashboard();
    return () => {
      active = false;
    };
  }, [user]);

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    try {
      const data = await dashboardService.getDashboardData({
        role: user?.role || "inspector",
      });
      setDashboardData(data);
      toast.success("Dashboard metrics refreshed");
    } catch (err) {
      const message =
        err.response?.data?.message || err.message || "Failed to load dashboard metrics";
      toast.error(message);
    } finally {
      setIsRefreshing(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return "—";
    return new Date(dateString).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const {
    overview,
    statusDistribution,
    complianceDistribution,
    actionableItems,
    recentAssessments,
    recentActivity,
  } = dashboardData;
  const totalAssessments = overview.totalAssessments || 0;
  const totalEvaluatedCompliance =
    (complianceDistribution?.compliant || 0) +
    (complianceDistribution?.non_compliant || 0) +
    (complianceDistribution?.requires_review || 0) +
    (complianceDistribution?.pending || 0);
  const totalPendingAction =
    actionableItems.extractionReview +
    actionableItems.readyForValidation +
    actionableItems.manualReview +
    actionableItems.failedProcessing;

  if (isLoading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center">
        <LoadingSpinner size="lg" message="Loading compliance dashboard metrics..." />
      </div>
    );
  }

  if (error && !dashboardData.recentAssessments.length) {
    return (
      <div className="p-8 text-center bg-white rounded-2xl border border-rose-200 shadow-2xs space-y-4 my-8 max-w-lg mx-auto">
        <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-slate-900">Unable to load dashboard</h3>
        <p className="text-xs text-rose-600">{error}</p>
        <Button
          variant="outline"
          size="sm"
          icon={RotateCw}
          onClick={() => {
            setIsLoading(true);
            dashboardService
              .getDashboardData({ role: user?.role || "inspector" })
              .then((data) => {
                setDashboardData(data);
                setError(null);
              })
              .catch((err) => {
                setError(err.message || "Failed to load");
              })
              .finally(() => setIsLoading(false));
          }}
        >
          Retry Loading
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-12">
      {/* 1. Welcome Executive Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-slate-950 via-slate-900 to-teal-950 text-white p-6 sm:p-8 border border-slate-800/80 shadow-md">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/10 border border-teal-400/20 text-teal-300 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-teal-400" />
              <span>Legal Metrology (Packaged Commodities) Rules, 2011</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white flex items-center gap-2">
              Welcome back, {user?.name || "User"}
              {user?.role === "admin" ? (
                <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-teal-800/60 border border-teal-500/30 text-teal-200">
                  Administrator
                </span>
              ) : (
                <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-slate-300">
                  Inspector
                </span>
              )}
            </h1>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-xl">
              Conduct label statutory compliance reviews, verify AI vision OCR extractions, and inspect regulatory conformity against Indian packaged commodity standards.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              onClick={handleManualRefresh}
              disabled={isRefreshing}
              className="p-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700 text-slate-300 hover:text-white transition-all disabled:opacity-50"
              title="Refresh Dashboard Metrics"
            >
              <RotateCw className={`w-4 h-4 ${isRefreshing ? "animate-spin text-teal-400" : ""}`} />
            </button>

            <Button
              variant="white"
              icon={PlusCircle}
              onClick={() => navigate("/products?action=new")}
            >
              Add Product
            </Button>

            <Button
              variant="primary"
              icon={ClipboardCheck}
              onClick={() => navigate("/assessments?action=new")}
            >
              Create Assessment
            </Button>
          </div>
        </div>

        {/* Decorative Background Glow */}
        <div className="absolute -right-12 -bottom-12 w-64 h-64 bg-teal-600/10 rounded-full blur-3xl pointer-events-none" />
      </div>

      {/* 2. Real Metrics Overview Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
        {/* Card 1: Total Assessments */}
        <Card
          hover
          className="cursor-pointer border-slate-200/80 transition-all hover:border-teal-300 group"
          onClick={() => navigate("/assessments")}
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-100 flex items-center justify-center text-teal-700 group-hover:scale-105 transition-transform">
              <ClipboardCheck className="w-5 h-5" />
            </div>
            <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-teal-700 transition-colors" />
          </div>
          <div className="mt-3">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
              Total Assessments
            </span>
            <h3 className="text-2xl font-bold text-slate-900 tracking-tight mt-0.5">
              {overview.totalAssessments}
            </h3>
            <span className="text-[10px] text-slate-400 block mt-1 truncate">
              {user?.role === "admin" ? "All platform runs" : "Created by you"}
            </span>
          </div>
        </Card>

        {/* Card 2: Completed Assessments */}
        <Card
          hover
          className="cursor-pointer border-slate-200/80 transition-all hover:border-emerald-300 group"
          onClick={() => navigate("/assessments?status=validation_completed")}
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-700 group-hover:scale-105 transition-transform">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-emerald-700 transition-colors" />
          </div>
          <div className="mt-3">
            <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider block">
              Validation Done
            </span>
            <h3 className="text-2xl font-bold text-slate-900 tracking-tight mt-0.5">
              {overview.completedAssessments}
            </h3>
            <span className="text-[10px] text-emerald-600 block mt-1 truncate">
              Evaluated & sealed
            </span>
          </div>
        </Card>

        {/* Card 3: Pending Action */}
        <Card
          hover
          className="cursor-pointer border-slate-200/80 transition-all hover:border-amber-300 group"
          onClick={() => navigate("/assessments")}
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-700 group-hover:scale-105 transition-transform">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-amber-700 transition-colors" />
          </div>
          <div className="mt-3">
            <span className="text-[11px] font-bold text-amber-800 uppercase tracking-wider block">
              Action Required
            </span>
            <h3 className="text-2xl font-bold text-slate-900 tracking-tight mt-0.5">
              {overview.pendingActionAssessments}
            </h3>
            <span className="text-[10px] text-amber-600 block mt-1 truncate">
              Review or verify
            </span>
          </div>
        </Card>

        {/* Card 4: In Progress Pipeline */}
        <Card
          hover
          className="cursor-pointer border-slate-200/80 transition-all hover:border-cyan-300 group"
          onClick={() => navigate("/assessments")}
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-cyan-50 border border-cyan-100 flex items-center justify-center text-cyan-700 group-hover:scale-105 transition-transform">
              <Layers className="w-5 h-5" />
            </div>
            <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-cyan-700 transition-colors" />
          </div>
          <div className="mt-3">
            <span className="text-[11px] font-bold text-cyan-800 uppercase tracking-wider block">
              In-Flight Pipeline
            </span>
            <h3 className="text-2xl font-bold text-slate-900 tracking-tight mt-0.5">
              {overview.inProgressAssessments}
            </h3>
            <span className="text-[10px] text-slate-400 block mt-1 truncate">
              Draft / OCR queued
            </span>
          </div>
        </Card>

        {/* Card 5: Registered Products */}
        <Card
          hover
          className="cursor-pointer border-slate-200/80 transition-all hover:border-teal-300 group"
          onClick={() => navigate("/products")}
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 group-hover:scale-105 transition-transform">
              <Package className="w-5 h-5" />
            </div>
            <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-teal-700 transition-colors" />
          </div>
          <div className="mt-3">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
              Product Catalog
            </span>
            <h3 className="text-2xl font-bold text-slate-900 tracking-tight mt-0.5">
              {overview.totalProducts}
            </h3>
            <span className="text-[10px] text-slate-400 block mt-1 truncate">
              Active commodities
            </span>
          </div>
        </Card>

        {/* Card 6: Role Specific Metric (Legal Rules for Admin, Manual Reviews for Inspector) */}
        {user?.role === "admin" ? (
          <Card
            hover
            className="cursor-pointer border-slate-200/80 transition-all hover:border-teal-300 group"
            onClick={() => navigate("/rules")}
          >
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200/80 flex items-center justify-center text-teal-800 group-hover:scale-105 transition-transform">
                <Scale className="w-5 h-5" />
              </div>
              <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-teal-700 transition-colors" />
            </div>
            <div className="mt-3">
              <span className="text-[11px] font-bold text-teal-800 uppercase tracking-wider block">
                Statutory Rules
              </span>
              <h3 className="text-2xl font-bold text-slate-900 tracking-tight mt-0.5">
                {overview.totalRules !== null ? overview.totalRules : "—"}
              </h3>
              <span className="text-[10px] text-teal-700 block mt-1 truncate">
                Legal Metrology engine
              </span>
            </div>
          </Card>
        ) : (
          <Card
            hover
            className="cursor-pointer border-slate-200/80 transition-all hover:border-amber-300 group"
            onClick={() => navigate("/assessments?status=manual_review")}
          >
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 group-hover:scale-105 transition-transform">
                <FileSearch className="w-5 h-5" />
              </div>
              <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-amber-700 transition-colors" />
            </div>
            <div className="mt-3">
              <span className="text-[11px] font-bold text-amber-800 uppercase tracking-wider block">
                Manual Review
              </span>
              <h3 className="text-2xl font-bold text-slate-900 tracking-tight mt-0.5">
                {statusDistribution.manual_review}
              </h3>
              <span className="text-[10px] text-amber-600 block mt-1 truncate">
                Physical inspect flags
              </span>
            </div>
          </Card>
        )}
      </div>

      {/* 3. Action Required Alert Panel */}
      <Card className="border-slate-200/90 shadow-2xs">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 tracking-tight">
                Pending Action Items
              </h3>
              <p className="text-xs text-slate-500">
                Packaging assessment stages requiring inspector verification or compliance execution
              </p>
            </div>
          </div>

          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
            {totalPendingAction} total tasks
          </span>
        </div>

        {totalPendingAction === 0 ? (
          <div className="py-8 text-center space-y-2">
            <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h4 className="text-xs font-bold text-slate-900">All Assessments Up to Date</h4>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              There are currently no product packaging assessments waiting for extraction review, compliance validation, or manual inspection.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-4">
            {/* Tile 1: Extractions Awaiting Review */}
            <div
              onClick={() => navigate("/assessments?status=extraction_review")}
              className={`p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
                actionableItems.extractionReview > 0
                  ? "bg-cyan-50/40 border-cyan-200 hover:border-cyan-300 hover:shadow-xs"
                  : "bg-slate-50/50 border-slate-200 opacity-60"
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">
                    Extractions Awaiting Review
                  </span>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-cyan-100 text-cyan-800 font-mono">
                    {actionableItems.extractionReview}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                  OCR extracted declarations from packaging photos ready for human reviewer audit and approval.
                </p>
              </div>
              <div className="mt-4 flex items-center justify-between text-xs font-semibold text-cyan-800">
                <span>Review Extractions</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </div>

            {/* Tile 2: Ready for Legal Metrology Validation */}
            <div
              onClick={() => navigate("/assessments?status=ready_for_validation")}
              className={`p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
                actionableItems.readyForValidation > 0
                  ? "bg-teal-50/40 border-teal-200 hover:border-teal-300 hover:shadow-xs"
                  : "bg-slate-50/50 border-slate-200 opacity-60"
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">
                    Ready for Compliance Check
                  </span>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 font-mono">
                    {actionableItems.readyForValidation}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                  Approved extractions ready to run against Legal Metrology Rules, 2011 statutory rule sets.
                </p>
              </div>
              <div className="mt-4 flex items-center justify-between text-xs font-semibold text-teal-800">
                <span>Evaluate Compliance</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </div>

            {/* Tile 3: Flagged for Manual Review */}
            <div
              onClick={() => navigate("/assessments?status=manual_review")}
              className={`p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
                actionableItems.manualReview > 0
                  ? "bg-amber-50/40 border-amber-200 hover:border-amber-300 hover:shadow-xs"
                  : "bg-slate-50/50 border-slate-200 opacity-60"
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">
                    Manual Verification Flags
                  </span>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-mono">
                    {actionableItems.manualReview}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                  Statutory rules flagged for low-confidence OCR or physical tare/seal verification.
                </p>
              </div>
              <div className="mt-4 flex items-center justify-between text-xs font-semibold text-amber-800">
                <span>Inspect Flagged Items</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </div>

            {/* Tile 4: Failed Processing (if any) */}
            {actionableItems.failedProcessing > 0 && (
              <div
                onClick={() => navigate("/assessments?status=failed")}
                className="p-4 rounded-xl border bg-rose-50/40 border-rose-200 hover:border-rose-300 hover:shadow-xs transition-all cursor-pointer flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-rose-900">
                      Processing Failures
                    </span>
                    <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-mono">
                      {actionableItems.failedProcessing}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                    Packaging image analysis or OCR extraction encountered issues requiring re-ingestion.
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between text-xs font-semibold text-rose-800">
                  <span>View Failed Items</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </div>
            )}
          </div>
        )}
      </Card>

      {/* 4. Status & Compliance Distribution Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 border-slate-200/90 shadow-2xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 tracking-tight">
                Assessment Workflow Status Distribution
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Live lifecycle breakdown of assessments across statutory verification stages
              </p>
            </div>

            <Link
              to="/assessments"
              className="text-xs font-semibold text-teal-700 hover:text-teal-800 inline-flex items-center gap-1 self-start sm:self-auto"
            >
              <span>Browse all</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {totalAssessments === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              No assessment runs recorded yet. Start by creating your first packaging review.
            </div>
          ) : (
            <div className="pt-4 space-y-4">
              {/* Visual Multi-Segment Proportional Distribution Bar */}
              <div className="w-full h-3.5 bg-slate-100 rounded-full overflow-hidden flex shadow-inner">
                {STATUS_CONFIGS.map((cfg) => {
                  const count = statusDistribution[cfg.key] || 0;
                  if (count === 0) return null;
                  const percentage = ((count / totalAssessments) * 100).toFixed(1);
                  return (
                    <div
                      key={cfg.key}
                      style={{ width: `${percentage}%` }}
                      className={`${cfg.color} h-full transition-all duration-300 relative group cursor-pointer`}
                      title={`${cfg.label}: ${count} (${percentage}%)`}
                      onClick={() => navigate(`/assessments?status=${cfg.key}`)}
                    />
                  );
                })}
              </div>

              {/* Interactive Status Distribution Pills Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                {STATUS_CONFIGS.map((cfg) => {
                  const count = statusDistribution[cfg.key] || 0;
                  const percentage = totalAssessments > 0 ? ((count / totalAssessments) * 100).toFixed(0) : 0;
                  return (
                    <button
                      key={cfg.key}
                      type="button"
                      onClick={() => navigate(`/assessments?status=${cfg.key}`)}
                      className="p-2.5 rounded-xl border border-slate-200/80 bg-white hover:bg-slate-50 text-left transition-all hover:border-teal-300 group"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full ${cfg.color} shrink-0`} />
                        <span className="text-[10px] font-bold text-slate-600 truncate block group-hover:text-teal-800">
                          {cfg.label}
                        </span>
                      </div>
                      <div className="mt-1 flex items-baseline justify-between">
                        <span className="text-base font-bold text-slate-900 font-mono">
                          {count}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {percentage}%
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </Card>

        {/* Compliance Status Distribution Card */}
        <Card className="border-slate-200/90 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="border-b border-slate-100 pb-4">
              <h3 className="text-sm font-bold text-slate-900 tracking-tight">
                Compliance Status Distribution
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Statutory evaluation outcomes across assessments
              </p>
            </div>

            {totalAssessments === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                Compliance verdicts appear after rules evaluation.
              </div>
            ) : (
              <div className="pt-4 space-y-3">
                <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden flex shadow-inner">
                  {COMPLIANCE_CONFIGS.map((cfg) => {
                    const count = complianceDistribution?.[cfg.key] || 0;
                    if (count === 0 || totalEvaluatedCompliance === 0) return null;
                    const pct = ((count / totalEvaluatedCompliance) * 100).toFixed(1);
                    return (
                      <div
                        key={cfg.key}
                        style={{ width: `${pct}%` }}
                        className={`${cfg.color} h-full transition-all duration-300`}
                        title={`${cfg.label}: ${count} (${pct}%)`}
                      />
                    );
                  })}
                </div>

                <div className="space-y-2 pt-1">
                  {COMPLIANCE_CONFIGS.map((cfg) => {
                    const count = complianceDistribution?.[cfg.key] || 0;
                    const pct =
                      totalEvaluatedCompliance > 0
                        ? ((count / totalEvaluatedCompliance) * 100).toFixed(0)
                        : 0;
                    return (
                      <div
                        key={cfg.key}
                        className={`px-3 py-2 rounded-xl border ${cfg.bg} flex items-center justify-between text-xs`}
                      >
                        <div className="flex items-center gap-2">
                          <span className={`w-2.5 h-2.5 rounded-full ${cfg.color} shrink-0`} />
                          <span className={`font-semibold ${cfg.text}`}>{cfg.label}</span>
                        </div>
                        <div className="flex items-center gap-2 font-mono">
                          <span className="font-bold text-slate-900">{count}</span>
                          <span className="text-[10px] text-slate-500">({pct}%)</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* 5. Recent Assessments & Recent Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-2 border-slate-200/90 shadow-2xs">
        <CardHeader
          title="Recent Assessments"
          subtitle="Most recent packaging compliance inspection runs"
          action={
            <Link
              to="/assessments"
              className="text-xs font-semibold text-teal-700 hover:text-teal-800 inline-flex items-center gap-1"
            >
              View all ({overview.totalAssessments}) <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          }
        />

        {recentAssessments.length === 0 ? (
          <EmptyState
            icon={ClipboardCheck}
            title="No assessments created yet"
            description="Start by registering a product and running your first label compliance assessment."
            actionLabel="Create Assessment"
            onAction={() => navigate("/assessments?action=new")}
          />
        ) : (
          <div className="overflow-x-auto mt-2">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/50 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-3">Product Name & Brand</th>
                  <th className="py-3 px-3">Category</th>
                  <th className="py-3 px-3 text-center">Packaging Images</th>
                  <th className="py-3 px-3">Lifecycle Status</th>
                  <th className="py-3 px-3">Created Date</th>
                  {user?.role === "admin" && (
                    <th className="py-3 px-3">Created By</th>
                  )}
                  <th className="py-3 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentAssessments.map((assessment) => (
                  <tr
                    key={assessment._id}
                    className="hover:bg-slate-50/70 transition-colors cursor-pointer group"
                    onClick={() => navigate(`/assessments/${assessment._id}`)}
                  >
                    {/* Product Name */}
                    <td className="py-3 px-3 max-w-xs">
                      <div className="font-semibold text-slate-900 group-hover:text-teal-700 transition-colors truncate">
                        {assessment.product?.productName || "Unknown Product"}
                      </div>
                      {assessment.product?.brand && (
                        <span className="text-[11px] text-slate-400 block truncate">
                          Brand: {assessment.product.brand}
                        </span>
                      )}
                    </td>

                    {/* Category */}
                    <td className="py-3 px-3">
                      <Badge variant={assessment.product?.category || "other"} className="text-[10px]">
                        {assessment.product?.category?.replace(/_/g, " ") || "other"}
                      </Badge>
                    </td>

                    {/* Images count */}
                    <td className="py-3 px-3 text-center">
                      <span className="font-mono text-slate-600 bg-slate-100 px-2 py-0.5 rounded text-[11px]">
                        {assessment.images?.length || 0} / 5
                      </span>
                    </td>

                    {/* Status */}
                    <td className="py-3 px-3">
                      <Badge variant={assessment.assessmentStatus}>
                        {assessment.assessmentStatus?.replace(/_/g, " ")}
                      </Badge>
                    </td>

                    {/* Created Date */}
                    <td className="py-3 px-3 text-slate-500 whitespace-nowrap">
                      {formatDate(assessment.createdAt)}
                    </td>

                    {/* Owner (Admin only) */}
                    {user?.role === "admin" && (
                      <td className="py-3 px-3 text-slate-500 max-w-[120px] truncate">
                        <span className="inline-flex items-center gap-1 text-[11px]" title={assessment.createdBy?.email}>
                          <User className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="truncate">{assessment.createdBy?.name || "System"}</span>
                        </span>
                      </td>
                    )}

                    {/* Action */}
                    <td className="py-3 px-3 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/assessments/${assessment._id}`);
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-teal-700 hover:bg-teal-50 transition-colors inline-flex items-center gap-1"
                        title="View Assessment Details"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Recent Activity Timeline */}
      <Card className="border-slate-200/90 shadow-2xs">
        <CardHeader
          title="Recent Activity"
          subtitle="Latest audit milestones recorded in MongoDB"
        />
        {recentActivity.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            No recent activity recorded yet.
          </div>
        ) : (
          <div className="space-y-3 pt-1">
            {recentActivity.map((event, idx) => {
              const isFailure = event.type === "extraction_failed" || event.status === "non_compliant";
              const isSuccess = event.status === "compliant" || event.type === "extraction_approved";
              return (
                <button
                  key={`${event.assessmentId}-${event.type}-${idx}`}
                  type="button"
                  onClick={() => navigate(`/assessments/${event.assessmentId}`)}
                  className="w-full text-left p-3 rounded-xl border border-slate-200/70 hover:border-teal-300 hover:bg-slate-50/70 transition-all flex items-start gap-3"
                >
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                      isFailure
                        ? "bg-rose-50 text-rose-600"
                        : isSuccess
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-teal-50 text-teal-700"
                    }`}
                  >
                    {isFailure ? (
                      <XCircle className="w-4 h-4" />
                    ) : isSuccess ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      <Clock className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-slate-800 truncate">
                      {event.title}
                    </p>
                    <div className="flex items-center justify-between gap-2 mt-1 text-[10px] text-slate-400">
                      <span className="uppercase font-semibold">
                        {String(event.status || "").replace(/_/g, " ")}
                      </span>
                      <span>
                        {event.timestamp
                          ? new Date(event.timestamp).toLocaleString("en-IN", {
                              dateStyle: "short",
                              timeStyle: "short",
                            })
                          : "—"}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </Card>
      </div>

      {/* 6. Quick Action Navigation Panel */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <button
          type="button"
          onClick={() => navigate("/assessments?action=new")}
          className="p-4 rounded-xl border border-slate-200/80 bg-white hover:bg-teal-50/40 hover:border-teal-300 text-left transition-all shadow-2xs group flex flex-col justify-between"
        >
          <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center group-hover:scale-105 transition-transform">
            <Plus className="w-4 h-4" />
          </div>
          <div className="mt-3">
            <span className="text-xs font-bold text-slate-900 block group-hover:text-teal-800">
              New Assessment
            </span>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              Inspect package photos
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate("/products?action=new")}
          className="p-4 rounded-xl border border-slate-200/80 bg-white hover:bg-teal-50/40 hover:border-teal-300 text-left transition-all shadow-2xs group flex flex-col justify-between"
        >
          <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center group-hover:scale-105 transition-transform">
            <Package className="w-4 h-4" />
          </div>
          <div className="mt-3">
            <span className="text-xs font-bold text-slate-900 block group-hover:text-teal-800">
              Add Product
            </span>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              Register commodity
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate("/assessments?status=extraction_review")}
          className="p-4 rounded-xl border border-slate-200/80 bg-white hover:bg-cyan-50/40 hover:border-cyan-300 text-left transition-all shadow-2xs group flex flex-col justify-between"
        >
          <div className="w-8 h-8 rounded-lg bg-cyan-50 text-cyan-700 flex items-center justify-center group-hover:scale-105 transition-transform">
            <FileSearch className="w-4 h-4" />
          </div>
          <div className="mt-3">
            <span className="text-xs font-bold text-slate-900 block group-hover:text-cyan-800">
              Review Extractions
            </span>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              Verify detected OCR
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate("/products")}
          className="p-4 rounded-xl border border-slate-200/80 bg-white hover:bg-slate-100/60 hover:border-slate-300 text-left transition-all shadow-2xs group flex flex-col justify-between"
        >
          <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center group-hover:scale-105 transition-transform">
            <Layers className="w-4 h-4" />
          </div>
          <div className="mt-3">
            <span className="text-xs font-bold text-slate-900 block">
              Product Catalog
            </span>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              View all products
            </span>
          </div>
        </button>

        {user?.role === "admin" ? (
          <button
            type="button"
            onClick={() => navigate("/rules")}
            className="p-4 rounded-xl border border-slate-200/80 bg-white hover:bg-teal-50/40 hover:border-teal-300 text-left transition-all shadow-2xs group flex flex-col justify-between"
          >
            <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-800 flex items-center justify-center group-hover:scale-105 transition-transform">
              <Scale className="w-4 h-4" />
            </div>
            <div className="mt-3">
              <span className="text-xs font-bold text-slate-900 block group-hover:text-teal-800">
                Legal Rules
              </span>
              <span className="text-[10px] text-slate-400 block mt-0.5">
                Manage statutory rules
              </span>
            </div>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => navigate("/assessments?status=manual_review")}
            className="p-4 rounded-xl border border-slate-200/80 bg-white hover:bg-amber-50/40 hover:border-amber-300 text-left transition-all shadow-2xs group flex flex-col justify-between"
          >
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center group-hover:scale-105 transition-transform">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div className="mt-3">
              <span className="text-xs font-bold text-slate-900 block group-hover:text-amber-800">
                Manual Verification
              </span>
              <span className="text-[10px] text-slate-400 block mt-0.5">
                Inspect physical flags
              </span>
            </div>
          </button>
        )}

        <button
          type="button"
          onClick={() => navigate("/profile")}
          className="p-4 rounded-xl border border-slate-200/80 bg-white hover:bg-slate-100/60 hover:border-slate-300 text-left transition-all shadow-2xs group flex flex-col justify-between"
        >
          <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center group-hover:scale-105 transition-transform">
            <User className="w-4 h-4" />
          </div>
          <div className="mt-3">
            <span className="text-xs font-bold text-slate-900 block">
              User Profile
            </span>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              Account credentials
            </span>
          </div>
        </button>
      </div>
    </div>
  );
};

export default Dashboard;
