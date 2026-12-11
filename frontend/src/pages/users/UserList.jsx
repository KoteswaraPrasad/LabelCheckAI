import { useState, useEffect, useCallback } from "react";
import useAuth from "../../context/useAuth";
import userService from "../../services/userService";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Select from "../../components/ui/Select";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Modal from "../../components/ui/Modal";
import LoadingSpinner from "../../components/ui/LoadingSpinner";
import EmptyState from "../../components/ui/EmptyState";
import {
  Users,
  Search,
  Trash2,
  ShieldCheck,
  UserCheck,
  UserX,
  RotateCcw,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Eye,
  Mail,
  Calendar,
  Package,
  ClipboardCheck,
  ShieldAlert,
} from "lucide-react";
import toast from "react-hot-toast";

const ROLE_OPTIONS = [
  { value: "", label: "All Roles" },
  { value: "admin", label: "Administrators" },
  { value: "user", label: "Standard Users" },
];

const STATUS_OPTIONS = [
  { value: "", label: "All Statuses" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

const formatDate = (value, includeTime = false) => {
  if (!value) return "—";
  return new Date(value).toLocaleString(
    "en-IN",
    includeTime
      ? {
          day: "numeric",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }
      : {
          day: "numeric",
          month: "short",
          year: "numeric",
        }
  );
};

export const UserList = () => {
  const { user: currentUser } = useAuth();
  const currentUserId = currentUser?._id || currentUser?.id;

  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 15,
    totalPages: 1,
  });
  const [summary, setSummary] = useState({
    totalUsers: 0,
    adminUsers: 0,
    activeUsers: 0,
    inactiveUsers: 0,
  });

  const [page, setPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [refreshTick, setRefreshTick] = useState(0);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const [detailTarget, setDetailTarget] = useState(null);
  const [detailData, setDetailData] = useState(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState(null);

  const [actionConfirm, setActionConfirm] = useState(null);
  const [isUpdatingUser, setIsUpdatingUser] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const buildQueryParams = useCallback(
    (targetPage) => {
      const params = { page: targetPage, limit: 15 };
      if (searchTerm.trim()) params.search = searchTerm.trim();
      if (roleFilter) params.role = roleFilter;
      if (statusFilter) params.status = statusFilter;
      return params;
    },
    [searchTerm, roleFilter, statusFilter]
  );

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const data = await userService.getAllUsers(buildQueryParams(page));
        if (active && data.success) {
          setUsers(data.users || []);
          setPagination(
            data.pagination || { total: 0, page: 1, limit: 15, totalPages: 1 }
          );
          if (data.summary) {
            setSummary(data.summary);
          }
          setError(null);
        }
      } catch (err) {
        if (active) {
          const msg =
            err.response?.data?.message || err.message || "Failed to load users";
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
  }, [page, refreshTick, buildQueryParams]);

  const reloadUsers = (nextPage = page) => {
    setIsLoading(true);
    setError(null);
    setPage(nextPage);
    setRefreshTick((t) => t + 1);
  };

  const handleSearchChange = (e) => {
    setIsLoading(true);
    setError(null);
    setPage(1);
    setSearchTerm(e.target.value);
  };

  const handleRoleFilterChange = (e) => {
    setIsLoading(true);
    setError(null);
    setPage(1);
    setRoleFilter(e.target.value);
  };

  const handleStatusFilterChange = (e) => {
    setIsLoading(true);
    setError(null);
    setPage(1);
    setStatusFilter(e.target.value);
  };

  const handleClearFilters = () => {
    setIsLoading(true);
    setError(null);
    setPage(1);
    setSearchTerm("");
    setRoleFilter("");
    setStatusFilter("");
  };

  const openUserDetail = async (targetUser) => {
    setDetailTarget(targetUser);
    setDetailData({ user: targetUser, stats: null });
    setDetailError(null);
    setIsLoadingDetail(true);
    try {
      const res = await userService.getUserById(targetUser._id);
      if (res.success && res.user) {
        setDetailData({ user: res.user, stats: res.stats || null });
      }
    } catch (err) {
      setDetailError(
        err.response?.data?.message || err.message || "Failed to load user details."
      );
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const requestRoleChange = (targetUser) => {
    if (targetUser._id === currentUserId) return;
    const nextRole = targetUser.role === "admin" ? "user" : "admin";
    setActionConfirm({
      type: "role",
      user: targetUser,
      nextValue: nextRole,
    });
  };

  const requestStatusChange = (targetUser) => {
    if (targetUser._id === currentUserId) return;
    const nextStatus = !targetUser.isActive;
    setActionConfirm({
      type: "status",
      user: targetUser,
      nextValue: nextStatus,
    });
  };

  const handleExecuteAdminUpdate = async () => {
    if (!actionConfirm) return;
    const { type, user: targetUser, nextValue } = actionConfirm;
    setIsUpdatingUser(true);
    try {
      const payload =
        type === "role" ? { role: nextValue } : { isActive: nextValue };
      const res = await userService.updateUserByAdmin(targetUser._id, payload);
      if (res.success) {
        if (type === "role") {
          toast.success(
            `Updated ${targetUser.name} to ${
              nextValue === "admin" ? "Admin" : "Standard User"
            }`
          );
        } else {
          toast.success(
            `${targetUser.name} ${nextValue ? "activated" : "deactivated"}`
          );
        }
        if (detailData?.user?._id === targetUser._id && res.user) {
          setDetailData((prev) => (prev ? { ...prev, user: res.user } : prev));
        }
        setActionConfirm(null);
        reloadUsers(page);
      }
    } catch (err) {
      toast.error(
        err.response?.data?.message || err.message || "Unable to update user"
      );
    } finally {
      setIsUpdatingUser(false);
    }
  };

  const handleExecuteDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const res = await userService.deleteUser(deleteTarget._id);
      if (res.success) {
        toast.success(res.message || "User deleted successfully.");
        if (detailTarget?._id === deleteTarget._id) {
          setDetailTarget(null);
          setDetailData(null);
        }
        setDeleteTarget(null);
        const nextPage = users.length === 1 && page > 1 ? page - 1 : page;
        reloadUsers(nextPage);
      }
    } catch (err) {
      toast.error(
        err.response?.data?.message || err.message || "Failed to delete user."
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const hasActiveFilters = Boolean(searchTerm.trim() || roleFilter || statusFilter);
  const inspectedUser = detailData?.user || detailTarget;
  const inspectedIsSelf = inspectedUser?._id === currentUserId;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-[#E3EAE6] flex items-center justify-center text-[#047857]">
              <Users className="w-4 h-4" />
            </div>
            <h1 className="text-xl font-bold text-[#0F1F1A] tracking-tight">
              User Management
            </h1>
          </div>
          <p className="text-xs text-[#3F524A] mt-1">
            Manage platform accounts, administrator roles, active access, and account lifecycle.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          icon={RefreshCw}
          onClick={() => reloadUsers(page)}
          disabled={isLoading}
        >
          Refresh
        </Button>
      </div>

      {/* Overview Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-white border border-[#E3EAE6] shadow-2xs">
          <span className="text-[10px] font-bold text-[#3F524A] uppercase tracking-wider block">
            Total Accounts
          </span>
          <span className="text-2xl font-bold text-[#0F1F1A] mt-1 block">
            {summary.totalUsers}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200/80 shadow-2xs">
          <span className="text-[10px] font-bold text-[#047857] uppercase tracking-wider flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" /> Administrators
          </span>
          <span className="text-2xl font-bold text-[#047857] mt-1 block">
            {summary.adminUsers}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-[#E3EAE6] shadow-2xs">
          <span className="text-[10px] font-bold text-[#3F524A] uppercase tracking-wider flex items-center gap-1">
            <UserCheck className="w-3.5 h-3.5 text-[#047857]" /> Active Accounts
          </span>
          <span className="text-2xl font-bold text-[#0F1F1A] mt-1 block">
            {summary.activeUsers}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-[#E3EAE6] shadow-2xs">
          <span className="text-[10px] font-bold text-[#3F524A] uppercase tracking-wider flex items-center gap-1">
            <UserX className="w-3.5 h-3.5 text-slate-400" /> Inactive Accounts
          </span>
          <span className="text-2xl font-bold text-slate-700 mt-1 block">
            {summary.inactiveUsers}
          </span>
        </div>
      </div>

      {/* Search & Filter Card */}
      <Card>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-6">
            <Input
              label="Search Users"
              placeholder="Search by name or email address..."
              icon={Search}
              value={searchTerm}
              onChange={handleSearchChange}
            />
          </div>

          <div className="md:col-span-2">
            <Select
              label="Role"
              name="roleFilter"
              placeholder=""
              options={ROLE_OPTIONS}
              value={roleFilter}
              onChange={handleRoleFilterChange}
            />
          </div>

          <div className="md:col-span-2">
            <Select
              label="Status"
              name="statusFilter"
              placeholder=""
              options={STATUS_OPTIONS}
              value={statusFilter}
              onChange={handleStatusFilterChange}
            />
          </div>

          <div className="md:col-span-2 flex justify-end">
            <Button
              variant="outline"
              size="md"
              icon={RotateCcw}
              className="w-full"
              disabled={!hasActiveFilters}
              onClick={handleClearFilters}
            >
              Clear
            </Button>
          </div>
        </div>
      </Card>

      {/* Users Table */}
      {isLoading ? (
        <div className="py-16 bg-white rounded-xl border border-[#E3EAE6] flex flex-col items-center justify-center">
          <LoadingSpinner size="lg" message="Loading user accounts..." />
        </div>
      ) : error ? (
        <div className="p-8 text-center bg-white rounded-xl border border-rose-200 space-y-3">
          <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold text-[#0F1F1A]">
            Failed to load users
          </h3>
          <p className="text-xs text-rose-600 max-w-md mx-auto">{error}</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => reloadUsers(page)}
          >
            Retry Loading
          </Button>
        </div>
      ) : users.length === 0 ? (
        <EmptyState
          icon={Users}
          title={hasActiveFilters ? "No matching users found" : "No users found"}
          description={
            hasActiveFilters
              ? "Try adjusting your search query, role filter, or account status filter."
              : "User accounts will appear here once registered."
          }
          actionLabel={hasActiveFilters ? "Clear Filters" : undefined}
          actionIcon={hasActiveFilters ? RotateCcw : undefined}
          onAction={hasActiveFilters ? handleClearFilters : undefined}
        />
      ) : (
        <div className="bg-white rounded-xl border border-[#E3EAE6] shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F4F7F5]/70 border-b border-[#E3EAE6] text-[11px] font-bold text-[#3F524A] uppercase tracking-wider">
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-3">Email</th>
                  <th className="py-3 px-3">Auth</th>
                  <th className="py-3 px-3 text-center">Role</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-3">Joined</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3EAE6]/60 text-xs">
                {users.map((u) => {
                  const isSelf = u._id === currentUserId;
                  const isBusy = isUpdatingUser && actionConfirm?.user?._id === u._id;

                  return (
                    <tr
                      key={u._id}
                      className="hover:bg-[#F4F7F5]/50 transition-colors"
                    >
                      {/* Avatar & Name */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-emerald-50 border border-emerald-200 text-[#047857] flex items-center justify-center font-bold text-xs shrink-0">
                            {u.name ? u.name.charAt(0).toUpperCase() : "U"}
                          </div>
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => openUserDetail(u)}
                              className="font-semibold text-[#0F1F1A] hover:text-[#047857] text-left truncate block transition-colors cursor-pointer"
                            >
                              {u.name}
                              {isSelf && (
                                <span className="ml-1.5 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-[#047857] border border-emerald-200">
                                  You
                                </span>
                              )}
                            </button>
                          </div>
                        </div>
                      </td>

                      {/* Email */}
                      <td className="py-3.5 px-3 text-[#3F524A] font-mono text-[11px]">
                        {u.email}
                      </td>

                      {/* Provider */}
                      <td className="py-3.5 px-3">
                        <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                          {u.authProvider === "google" ? "Google" : "Email"}
                        </span>
                      </td>

                      {/* Role */}
                      <td className="py-3.5 px-3 text-center">
                        <button
                          type="button"
                          disabled={isSelf || isBusy}
                          onClick={() => requestRoleChange(u)}
                          title={
                            isSelf
                              ? "Cannot change your own role"
                              : `Switch role to ${
                                  u.role === "admin" ? "user" : "admin"
                                }`
                          }
                          aria-label={`Change role for ${u.name}`}
                          className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full border transition-all ${
                            u.role === "admin"
                              ? "bg-emerald-50 text-[#047857] border-emerald-300"
                              : "bg-slate-100 text-slate-700 border-slate-300"
                          } ${
                            isSelf || isBusy
                              ? "opacity-60 cursor-not-allowed"
                              : "hover:opacity-80 cursor-pointer"
                          }`}
                        >
                          {u.role === "admin" ? "Admin" : "User"}
                        </button>
                      </td>

                      {/* Active Status */}
                      <td className="py-3.5 px-3 text-center">
                        <button
                          type="button"
                          disabled={isSelf || isBusy}
                          onClick={() => requestStatusChange(u)}
                          title={
                            isSelf
                              ? "Cannot deactivate your own account"
                              : `Click to ${
                                  u.isActive ? "deactivate" : "activate"
                                }`
                          }
                          aria-label={`Change status for ${u.name}`}
                          className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full border transition-all ${
                            u.isActive
                              ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                              : "bg-rose-50 text-rose-700 border-rose-200"
                          } ${
                            isSelf || isBusy
                              ? "opacity-60 cursor-not-allowed"
                              : "hover:opacity-80 cursor-pointer"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              u.isActive ? "bg-emerald-600" : "bg-rose-500"
                            }`}
                          />
                          {u.isActive ? "Active" : "Inactive"}
                        </button>
                      </td>

                      {/* Joined */}
                      <td className="py-3.5 px-3 text-[#3F524A] whitespace-nowrap">
                        {formatDate(u.createdAt)}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openUserDetail(u)}
                            title={`View details for ${u.name}`}
                            aria-label={`View details for ${u.name}`}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-[#047857] hover:bg-emerald-50 transition-colors cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            disabled={isSelf || isBusy}
                            onClick={() => setDeleteTarget(u)}
                            title={
                              isSelf
                                ? "You cannot delete your own account"
                                : `Delete ${u.name}`
                            }
                            aria-label={`Delete user ${u.name}`}
                            className={`p-1.5 rounded-lg transition-colors ${
                              isSelf
                                ? "text-slate-300 cursor-not-allowed"
                                : "text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            }`}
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

          {/* Pagination */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 border-t border-[#E3EAE6] bg-[#F4F7F5]/50 text-xs text-[#3F524A]">
            <div>
              Showing page <strong>{pagination.page}</strong> of{" "}
              <strong>{pagination.totalPages}</strong> ({pagination.total}{" "}
              {pagination.total === 1 ? "user" : "users"})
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
                    setError(null);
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
                    setError(null);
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

      {/* User Detail Modal */}
      <Modal
        isOpen={Boolean(detailTarget)}
        onClose={() => {
          setDetailTarget(null);
          setDetailData(null);
          setDetailError(null);
        }}
        title="User Account Details"
        description={inspectedUser?.email || ""}
        maxWidth="max-w-lg"
      >
        {isLoadingDetail ? (
          <div className="py-8 flex justify-center">
            <LoadingSpinner size="md" message="Loading account details..." />
          </div>
        ) : (
          <div className="space-y-5">
            {detailError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center justify-between gap-2">
                <span>{detailError}</span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openUserDetail(detailTarget)}
                >
                  Retry
                </Button>
              </div>
            )}

            <div className="flex items-start gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div className="w-12 h-12 rounded-xl bg-emerald-100 border border-emerald-200 text-[#047857] flex items-center justify-center font-bold text-lg shrink-0">
                {inspectedUser?.name
                  ? inspectedUser.name.charAt(0).toUpperCase()
                  : "U"}
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base font-bold text-[#0F1F1A] truncate">
                    {inspectedUser?.name}
                  </h3>
                  <Badge variant={inspectedUser?.role === "admin" ? "success" : "default"}>
                    {inspectedUser?.role === "admin" ? "Administrator" : "User"}
                  </Badge>
                  <Badge variant={inspectedUser?.isActive ? "success" : "danger"}>
                    {inspectedUser?.isActive ? "Active" : "Inactive"}
                  </Badge>
                  {inspectedIsSelf && <Badge variant="info">You</Badge>}
                </div>
                <p className="text-xs text-[#3F524A] flex items-center gap-1.5 font-mono">
                  <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  {inspectedUser?.email}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg border border-[#E3EAE6] bg-white">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Auth Method
                </span>
                <span className="font-semibold text-[#0F1F1A] mt-0.5 block">
                  {inspectedUser?.authProvider === "google"
                    ? "Google OAuth 2.0"
                    : "Email & Password"}
                </span>
              </div>

              <div className="p-3 rounded-lg border border-[#E3EAE6] bg-white">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Joined Date
                </span>
                <span className="font-semibold text-[#0F1F1A] mt-0.5 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  {formatDate(inspectedUser?.createdAt, true)}
                </span>
              </div>

              <div className="p-3 rounded-lg border border-[#E3EAE6] bg-white">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Products Created
                </span>
                <span className="font-semibold text-[#0F1F1A] mt-0.5 flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5 text-[#047857]" />
                  {detailData?.stats ? detailData.stats.productsCount : "—"}
                </span>
              </div>

              <div className="p-3 rounded-lg border border-[#E3EAE6] bg-white">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Assessments Created
                </span>
                <span className="font-semibold text-[#0F1F1A] mt-0.5 flex items-center gap-1.5">
                  <ClipboardCheck className="w-3.5 h-3.5 text-[#047857]" />
                  {detailData?.stats ? detailData.stats.assessmentsCount : "—"}
                </span>
              </div>
            </div>

            {!inspectedIsSelf && inspectedUser && (
              <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-[#E3EAE6]">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => requestRoleChange(inspectedUser)}
                >
                  {inspectedUser.role === "admin"
                    ? "Demote to User"
                    : "Promote to Admin"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => requestStatusChange(inspectedUser)}
                >
                  {inspectedUser.isActive ? "Deactivate Account" : "Activate Account"}
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  icon={Trash2}
                  onClick={() => setDeleteTarget(inspectedUser)}
                >
                  Delete
                </Button>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Role / Status Confirmation Modal */}
      <Modal
        isOpen={Boolean(actionConfirm)}
        onClose={() => !isUpdatingUser && setActionConfirm(null)}
        title={
          actionConfirm?.type === "role"
            ? "Confirm Role Change"
            : actionConfirm?.nextValue
            ? "Confirm Account Activation"
            : "Confirm Account Deactivation"
        }
        description={actionConfirm?.user?.email || ""}
        maxWidth="max-w-md"
      >
        {actionConfirm && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1.5">
              <div className="flex items-center gap-1.5 font-bold">
                <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
                <span>
                  {actionConfirm.type === "role"
                    ? actionConfirm.nextValue === "admin"
                      ? "Granting Administrator Privileges"
                      : "Revoking Administrator Privileges"
                    : actionConfirm.nextValue
                    ? "Restoring Account Access"
                    : "Suspending Account Access"}
                </span>
              </div>
              <p className="leading-relaxed">
                {actionConfirm.type === "role"
                  ? actionConfirm.nextValue === "admin"
                    ? "Promoting this user to Administrator grants full access to user management, legal rules, and audit logs."
                    : "Demoting this administrator restricts them to standard inspector capabilities."
                  : actionConfirm.nextValue
                  ? "Activating this account restores the user's ability to sign in and access their workspace."
                  : "Deactivating this account blocks sign-in and API access without deleting existing records."}
              </p>
            </div>

            <p className="text-xs text-[#3F524A]">
              Apply{" "}
              <strong className="text-[#0F1F1A]">
                {actionConfirm.type === "role"
                  ? `role -> ${actionConfirm.nextValue}`
                  : `status -> ${actionConfirm.nextValue ? "Active" : "Inactive"}`}
              </strong>{" "}
              for <strong className="text-[#0F1F1A]">{actionConfirm.user.name}</strong>?
            </p>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E3EAE6]">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setActionConfirm(null)}
                disabled={isUpdatingUser}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleExecuteAdminUpdate}
                isLoading={isUpdatingUser}
              >
                Confirm Change
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => !isDeleting && setDeleteTarget(null)}
        title="Delete User Account"
        description={`Permanent deletion for ${deleteTarget?.email || ""}`}
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 space-y-1.5">
            <div className="flex items-center gap-1.5 font-bold">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>Permanent Account Removal</span>
            </div>
            <p className="leading-relaxed">
              Deleting this user permanently removes their account and all
              products, assessments, uploaded images, and compliance results
              they created. This action cannot be undone.
            </p>
          </div>

          <p className="text-xs text-[#3F524A]">
            Are you sure you want to delete{" "}
            <strong className="text-[#0F1F1A]">{deleteTarget?.name}</strong> (
            <span className="font-mono">{deleteTarget?.email}</span>)?
          </p>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E3EAE6]">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDeleteTarget(null)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              icon={Trash2}
              onClick={handleExecuteDelete}
              isLoading={isDeleting}
            >
              Delete User
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default UserList;
