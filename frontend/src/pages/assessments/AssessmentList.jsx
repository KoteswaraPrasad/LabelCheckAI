import { useState, useEffect, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import assessmentService from "../../services/assessmentService";
import productService from "../../services/productService";
import {
  ClipboardCheck,
  Plus,
  Eye,
  Trash2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import Button from "../../components/ui/Button";
import Select from "../../components/ui/Select";
import Badge from "../../components/ui/Badge";
import Modal from "../../components/ui/Modal";
import Card from "../../components/ui/Card";
import LoadingSpinner from "../../components/ui/LoadingSpinner";
import EmptyState from "../../components/ui/EmptyState";
import toast from "react-hot-toast";

const STATUS_OPTIONS = [
  { value: "", label: "All Statuses" },
  { value: "draft", label: "Draft" },
  { value: "uploaded", label: "Uploaded" },
  { value: "queued", label: "Queued" },
  { value: "processing", label: "Processing" },
  { value: "extraction_review", label: "Extraction Review" },
  { value: "ready_for_validation", label: "Ready for Validation" },
  { value: "validation_completed", label: "Validation Completed" },
  { value: "manual_review", label: "Manual Review" },
  { value: "failed", label: "Failed" },
];

export const AssessmentList = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [assessments, setAssessments] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [selectedStatus, setSelectedStatus] = useState(
    () => searchParams.get("status") || ""
  );

  // Create Modal State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(
    () => searchParams.get("action") === "new"
  );
  const [productList, setProductList] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState("");
  const [assessmentNotes, setAssessmentNotes] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  // Delete State
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchAssessments = useCallback(async (page = 1) => {
    setIsLoading(true);
    try {
      const params = { page, limit: 10 };
      if (selectedStatus) params.status = selectedStatus;

      const data = await assessmentService.getAssessments(params);
      if (data.success) {
        setAssessments(data.assessments || []);
        setPagination(
          data.pagination || { total: 0, page: 1, limit: 10, totalPages: 1 }
        );
      }
    } catch (err) {
      toast.error(err.message || "Failed to load assessments");
    } finally {
      setIsLoading(false);
    }
  }, [selectedStatus]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setIsLoading(true);
      try {
        const params = { page: 1, limit: 10 };
        if (selectedStatus) params.status = selectedStatus;

        const data = await assessmentService.getAssessments(params);
        if (active && data.success) {
          setAssessments(data.assessments || []);
          setPagination(
            data.pagination || { total: 0, page: 1, limit: 10, totalPages: 1 }
          );
        }
      } catch (err) {
        if (active) toast.error(err.message || "Failed to load assessments");
      } finally {
        if (active) setIsLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [selectedStatus]);

  const handleOpenCreateModal = async () => {
    try {
      const res = await productService.getProducts({ limit: 100 });
      if (res.success) {
        setProductList(res.products || []);
        if (res.products?.length > 0) {
          setSelectedProduct(res.products[0]._id);
        }
      }
    } catch {
      toast.error("Failed to load products list");
    }
    setAssessmentNotes("");
    setIsCreateModalOpen(true);
  };

  const handleCloseCreateModal = () => {
    setIsCreateModalOpen(false);
    if (searchParams.get("action") === "new") {
      searchParams.delete("action");
      setSearchParams(searchParams, { replace: true });
    }
  };

  const handleCreateAssessment = async (e) => {
    e.preventDefault();
    if (!selectedProduct) {
      toast.error("Please select a product first.");
      return;
    }

    setIsCreating(true);
    try {
      const res = await assessmentService.createAssessment({
        productId: selectedProduct,
        notes: assessmentNotes.trim() || undefined,
      });

      if (res.success && res.assessment) {
        toast.success("Assessment initialized!");
        handleCloseCreateModal();
        navigate(`/assessments/${res.assessment._id}`);
      }
    } catch (err) {
      toast.error(err.message || "Failed to create assessment");
    } finally {
      setIsCreating(false);
    }
  };

  const handleDeleteAssessment = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const res = await assessmentService.deleteAssessment(deleteTarget._id);
      if (res.success) {
        toast.success("Assessment deleted successfully.");
        setDeleteTarget(null);
        fetchAssessments(pagination.page);
      }
    } catch (err) {
      toast.error(err.message || "Failed to delete assessment");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Compliance Assessments
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Track and manage product packaging label inspection workflows
          </p>
        </div>
        <Button
          variant="primary"
          icon={Plus}
          onClick={handleOpenCreateModal}
          className="shrink-0"
        >
          New Assessment
        </Button>
      </div>

      {/* Filter Bar */}
      <Card className="p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="w-full sm:w-64">
            <Select
              options={STATUS_OPTIONS}
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
            />
          </div>
          <span className="text-xs text-slate-500 font-medium">
            Total {pagination.total} records found
          </span>
        </div>
      </Card>

      {/* Table Section */}
      <Card className="p-0 overflow-hidden">
        {isLoading ? (
          <div className="py-20 flex justify-center">
            <LoadingSpinner message="Fetching assessment runs..." />
          </div>
        ) : assessments.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={ClipboardCheck}
              title="No assessments found"
              description={
                selectedStatus
                  ? "No assessments currently match the selected status filter."
                  : "Begin your first compliance inspection by creating an assessment for a registered product."
              }
              actionLabel="Create Assessment"
              onAction={handleOpenCreateModal}
            />
          </div>
        ) : (
          <div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-6">Assessment Ref</th>
                    <th className="py-3 px-6">Product Details</th>
                    <th className="py-3 px-6">Category</th>
                    <th className="py-3 px-6">Images</th>
                    <th className="py-3 px-6">Workflow Status</th>
                    <th className="py-3 px-6">Created Date</th>
                    <th className="py-3 px-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {assessments.map((a) => (
                    <tr
                      key={a._id}
                      onClick={() => navigate(`/assessments/${a._id}`)}
                      className="hover:bg-slate-50/70 transition-colors cursor-pointer group"
                    >
                      <td className="py-4 px-6 font-mono text-xs text-slate-600 font-medium group-hover:text-teal-700">
                        #{a._id.substring(a._id.length - 8)}
                      </td>
                      <td className="py-4 px-6">
                        <div className="font-semibold text-slate-900 group-hover:text-teal-700 transition-colors">
                          {a.product?.productName || "Unknown Product"}
                        </div>
                        {a.product?.brand && (
                          <div className="text-xs text-slate-500 mt-0.5">
                            {a.product.brand}
                          </div>
                        )}
                      </td>
                      <td className="py-4 px-6">
                        <Badge variant={a.product?.category || "other"}>
                          {a.product?.category?.replace(/_/g, " ") || "other"}
                        </Badge>
                      </td>
                      <td className="py-4 px-6 text-xs text-slate-600 font-medium">
                        {a.images?.length || 0} / 5
                      </td>
                      <td className="py-4 px-6">
                        <Badge variant={a.assessmentStatus}>
                          {a.assessmentStatus?.replace(/_/g, " ")}
                        </Badge>
                      </td>
                      <td className="py-4 px-6 text-xs text-slate-500">
                        {new Date(a.createdAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>
                      <td className="py-4 px-6 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            title="Open Assessment"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/assessments/${a._id}`);
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-teal-700 hover:bg-teal-50 transition-colors"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {(!a.images || a.images.length === 0) && (
                            <button
                              title="Delete Empty Assessment"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeleteTarget(a);
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            {pagination.totalPages > 1 && (
              <div className="flex items-center justify-between px-6 py-4 border-t border-slate-100 bg-slate-50/50">
                <span className="text-xs text-slate-500">
                  Showing page <span className="font-semibold text-slate-700">{pagination.page}</span> of{" "}
                  <span className="font-semibold text-slate-700">{pagination.totalPages}</span> ({pagination.total} records)
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="white"
                    size="sm"
                    disabled={pagination.page <= 1}
                    onClick={() => fetchAssessments(pagination.page - 1)}
                    icon={ChevronLeft}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="white"
                    size="sm"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => fetchAssessments(pagination.page + 1)}
                  >
                    Next <ChevronRight className="w-3.5 h-3.5 ml-1" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Create Assessment Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={handleCloseCreateModal}
        title="Create New Assessment"
        description="Select a packaged product from your catalog to begin label verification"
      >
        <form onSubmit={handleCreateAssessment} className="space-y-4">
          {productList.length === 0 ? (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs">
              You need at least one registered product in your catalog before you can create an assessment.{" "}
              <button
                type="button"
                onClick={() => {
                  handleCloseCreateModal();
                  navigate("/products?action=new");
                }}
                className="underline font-semibold text-amber-900"
              >
                Register a product now
              </button>
            </div>
          ) : (
            <Select
              label="Select Product"
              name="productId"
              required
              options={productList.map((p) => ({
                value: p._id,
                label: `${p.productName} ${p.brand ? `(${p.brand})` : ""}`,
              }))}
              value={selectedProduct}
              onChange={(e) => setSelectedProduct(e.target.value)}
            />
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 tracking-wide mb-1.5">
              Assessment Notes / Batch Tag (Optional)
            </label>
            <textarea
              rows={3}
              placeholder="e.g. Batch Q3 2026 inspection. Verify Net Qty, MRP, and FSSAI declaration..."
              className="block w-full rounded-lg border border-slate-300 text-sm py-2.5 px-3.5 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-700"
              value={assessmentNotes}
              onChange={(e) => setAssessmentNotes(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <Button
              variant="outline"
              onClick={handleCloseCreateModal}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={productList.length === 0}
              isLoading={isCreating}
            >
              Initialize Assessment
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Assessment"
        description="Are you sure you want to delete this draft assessment?"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Assessment Ref:{" "}
            <span className="font-mono font-semibold text-slate-900">
              #{deleteTarget?._id}
            </span>
          </p>
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <Button
              variant="outline"
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              isLoading={isDeleting}
              onClick={handleDeleteAssessment}
            >
              Delete Assessment
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default AssessmentList;
