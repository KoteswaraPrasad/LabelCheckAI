import { useState, useEffect, useCallback } from "react";
import ruleService from "../../services/ruleService";
import RuleFormModal from "./RuleFormModal";
import RuleDetailModal from "./RuleDetailModal";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Select from "../../components/ui/Select";
import Badge from "../../components/ui/Badge";
import Modal from "../../components/ui/Modal";
import Card from "../../components/ui/Card";
import LoadingSpinner from "../../components/ui/LoadingSpinner";
import EmptyState from "../../components/ui/EmptyState";
import {
  Scale,
  Plus,
  Search,
  Eye,
  Edit2,
  Trash2,
  Power,
  RotateCcw,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Check,
} from "lucide-react";
import toast from "react-hot-toast";

const CATEGORY_FILTER_OPTIONS = [
  { value: "", label: "All Categories" },
  { value: "packaged_food", label: "Packaged Food" },
  { value: "cosmetics_personal_care", label: "Cosmetics & Personal Care" },
  { value: "household_cleaning", label: "Household Cleaning" },
  { value: "consumer_electronics", label: "Consumer Electronics" },
  { value: "other", label: "Other Commodities" },
];

const RULE_TYPE_FILTER_OPTIONS = [
  { value: "", label: "All Rule Types" },
  { value: "presence", label: "Presence" },
  { value: "format", label: "Format" },
  { value: "range", label: "Range" },
  { value: "cross_reference", label: "Cross Reference" },
  { value: "custom", label: "Custom Logic" },
];

const SEVERITY_FILTER_OPTIONS = [
  { value: "", label: "All Severities" },
  { value: "mandatory", label: "Mandatory" },
  { value: "recommended", label: "Recommended" },
  { value: "informational", label: "Informational" },
];

const STATUS_FILTER_OPTIONS = [
  { value: "", label: "All Statuses" },
  { value: "true", label: "Active Only" },
  { value: "false", label: "Inactive Only" },
];

const VERIFIED_FILTER_OPTIONS = [
  { value: "", label: "All Verification" },
  { value: "true", label: "Verified Only" },
  { value: "false", label: "Unverified Only" },
];

export const RuleList = () => {
  const [rules, setRules] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 15,
    totalPages: 1,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters State
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedRuleType, setSelectedRuleType] = useState("");
  const [selectedSeverity, setSelectedSeverity] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");
  const [selectedVerified, setSelectedVerified] = useState("");

  // Global Statistics State (computed from all rules dataset)
  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    inactive: 0,
    verified: 0,
  });

  // Modals state
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isStatusConfirmOpen, setIsStatusConfirmOpen] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [currentRule, setCurrentRule] = useState(null);
  const [isActionLoading, setIsActionLoading] = useState(false);

  // Fetch full stats by querying total counts without filters
  const fetchGlobalStats = useCallback(async () => {
    try {
      const data = await ruleService.getAllRules({ limit: 100 });
      if (data.success && Array.isArray(data.rules)) {
        const all = data.rules;
        setStats({
          total: data.total || all.length,
          active: all.filter((r) => r.isActive).length,
          inactive: all.filter((r) => !r.isActive).length,
          verified: all.filter((r) => r.isVerified).length,
        });
      }
    } catch {
      // Ignore background stats fetch errors
    }
  }, []);

  // Fetch rules with current filters and pagination
  const fetchRules = useCallback(async (page = 1) => {
    setIsLoading(true);
    setError(null);
    try {
      const params = {
        page,
        limit: 15,
      };

      if (searchTerm.trim()) params.search = searchTerm.trim();
      if (selectedCategory) params.category = selectedCategory;
      if (selectedRuleType) params.ruleType = selectedRuleType;
      if (selectedSeverity) params.severity = selectedSeverity;
      if (selectedStatus) params.isActive = selectedStatus;
      if (selectedVerified) params.isVerified = selectedVerified;

      const data = await ruleService.getAllRules(params);
      if (data.success) {
        setRules(data.rules || []);
        setPagination({
          total: data.total || 0,
          page: data.currentPage || page,
          limit: 15,
          totalPages: data.totalPages || 1,
        });
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || "Failed to load legal rules";
      setError(msg);
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  }, [searchTerm, selectedCategory, selectedRuleType, selectedSeverity, selectedStatus, selectedVerified]);

  useEffect(() => {
    let active = true;
    const loadData = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const params = { page: 1, limit: 15 };
        if (searchTerm.trim()) params.search = searchTerm.trim();
        if (selectedCategory) params.category = selectedCategory;
        if (selectedRuleType) params.ruleType = selectedRuleType;
        if (selectedSeverity) params.severity = selectedSeverity;
        if (selectedStatus) params.isActive = selectedStatus;
        if (selectedVerified) params.isVerified = selectedVerified;

        const [rulesRes, statsRes] = await Promise.all([
          ruleService.getAllRules(params),
          ruleService.getAllRules({ limit: 100 }),
        ]);

        if (active && rulesRes.success) {
          setRules(rulesRes.rules || []);
          setPagination({
            total: rulesRes.total || 0,
            page: rulesRes.currentPage || 1,
            limit: 15,
            totalPages: rulesRes.totalPages || 1,
          });
        }

        if (active && statsRes.success && Array.isArray(statsRes.rules)) {
          const all = statsRes.rules;
          setStats({
            total: statsRes.total || all.length,
            active: all.filter((r) => r.isActive).length,
            inactive: all.filter((r) => !r.isActive).length,
            verified: all.filter((r) => r.isVerified).length,
          });
        }
      } catch (err) {
        if (active) {
          const msg = err.response?.data?.message || err.message || "Failed to load legal rules";
          setError(msg);
          toast.error(msg);
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };

    loadData();
    return () => {
      active = false;
    };
  }, [searchTerm, selectedCategory, selectedRuleType, selectedSeverity, selectedStatus, selectedVerified]);

  const handleResetFilters = () => {
    setSearchTerm("");
    setSelectedCategory("");
    setSelectedRuleType("");
    setSelectedSeverity("");
    setSelectedStatus("");
    setSelectedVerified("");
  };

  // Open Edit Form
  const handleOpenEdit = (rule) => {
    setCurrentRule(rule);
    setIsFormModalOpen(true);
  };

  // Open Create Form
  const handleOpenCreate = () => {
    setCurrentRule(null);
    setIsFormModalOpen(true);
  };

  // Open Rule Details
  const handleOpenDetail = (rule) => {
    setCurrentRule(rule);
    setIsDetailModalOpen(true);
  };

  // Open Status Confirmation
  const handleOpenStatusConfirm = (rule) => {
    setCurrentRule(rule);
    setIsStatusConfirmOpen(true);
  };

  // Execute Status Toggle
  const handleExecuteStatusToggle = async () => {
    if (!currentRule) return;
    setIsActionLoading(true);
    try {
      const res = await ruleService.toggleRuleStatus(currentRule._id);
      toast.success(res.message || "Rule status updated successfully.");
      setIsStatusConfirmOpen(false);
      setIsDetailModalOpen(false);
      fetchRules(pagination.page);
      fetchGlobalStats();
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || "Failed to toggle rule status.");
    } finally {
      setIsActionLoading(false);
    }
  };

  // Open Delete Confirmation
  const handleOpenDeleteConfirm = (rule) => {
    setCurrentRule(rule);
    setIsDeleteConfirmOpen(true);
  };

  // Execute Safe Delete / Deactivation
  const handleExecuteDelete = async () => {
    if (!currentRule) return;
    setIsActionLoading(true);
    try {
      const res = await ruleService.deleteRule(currentRule._id);
      if (res.deactivated) {
        toast(res.message, {
          icon: "ℹ️",
          duration: 5000,
        });
      } else {
        toast.success(res.message || "Rule deleted successfully.");
      }
      setIsDeleteConfirmOpen(false);
      fetchRules(pagination.page);
      fetchGlobalStats();
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || "Failed to delete rule.");
    } finally {
      setIsActionLoading(false);
    }
  };

  const hasActiveFilters = Boolean(
    searchTerm.trim() ||
    selectedCategory ||
    selectedRuleType ||
    selectedSeverity ||
    selectedStatus ||
    selectedVerified
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-200/60 flex items-center justify-center text-teal-700">
              <Scale className="w-4 h-4" />
            </div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Legal Rules Management
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Statutory Legal Metrology (Packaged Commodities) Rules, 2011 compliance catalog and automated evaluation engines.
          </p>
        </div>

        <Button
          variant="primary"
          icon={Plus}
          onClick={handleOpenCreate}
        >
          Add Legal Rule
        </Button>
      </div>

      {/* KPI Overview Statistics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-white border border-slate-200/80 shadow-2xs">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
            Total Rules Catalog
          </span>
          <span className="text-2xl font-bold text-slate-900 mt-1 block">
            {stats.total}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-100 shadow-2xs">
          <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" /> Active in Engine
          </span>
          <span className="text-2xl font-bold text-emerald-800 mt-1 block">
            {stats.active}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1">
            <XCircle className="w-3.5 h-3.5" /> Deactivated / Inactive
          </span>
          <span className="text-2xl font-bold text-slate-700 mt-1 block">
            {stats.inactive}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-teal-50/50 border border-teal-100 shadow-2xs">
          <span className="text-[10px] font-bold text-teal-700 uppercase tracking-wider flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" /> Legally Verified
          </span>
          <span className="text-2xl font-bold text-teal-800 mt-1 block">
            {stats.verified}
          </span>
        </div>
      </div>

      {/* Search and Filters Card */}
      <Card>
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="flex-1">
              <Input
                placeholder="Search by rule code, title, legal reference, or field..."
                icon={Search}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            {hasActiveFilters && (
              <Button
                variant="outline"
                size="sm"
                icon={RotateCcw}
                onClick={handleResetFilters}
              >
                Reset Filters
              </Button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-1">
            <Select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              options={CATEGORY_FILTER_OPTIONS}
            />

            <Select
              value={selectedRuleType}
              onChange={(e) => setSelectedRuleType(e.target.value)}
              options={RULE_TYPE_FILTER_OPTIONS}
            />

            <Select
              value={selectedSeverity}
              onChange={(e) => setSelectedSeverity(e.target.value)}
              options={SEVERITY_FILTER_OPTIONS}
            />

            <Select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              options={STATUS_FILTER_OPTIONS}
            />

            <Select
              value={selectedVerified}
              onChange={(e) => setSelectedVerified(e.target.value)}
              options={VERIFIED_FILTER_OPTIONS}
            />
          </div>
        </div>
      </Card>

      {/* Rules Table / Loading / Empty State */}
      {isLoading ? (
        <div className="py-16 bg-white rounded-xl border border-slate-200/80 flex flex-col items-center justify-center">
          <LoadingSpinner size="lg" message="Loading legal rules catalog..." />
        </div>
      ) : error ? (
        <div className="p-8 text-center bg-white rounded-xl border border-rose-200 space-y-3">
          <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold text-slate-900">Failed to load rules</h3>
          <p className="text-xs text-rose-600 max-w-md mx-auto">{error}</p>
          <Button variant="outline" size="sm" onClick={() => fetchRules(pagination.page)}>
            Retry Loading
          </Button>
        </div>
      ) : rules.length === 0 ? (
        <EmptyState
          icon={Scale}
          title={hasActiveFilters ? "No matching rules found" : "No legal rules configured"}
          description={
            hasActiveFilters
              ? "Try adjusting your search criteria or clearing filters to locate rules."
              : "Get started by adding your first Legal Metrology statutory rule."
          }
          actionLabel={hasActiveFilters ? "Clear All Filters" : "Add Legal Rule"}
          actionIcon={hasActiveFilters ? RotateCcw : Plus}
          onAction={hasActiveFilters ? handleResetFilters : handleOpenCreate}
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Rule Code & Title</th>
                  <th className="py-3 px-3">Field & Type</th>
                  <th className="py-3 px-3">Categories</th>
                  <th className="py-3 px-3">Severity</th>
                  <th className="py-3 px-3 text-center">Verified</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {rules.map((rule) => {
                  const severityStyle = {
                    mandatory: "bg-rose-50 text-rose-700 border-rose-200",
                    recommended: "bg-amber-50 text-amber-700 border-amber-200",
                    informational: "bg-sky-50 text-sky-700 border-sky-200",
                  }[rule.severity] || "bg-slate-50 text-slate-700 border-slate-200";

                  return (
                    <tr
                      key={rule._id}
                      className="hover:bg-slate-50/60 transition-colors"
                    >
                      {/* Code & Title */}
                      <td className="py-3.5 px-4 max-w-xs">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[11px] font-bold text-teal-800 bg-teal-50/80 border border-teal-200/60 px-1.5 py-0.5 rounded">
                            {rule.ruleCode}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            v{rule.version || 1}
                          </span>
                        </div>
                        <h4
                          onClick={() => handleOpenDetail(rule)}
                          className="font-semibold text-slate-900 mt-1 hover:text-teal-700 cursor-pointer line-clamp-1"
                          title={rule.title}
                        >
                          {rule.title}
                        </h4>
                        <p className="text-[11px] text-slate-400 truncate mt-0.5" title={rule.legalReference}>
                          {rule.legalReference}
                        </p>
                      </td>

                      {/* Field & Type */}
                      <td className="py-3.5 px-3">
                        <code className="font-mono text-[11px] text-slate-800 bg-slate-100 px-1.5 py-0.5 rounded block w-fit truncate max-w-[140px]" title={rule.fieldToCheck}>
                          {rule.fieldToCheck}
                        </code>
                        <span className="text-[10px] text-slate-500 capitalize block mt-1">
                          {rule.ruleType?.replace(/_/g, " ")}
                        </span>
                      </td>

                      {/* Applicable Categories */}
                      <td className="py-3.5 px-3 max-w-[140px]">
                        <div className="flex flex-wrap gap-1">
                          {Array.isArray(rule.applicableCategories) && rule.applicableCategories.includes("all") ? (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200">
                              All Categories
                            </span>
                          ) : (
                            rule.applicableCategories?.slice(0, 2).map((cat) => (
                              <Badge key={cat} variant={cat} className="text-[10px] py-0 px-1.5">
                                {cat.replace(/_/g, " ")}
                              </Badge>
                            ))
                          )}
                          {rule.applicableCategories?.length > 2 && !rule.applicableCategories.includes("all") && (
                            <span className="text-[10px] text-slate-400">
                              +{rule.applicableCategories.length - 2}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Severity */}
                      <td className="py-3.5 px-3">
                        <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${severityStyle}`}>
                          {rule.severity}
                        </span>
                      </td>

                      {/* Verification Status */}
                      <td className="py-3.5 px-3 text-center">
                        {rule.isVerified ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                            <Check className="w-3 h-3" /> Yes
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 bg-slate-100 px-2 py-0.5 rounded">
                            Pending
                          </span>
                        )}
                      </td>

                      {/* Active Status */}
                      <td className="py-3.5 px-3 text-center">
                        <button
                          onClick={() => handleOpenStatusConfirm(rule)}
                          className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full border transition-all ${
                            rule.isActive
                              ? "bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100"
                              : "bg-slate-100 text-slate-600 border-slate-300 hover:bg-slate-200"
                          }`}
                          title={`Click to ${rule.isActive ? "deactivate" : "activate"}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${rule.isActive ? "bg-emerald-600" : "bg-slate-400"}`} />
                          {rule.isActive ? "Active" : "Inactive"}
                        </button>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleOpenDetail(rule)}
                            className="p-1.5 text-slate-400 hover:text-teal-700 hover:bg-teal-50 rounded-lg transition-colors"
                            title="View Rule Details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleOpenEdit(rule)}
                            className="p-1.5 text-slate-400 hover:text-teal-700 hover:bg-teal-50 rounded-lg transition-colors"
                            title="Edit Rule"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleOpenStatusConfirm(rule)}
                            className={`p-1.5 rounded-lg transition-colors ${
                              rule.isActive
                                ? "text-slate-400 hover:text-amber-600 hover:bg-amber-50"
                                : "text-slate-400 hover:text-emerald-600 hover:bg-emerald-50"
                            }`}
                            title={rule.isActive ? "Deactivate Rule" : "Activate Rule"}
                          >
                            <Power className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleOpenDeleteConfirm(rule)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                            title="Safe Delete / Deactivate"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 bg-slate-50/50 text-xs text-slate-500">
              <div>
                Showing page <strong>{pagination.page}</strong> of <strong>{pagination.totalPages}</strong> ({pagination.total} total rules)
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  icon={ChevronLeft}
                  disabled={pagination.page <= 1}
                  onClick={() => fetchRules(pagination.page - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  icon={ChevronRight}
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => fetchRules(pagination.page + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Rule Form Modal (Create & Edit) */}
      {isFormModalOpen && (
        <RuleFormModal
          key={currentRule?._id || "new"}
          isOpen={isFormModalOpen}
          onClose={() => setIsFormModalOpen(false)}
          rule={currentRule}
          onSuccess={() => {
            fetchRules(pagination.page);
            fetchGlobalStats();
          }}
        />
      )}

      {/* Rule Detail Modal */}
      <RuleDetailModal
        isOpen={isDetailModalOpen}
        onClose={() => setIsDetailModalOpen(false)}
        rule={currentRule}
        onEdit={handleOpenEdit}
        onToggleStatus={handleOpenStatusConfirm}
      />

      {/* Status Toggle Confirmation Modal */}
      <Modal
        isOpen={isStatusConfirmOpen}
        onClose={() => setIsStatusConfirmOpen(false)}
        title={currentRule?.isActive ? "Deactivate Legal Rule" : "Activate Legal Rule"}
        description={`Confirm status change for ${currentRule?.ruleCode}`}
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            {currentRule?.isActive ? (
              <>
                Are you sure you want to deactivate{" "}
                <strong className="text-slate-900">{currentRule?.title}</strong>? Deactivated rules will no longer be evaluated in new compliance assessments. Historical evaluation records referencing this rule will remain intact.
              </>
            ) : (
              <>
                Are you sure you want to activate{" "}
                <strong className="text-slate-900">{currentRule?.title}</strong>? Once activated, all future packaging assessments in the applicable category will be checked against this statutory rule.
              </>
            )}
          </p>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsStatusConfirmOpen(false)}
              disabled={isActionLoading}
            >
              Cancel
            </Button>
            <Button
              variant={currentRule?.isActive ? "danger" : "primary"}
              size="sm"
              icon={Power}
              onClick={handleExecuteStatusToggle}
              isLoading={isActionLoading}
            >
              {currentRule?.isActive ? "Deactivate Rule" : "Activate Rule"}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Safe Delete / Deactivation Confirmation Modal */}
      <Modal
        isOpen={isDeleteConfirmOpen}
        onClose={() => setIsDeleteConfirmOpen(false)}
        title="Remove Legal Rule"
        description={`Safe deletion check for ${currentRule?.ruleCode}`}
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 space-y-2">
            <div className="flex items-center gap-1.5 font-bold">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Safe Deactivation & Audit Protection</span>
            </div>
            <p className="leading-relaxed">
              If this rule has been used in previous compliance assessments, the backend will <strong>safely deactivate</strong> it instead of permanently deleting it to preserve historical audit trail integrity.
            </p>
          </div>

          <p className="text-xs text-slate-600">
            Are you sure you want to remove rule <strong className="text-slate-900 font-mono">{currentRule?.ruleCode}</strong>?
          </p>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsDeleteConfirmOpen(false)}
              disabled={isActionLoading}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              icon={Trash2}
              onClick={handleExecuteDelete}
              isLoading={isActionLoading}
            >
              Confirm Removal
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default RuleList;
