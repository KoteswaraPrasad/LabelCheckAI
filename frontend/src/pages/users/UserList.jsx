import { useState, useEffect, useCallback } from "react";
import useAuth from "../../context/useAuth";
import userService from "../../services/userService";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Card from "../../components/ui/Card";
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
} from "lucide-react";
import toast from "react-hot-toast";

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
  const [searchTerm, setSearchTerm] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [updatingUserId, setUpdatingUserId] = useState(null);

  const fetchUsers = useCallback(
    async (page = 1) => {
      setIsLoading(true);
      setError(null);
      try {
        const params = { page, limit: 15 };
        if (searchTerm.trim()) params.search = searchTerm.trim();

        const data = await userService.getAllUsers(params);
        if (data.success) {
          setUsers(data.users || []);
          setPagination(
            data.pagination || { total: 0, page: 1, limit: 15, totalPages: 1 }
          );
        }
      } catch (err) {
        const msg =
          err.response?.data?.message || err.message || "Failed to load users";
        setError(msg);
        toast.error(msg);
      } finally {
        setIsLoading(false);
      }
    },
    [searchTerm]
  );

  useEffect(() => {
    let active = true;
    const load = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const params = { page: 1, limit: 15 };
        if (searchTerm.trim()) params.search = searchTerm.trim();
        const data = await userService.getAllUsers(params);
        if (active && data.success) {
          setUsers(data.users || []);
          setPagination(
            data.pagination || { total: 0, page: 1, limit: 15, totalPages: 1 }
          );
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
  }, [searchTerm]);

  const handleToggleRole = async (targetUser) => {
    const nextRole = targetUser.role === "admin" ? "user" : "admin";
    setUpdatingUserId(targetUser._id);
    try {
      const res = await userService.updateUserByAdmin(targetUser._id, {
        role: nextRole,
      });
      if (res.success) {
        toast.success(
          `Updated ${targetUser.name} to ${nextRole === "admin" ? "Admin" : "User"}`
        );
        fetchUsers(pagination.page);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || "Unable to update role");
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleToggleActive = async (targetUser) => {
    const nextStatus = !targetUser.isActive;
    setUpdatingUserId(targetUser._id);
    try {
      const res = await userService.updateUserByAdmin(targetUser._id, {
        isActive: nextStatus,
      });
      if (res.success) {
        toast.success(
          `${targetUser.name} ${nextStatus ? "activated" : "deactivated"}`
        );
        fetchUsers(pagination.page);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || "Unable to update status");
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleExecuteDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const res = await userService.deleteUser(deleteTarget._id);
      if (res.success) {
        toast.success(res.message || "User deleted successfully.");
        setDeleteTarget(null);
        fetchUsers(pagination.page);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || "Failed to delete user.");
    } finally {
      setIsDeleting(false);
    }
  };

  const adminCount = users.filter((u) => u.role === "admin").length;
  const activeCount = users.filter((u) => u.isActive).length;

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
            Manage platform accounts, administrator roles, active access, and user deletion.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          icon={RefreshCw}
          onClick={() => fetchUsers(pagination.page)}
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
            {pagination.total}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200/80 shadow-2xs">
          <span className="text-[10px] font-bold text-[#047857] uppercase tracking-wider flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" /> Admins (Page)
          </span>
          <span className="text-2xl font-bold text-[#047857] mt-1 block">
            {adminCount}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-[#E3EAE6] shadow-2xs">
          <span className="text-[10px] font-bold text-[#3F524A] uppercase tracking-wider flex items-center gap-1">
            <UserCheck className="w-3.5 h-3.5 text-[#047857]" /> Active (Page)
          </span>
          <span className="text-2xl font-bold text-[#0F1F1A] mt-1 block">
            {activeCount}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-[#E3EAE6] shadow-2xs">
          <span className="text-[10px] font-bold text-[#3F524A] uppercase tracking-wider flex items-center gap-1">
            <UserX className="w-3.5 h-3.5 text-slate-400" /> Inactive (Page)
          </span>
          <span className="text-2xl font-bold text-slate-700 mt-1 block">
            {users.length - activeCount}
          </span>
        </div>
      </div>

      {/* Search Card */}
      <Card>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="flex-1">
            <Input
              placeholder="Search users by name or email address..."
              icon={Search}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          {searchTerm.trim() && (
            <Button
              variant="outline"
              size="sm"
              icon={RotateCcw}
              onClick={() => setSearchTerm("")}
            >
              Clear Search
            </Button>
          )}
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
            onClick={() => fetchUsers(pagination.page)}
          >
            Retry Loading
          </Button>
        </div>
      ) : users.length === 0 ? (
        <EmptyState
          icon={Users}
          title={searchTerm.trim() ? "No matching users found" : "No users found"}
          description={
            searchTerm.trim()
              ? "Try a different name or email search query."
              : "User accounts will appear here once registered."
          }
          actionLabel={searchTerm.trim() ? "Clear Search" : undefined}
          actionIcon={searchTerm.trim() ? RotateCcw : undefined}
          onAction={searchTerm.trim() ? () => setSearchTerm("") : undefined}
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
                  const isBusy = updatingUserId === u._id;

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
                            <span className="font-semibold text-[#0F1F1A] block truncate">
                              {u.name}
                              {isSelf && (
                                <span className="ml-1.5 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-[#047857] border border-emerald-200">
                                  You
                                </span>
                              )}
                            </span>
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
                          onClick={() => handleToggleRole(u)}
                          title={
                            isSelf
                              ? "Cannot change your own role"
                              : `Switch role to ${
                                  u.role === "admin" ? "user" : "admin"
                                }`
                          }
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
                          onClick={() => handleToggleActive(u)}
                          title={
                            isSelf
                              ? "Cannot deactivate your own account"
                              : `Click to ${
                                  u.isActive ? "deactivate" : "activate"
                                }`
                          }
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
                        {u.createdAt
                          ? new Date(u.createdAt).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })
                          : "—"}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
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
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-[#E3EAE6] bg-[#F4F7F5]/50 text-xs text-[#3F524A]">
              <div>
                Showing page <strong>{pagination.page}</strong> of{" "}
                <strong>{pagination.totalPages}</strong> ({pagination.total} total
                users)
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  icon={ChevronLeft}
                  disabled={pagination.page <= 1}
                  onClick={() => fetchUsers(pagination.page - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  icon={ChevronRight}
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => fetchUsers(pagination.page + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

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
