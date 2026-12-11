import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import auditService from "../../services/auditService";
import {
  Activity,
  Search,
  RotateCw,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  Eye,
  User as UserIcon,
  X,
} from "lucide-react";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import Input from "../../components/ui/Input";
import Select from "../../components/ui/Select";
import Modal from "../../components/ui/Modal";
import LoadingSpinner from "../../components/ui/LoadingSpinner";
import EmptyState from "../../components/ui/EmptyState";
import toast from "react-hot-toast";

const OUTCOME_OPTIONS = [
  { value: "", label: "All Outcomes" },
  { value: "success", label: "Success (2xx–3xx)" },
  { value: "error", label: "Errors (4xx–5xx)" },
];

const formatActionLabel = (action) =>
  String(action || "UNKNOWN")
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());

const formatTimestamp = (ts) => {
  if (!ts) return "—";
  return new Date(ts).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
};

const formatDetailsSummary = (details) => {
  if (!details || typeof details !== "object") return "—";
  const entries = Object.entries(details).filter(
    ([, v]) => v !== null && v !== undefined && v !== ""
  );
  if (entries.length === 0) return "—";
  return entries
    .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : typeof v === "object" ? JSON.stringify(v) : v}`)
    .join(" • ");
};

const getStatusBadgeVariant = (statusCode) => {
  if (!statusCode) return "default";
  if (statusCode >= 500) return "danger";
  if (statusCode >= 400) return "warning";
  return "success";
};

const getResourceLink = (resourceType, resourceId) => {
  if (!resourceId) return null;
  if (resourceType === "Assessment" || resourceType === "Report") {
    return `/assessments/${resourceId}`;
  }
  if (resourceType === "Product") {
    return `/products/${resourceId}`;
  }
  return null;
};

export const AuditLogList = () => {
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 20,
    totalPages: 1,
  });
  const [filterOptions, setFilterOptions] = useState({
    actions: [],
    resourceTypes: [],
  });

  const [searchInput, setSearchInput] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [resourceFilter, setResourceFilter] = useState("");
  const [outcomeFilter, setOutcomeFilter] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedLog, setSelectedLog] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchTerm(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const buildParams = useCallback(
    (page = 1) => {
      const params = { page, limit: 20 };
      if (searchTerm) params.search = searchTerm;
      if (actionFilter) params.action = actionFilter;
      if (resourceFilter) params.resourceType = resourceFilter;
      if (outcomeFilter) params.outcome = outcomeFilter;
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      return params;
    },
    [searchTerm, actionFilter, resourceFilter, outcomeFilter, startDate, endDate]
  );

  const fetchLogs = useCallback(
    async (page = 1) => {
      setIsLoading(true);
      setError(null);
      try {
        const data = await auditService.getAuditLogs(buildParams(page));
        if (data.success) {
          setLogs(data.logs || []);
          setPagination(
            data.pagination || { total: 0, page: 1, limit: 20, totalPages: 1 }
          );
          if (data.filters) {
            setFilterOptions(data.filters);
          }
        }
      } catch (err) {
        const msg = err.message || "Failed to load activity logs.";
        setError(msg);
        toast.error(msg);
      } finally {
        setIsLoading(false);
      }
    },
    [buildParams]
  );

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = await auditService.getAuditLogs(buildParams(1));
        if (active && data.success) {
          setLogs(data.logs || []);
          setPagination(
            data.pagination || { total: 0, page: 1, limit: 20, totalPages: 1 }
          );
          if (data.filters) {
            setFilterOptions(data.filters);
          }
          setError(null);
        }
      } catch (err) {
        if (active) {
          const msg = err.message || "Failed to load activity logs.";
          setError(msg);
          toast.error(msg);
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [buildParams]);

  const handleClearFilters = () => {
    setSearchInput("");
    setSearchTerm("");
    setActionFilter("");
    setResourceFilter("");
    setOutcomeFilter("");
    setStartDate("");
    setEndDate("");
  };

  const hasActiveFilters = Boolean(
    searchTerm || actionFilter || resourceFilter || outcomeFilter || startDate || endDate
  );

  const actionSelectOptions = [
    { value: "", label: "All Actions" },
    ...filterOptions.actions.map((act) => ({
      value: act,
      label: formatActionLabel(act),
    })),
  ];

  const resourceSelectOptions = [
    { value: "", label: "All Resource Types" },
    ...filterOptions.resourceTypes.map((resType) => ({
      value: resType,
      label: resType,
    })),
  ];

  return (
    <div className="space-y-6 pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Activity Log &amp; Audit Trail
            </h1>
            <span className="text-xs font-mono font-semibold px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
              {pagination.total} recorded {pagination.total === 1 ? "event" : "events"}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Chronological administrator audit trail of authenticated API mutations across assessments, extractions, compliance rules, and user accounts.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          icon={RotateCw}
          onClick={() => fetchLogs(pagination.page)}
          isLoading={isLoading}
        >
          Refresh
        </Button>
      </div>

      {/* Filters Panel */}
      <Card className="p-4 border-slate-200/80 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4">
            <Input
              icon={Search}
              placeholder="Search user, email, action, path, or ID..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              aria-label="Search audit logs"
            />
          </div>

          <div className="md:col-span-3">
            <Select
              placeholder=""
              options={actionSelectOptions}
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              aria-label="Filter by action"
            />
          </div>

          <div className="md:col-span-3">
            <Select
              placeholder=""
              options={resourceSelectOptions}
              value={resourceFilter}
              onChange={(e) => setResourceFilter(e.target.value)}
              aria-label="Filter by resource type"
            />
          </div>

          <div className="md:col-span-2">
            <Select
              placeholder=""
              options={OUTCOME_OPTIONS}
              value={outcomeFilter}
              onChange={(e) => setOutcomeFilter(e.target.value)}
              aria-label="Filter by outcome"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end pt-1">
          <div className="sm:col-span-4">
            <Input
              label="From Date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div className="sm:col-span-4">
            <Input
              label="To Date"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
          <div className="sm:col-span-4 flex justify-end">
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                icon={X}
                onClick={handleClearFilters}
              >
                Clear Filters
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Main Content */}
      {isLoading ? (
        <div className="py-20 flex justify-center">
          <LoadingSpinner size="lg" message="Loading audit trail..." />
        </div>
      ) : error ? (
        <Card className="p-8 text-center border-rose-200 space-y-3 max-w-lg mx-auto">
          <div className="w-11 h-11 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900">Unable to Load Audit Logs</h3>
          <p className="text-xs text-rose-600">{error}</p>
          <Button
            variant="outline"
            size="sm"
            icon={RotateCw}
            onClick={() => fetchLogs(pagination.page)}
          >
            Retry
          </Button>
        </Card>
      ) : logs.length === 0 ? (
        <EmptyState
          icon={Activity}
          title={hasActiveFilters ? "No matching audit records found" : "No audit activity recorded yet"}
          description={
            hasActiveFilters
              ? "Try broadening your date range, search query, or clearing active filters."
              : "Authenticated actions such as creating assessments, approving extractions, running compliance checks, and managing rules will appear here."
          }
          actionLabel={hasActiveFilters ? "Clear Filters" : "Refresh"}
          onAction={hasActiveFilters ? handleClearFilters : () => fetchLogs(1)}
        />
      ) : (
        <Card className="p-0 overflow-hidden border-slate-200/90">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-3.5 px-4">Timestamp</th>
                  <th className="py-3.5 px-4">User</th>
                  <th className="py-3.5 px-4">Action &amp; Status</th>
                  <th className="py-3.5 px-4">Resource</th>
                  <th className="py-3.5 px-4">Details</th>
                  <th className="py-3.5 px-4 text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((entry) => {
                  const resourceLink = getResourceLink(entry.resourceType, entry.resourceId);
                  return (
                    <tr key={entry._id} className="hover:bg-slate-50/70 transition-colors">
                      {/* Timestamp */}
                      <td className="py-3.5 px-4 whitespace-nowrap text-slate-600 font-mono text-[11px]">
                        {formatTimestamp(entry.createdAt)}
                      </td>

                      {/* User */}
                      <td className="py-3.5 px-4 max-w-[200px]">
                        {entry.user ? (
                          <div>
                            <div className="font-semibold text-slate-900 truncate flex items-center gap-1.5">
                              <span>{entry.user.name}</span>
                              <Badge
                                variant={entry.user.role === "admin" ? "primary" : "default"}
                                className="text-[10px] py-0 px-1.5 uppercase"
                              >
                                {entry.user.role}
                              </Badge>
                            </div>
                            <span className="text-[11px] text-slate-500 truncate block">
                              {entry.user.email}
                            </span>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-slate-400 italic">
                            <UserIcon className="w-3.5 h-3.5" /> System / Deleted User
                          </span>
                        )}
                      </td>

                      {/* Action & HTTP Status */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-slate-900">
                            {formatActionLabel(entry.action)}
                          </span>
                          {entry.statusCode !== null && (
                            <Badge
                              variant={getStatusBadgeVariant(entry.statusCode)}
                              className="text-[10px] py-0 px-1.5 font-mono"
                            >
                              {entry.method ? `${entry.method} ` : ""}
                              {entry.statusCode}
                            </Badge>
                          )}
                        </div>
                        {entry.path && (
                          <span className="text-[10px] font-mono text-slate-400 block mt-0.5 truncate max-w-[220px]">
                            {entry.path}
                          </span>
                        )}
                      </td>

                      {/* Associated Resource */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-0.5">
                          <span className="font-medium text-slate-700 block">
                            {entry.resourceType || "—"}
                          </span>
                          {entry.resourceId &&
                            (resourceLink ? (
                              <Link
                                to={resourceLink}
                                className="text-[11px] font-mono text-teal-700 hover:underline block"
                              >
                                #{String(entry.resourceId).slice(-8)}
                              </Link>
                            ) : (
                              <span className="text-[11px] font-mono text-slate-400 block">
                                #{String(entry.resourceId).slice(-8)}
                              </span>
                            ))}
                        </div>
                      </td>

                      {/* Safe Details */}
                      <td className="py-3.5 px-4 max-w-xs text-slate-600 truncate">
                        {formatDetailsSummary(entry.details)}
                      </td>

                      {/* Inspect Modal Trigger */}
                      <td className="py-3.5 px-4 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={Eye}
                          onClick={() => setSelectedLog(entry)}
                          title="Inspect audit entry details"
                        >
                          Details
                        </Button>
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
                Page <strong>{pagination.page}</strong> of{" "}
                <strong>{pagination.totalPages}</strong> ({pagination.total} records)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  icon={ChevronLeft}
                  disabled={pagination.page <= 1 || isLoading}
                  onClick={() => fetchLogs(pagination.page - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  icon={ChevronRight}
                  disabled={pagination.page >= pagination.totalPages || isLoading}
                  onClick={() => fetchLogs(pagination.page + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Audit Detail Modal */}
      <Modal
        isOpen={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        title={selectedLog ? formatActionLabel(selectedLog.action) : "Audit Event Details"}
        description={selectedLog ? formatTimestamp(selectedLog.createdAt) : ""}
        maxWidth="max-w-xl"
      >
        {selectedLog && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase block">
                  Actor
                </span>
                <span className="font-semibold text-slate-900">
                  {selectedLog.user?.name || "System / Deleted User"}
                </span>
                {selectedLog.user?.email && (
                  <span className="block text-[11px] text-slate-500">
                    {selectedLog.user.email}
                  </span>
                )}
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase block">
                  Resource
                </span>
                <span className="font-semibold text-slate-900 block">
                  {selectedLog.resourceType || "—"}
                </span>
                {selectedLog.resourceId && (
                  <span className="font-mono text-[11px] text-slate-500 break-all">
                    {selectedLog.resourceId}
                  </span>
                )}
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase block">
                  Request
                </span>
                <span className="font-mono text-slate-800 break-all">
                  {selectedLog.method || "—"} {selectedLog.path || ""}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase block">
                  HTTP Status
                </span>
                <Badge variant={getStatusBadgeVariant(selectedLog.statusCode)}>
                  {selectedLog.statusCode ?? "—"}
                </Badge>
              </div>
            </div>

            {selectedLog.details && (
              <div>
                <span className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                  Sanitized Event Metadata
                </span>
                <pre className="p-3 rounded-xl bg-slate-900 text-slate-100 text-[11px] font-mono whitespace-pre-wrap break-words max-h-56 overflow-y-auto">
                  {JSON.stringify(selectedLog.details, null, 2)}
                </pre>
              </div>
            )}

            {selectedLog.userAgent && (
              <div>
                <span className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                  Client User-Agent
                </span>
                <p className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 font-mono text-[11px] text-slate-600 break-all">
                  {selectedLog.userAgent}
                </p>
              </div>
            )}

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <Button variant="outline" size="sm" onClick={() => setSelectedLog(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default AuditLogList;
