import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import useNotifications from "../../context/useNotifications";
import notificationService from "../../services/notificationService";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import Select from "../../components/ui/Select";
import LoadingSpinner from "../../components/ui/LoadingSpinner";
import EmptyState from "../../components/ui/EmptyState";
import {
  Bell,
  CheckCheck,
  Check,
  Trash2,
  ExternalLink,
  RotateCw,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
  Info,
} from "lucide-react";
import toast from "react-hot-toast";

const READ_FILTER_OPTIONS = [
  { value: "", label: "All Notifications" },
  { value: "true", label: "Unread Only" },
];

const TYPE_FILTER_OPTIONS = [
  { value: "", label: "All Event Types" },
  { value: "EXTRACTION_COMPLETED", label: "Extraction Completed" },
  { value: "EXTRACTION_FAILED", label: "Extraction Failed" },
  { value: "EXTRACTION_APPROVED", label: "Extraction Approved" },
  { value: "COMPLIANCE_COMPLETED", label: "Compliance Completed" },
  { value: "REPORT_GENERATED", label: "Report Generated" },
  { value: "ACCOUNT_UPDATED", label: "Account Updates" },
];

const formatTimestamp = (ts) => {
  if (!ts) return "—";
  return new Date(ts).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getSeverityIcon = (severity) => {
  switch (severity) {
    case "success":
      return <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />;
    case "warning":
      return <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />;
    case "error":
      return <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />;
    default:
      return <Info className="w-4 h-4 text-teal-700 shrink-0" />;
  }
};

const getTypeBadgeVariant = (severity) => {
  switch (severity) {
    case "success":
      return "success";
    case "warning":
      return "warning";
    case "error":
      return "danger";
    default:
      return "info";
  }
};

const formatTypeLabel = (type) =>
  String(type || "SYSTEM")
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());

export const Notifications = () => {
  const navigate = useNavigate();
  const {
    unreadCount,
    liveVersion,
    markAsRead,
    markAllAsRead,
    deleteNotification,
  } = useNotifications();

  const [notifications, setNotifications] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 15,
    totalPages: 1,
  });

  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const buildParams = useCallback(
    (targetPage) => {
      const params = { page: targetPage, limit: 15 };
      if (unreadOnly) params.unreadOnly = unreadOnly;
      if (typeFilter) params.type = typeFilter;
      return params;
    },
    [unreadOnly, typeFilter]
  );

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const res = await notificationService.getNotifications(buildParams(page));
        if (active && res.success) {
          setNotifications(res.notifications || []);
          setPagination(
            res.pagination || { total: 0, page: 1, limit: 15, totalPages: 1 }
          );
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Failed to load notifications.");
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [page, reloadTick, liveVersion, buildParams]);

  const handleOpenNotification = async (item) => {
    if (!item.isRead) {
      try {
        await markAsRead(item._id);
      } catch {
        // Non-blocking on navigation
      }
    }
    if (item.link) {
      navigate(item.link);
    }
  };

  const handleMarkSingleRead = async (id) => {
    setBusyId(id);
    try {
      await markAsRead(id);
      toast.success("Marked as read");
    } catch (err) {
      toast.error(err.message || "Unable to mark notification as read");
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkAllRead = async () => {
    setIsMarkingAll(true);
    try {
      await markAllAsRead();
      toast.success("All notifications marked as read");
    } catch (err) {
      toast.error(err.message || "Unable to mark all as read");
    } finally {
      setIsMarkingAll(false);
    }
  };

  const handleDelete = async (id) => {
    setBusyId(id);
    try {
      await deleteNotification(id);
      toast.success("Notification removed");
    } catch (err) {
      toast.error(err.message || "Unable to delete notification");
    } finally {
      setBusyId(null);
    }
  };

  const hasFilters = Boolean(unreadOnly || typeFilter);

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-[#E3EAE6] flex items-center justify-center text-[#047857]">
              <Bell className="w-4 h-4" />
            </div>
            <h1 className="text-xl font-bold text-[#0F1F1A] tracking-tight">
              Notifications
            </h1>
            {unreadCount > 0 && (
              <Badge variant="warning">{unreadCount} Unread</Badge>
            )}
          </div>
          <p className="text-xs text-[#3F524A] mt-1">
            Real-time workflow alerts for label extractions, approvals, compliance checks, reports, and account updates.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            icon={RotateCw}
            onClick={() => {
              setIsLoading(true);
              setReloadTick((t) => t + 1);
            }}
            disabled={isLoading}
          >
            Refresh
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={CheckCheck}
            disabled={unreadCount === 0 || isMarkingAll}
            isLoading={isMarkingAll}
            onClick={handleMarkAllRead}
          >
            Mark All Read
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Select
            label="Filter by Status"
            name="unreadOnly"
            placeholder=""
            options={READ_FILTER_OPTIONS}
            value={unreadOnly}
            onChange={(e) => {
              setIsLoading(true);
              setPage(1);
              setUnreadOnly(e.target.value);
            }}
          />
          <Select
            label="Filter by Event"
            name="typeFilter"
            placeholder=""
            options={TYPE_FILTER_OPTIONS}
            value={typeFilter}
            onChange={(e) => {
              setIsLoading(true);
              setPage(1);
              setTypeFilter(e.target.value);
            }}
          />
        </div>
      </Card>

      {/* Content */}
      {isLoading ? (
        <div className="py-16 bg-white rounded-xl border border-[#E3EAE6] flex justify-center">
          <LoadingSpinner size="lg" message="Loading notifications..." />
        </div>
      ) : error ? (
        <Card className="p-8 text-center border-rose-200 space-y-3">
          <AlertCircle className="w-8 h-8 text-rose-600 mx-auto" />
          <h3 className="text-base font-semibold text-[#0F1F1A]">
            Unable to load notifications
          </h3>
          <p className="text-xs text-rose-600">{error}</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setIsLoading(true);
              setReloadTick((t) => t + 1);
            }}
          >
            Retry
          </Button>
        </Card>
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={hasFilters ? "No matching notifications" : "All caught up"}
          description={
            hasFilters
              ? "No notifications match the selected filters."
              : "You have no notifications yet. Activity alerts will appear here as assessments progress."
          }
          actionLabel={hasFilters ? "Clear Filters" : undefined}
          onAction={
            hasFilters
              ? () => {
                  setIsLoading(true);
                  setPage(1);
                  setUnreadOnly("");
                  setTypeFilter("");
                }
              : undefined
          }
        />
      ) : (
        <div className="space-y-3">
          {notifications.map((item) => {
            const isBusy = busyId === item._id;

            return (
              <div
                key={item._id}
                className={`rounded-xl border p-4 transition-colors ${
                  item.isRead
                    ? "bg-white border-[#E3EAE6]"
                    : "bg-emerald-50/40 border-emerald-200 shadow-2xs"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div className="mt-0.5">{getSeverityIcon(item.severity)}</div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        {!item.isRead && (
                          <span
                            className="w-2 h-2 rounded-full bg-[#047857] shrink-0"
                            title="Unread notification"
                          />
                        )}
                        <h3 className="text-sm font-semibold text-[#0F1F1A]">
                          {item.title}
                        </h3>
                        <Badge variant={getTypeBadgeVariant(item.severity)}>
                          {formatTypeLabel(item.type)}
                        </Badge>
                        <Badge variant={item.isRead ? "default" : "info"}>
                          {item.isRead ? "Read" : "Unread"}
                        </Badge>
                      </div>

                      <p className="text-xs text-[#3F524A] leading-relaxed">
                        {item.message}
                      </p>

                      <p className="text-[11px] text-slate-400">
                        {formatTimestamp(item.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 sm:ml-2">
                    {item.link && (
                      <Button
                        variant="outline"
                        size="sm"
                        icon={ExternalLink}
                        onClick={() => handleOpenNotification(item)}
                      >
                        Open
                      </Button>
                    )}

                    {!item.isRead && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleMarkSingleRead(item._id)}
                        title="Mark as read"
                        aria-label="Mark notification as read"
                        className="p-2 rounded-lg text-[#047857] hover:bg-emerald-100/70 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDelete(item._id)}
                      title="Delete notification"
                      aria-label="Delete notification"
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Pagination */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 rounded-xl border border-[#E3EAE6] bg-white text-xs text-[#3F524A]">
            <div>
              Showing page <strong>{pagination.page}</strong> of{" "}
              <strong>{pagination.totalPages}</strong> ({pagination.total}{" "}
              {pagination.total === 1 ? "notification" : "notifications"})
            </div>
            {pagination.totalPages > 1 && (
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  icon={ChevronLeft}
                  disabled={pagination.page <= 1}
                  onClick={() => {
                    setIsLoading(true);
                    setPage(pagination.page - 1);
                  }}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  icon={ChevronRight}
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => {
                    setIsLoading(true);
                    setPage(pagination.page + 1);
                  }}
                >
                  Next
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Notifications;
