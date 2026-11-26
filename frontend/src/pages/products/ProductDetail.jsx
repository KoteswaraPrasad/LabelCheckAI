import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import productService from "../../services/productService";
import assessmentService from "../../services/assessmentService";
import {
  ArrowLeft,
  Barcode,
  Calendar,
  Layers,
  Plus,
  ArrowRight,
} from "lucide-react";
import Card, { CardHeader } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import LoadingSpinner from "../../components/ui/LoadingSpinner";
import Modal from "../../components/ui/Modal";
import toast from "react-hot-toast";

export const ProductDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [product, setProduct] = useState(null);
  const [assessments, setAssessments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAssessmentModalOpen, setIsAssessmentModalOpen] = useState(false);
  const [assessmentNotes, setAssessmentNotes] = useState("");
  const [isCreatingAssessment, setIsCreatingAssessment] = useState(false);

  useEffect(() => {
    let active = true;
    const fetchProductData = async () => {
      setIsLoading(true);
      try {
        const [productRes, assessmentsRes] = await Promise.all([
          productService.getProductById(id),
          assessmentService.getAssessments({ limit: 50 }),
        ]);

        if (active && productRes.success) {
          setProduct(productRes.product);
        }

        if (active && assessmentsRes.success) {
          // Filter assessments linked to this product
          const linked = (assessmentsRes.assessments || []).filter(
            (a) => a.product?._id === id || a.product === id
          );
          setAssessments(linked);
        }
      } catch (err) {
        if (active) toast.error(err.message || "Failed to load product details");
      } finally {
        if (active) setIsLoading(false);
      }
    };

    fetchProductData();
    return () => {
      active = false;
    };
  }, [id]);

  const handleCreateAssessment = async (e) => {
    e.preventDefault();
    setIsCreatingAssessment(true);
    try {
      const res = await assessmentService.createAssessment({
        productId: id,
        notes: assessmentNotes.trim() || undefined,
      });

      if (res.success && res.assessment) {
        toast.success("Assessment created successfully!");
        navigate(`/assessments/${res.assessment._id}`);
      }
    } catch (err) {
      toast.error(err.message || "Failed to create assessment");
    } finally {
      setIsCreatingAssessment(false);
    }
  };

  if (isLoading) {
    return (
      <div className="py-20 flex justify-center">
        <LoadingSpinner size="lg" message="Loading product information..." />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="text-center py-16 space-y-4">
        <p className="text-slate-600">Product not found or access denied.</p>
        <Button onClick={() => navigate("/products")} icon={ArrowLeft}>
          Back to Products
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Back Button & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <button
          onClick={() => navigate("/products")}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Products
        </button>

        <Button
          variant="primary"
          icon={Plus}
          onClick={() => setIsAssessmentModalOpen(true)}
        >
          Start New Assessment
        </Button>
      </div>

      {/* Main Info Card */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                {product.productName}
              </h1>
              <Badge variant={product.category}>
                {product.category?.replace(/_/g, " ")}
              </Badge>
              <span
                className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                  product.status === "active"
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-slate-100 text-slate-600 border border-slate-200"
                }`}
              >
                {product.status || "active"}
              </span>
            </div>
            {product.brand && (
              <p className="text-sm font-medium text-slate-500 mt-1">
                Brand: <span className="text-slate-800">{product.brand}</span>
              </p>
            )}
          </div>
        </div>

        {/* Specs Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6 pt-6 border-t border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600">
              <Barcode className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase">Barcode / EAN</p>
              <p className="text-sm font-mono font-medium text-slate-800">
                {product.barcode || "Not configured"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase">Category Group</p>
              <p className="text-sm font-medium text-slate-800 capitalize">
                {product.category?.replace(/_/g, " ")}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase">Registered Date</p>
              <p className="text-sm font-medium text-slate-800">
                {new Date(product.createdAt).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </p>
            </div>
          </div>
        </div>

        {product.description && (
          <div className="mt-6 pt-6 border-t border-slate-100">
            <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
              Product Description
            </h4>
            <p className="text-sm text-slate-700 leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-200/60">
              {product.description}
            </p>
          </div>
        )}
      </Card>

      {/* Linked Assessments History */}
      <Card>
        <CardHeader
          title="Assessment History"
          subtitle={`Compliance assessments conducted for ${product.productName}`}
        />

        {assessments.length === 0 ? (
          <div className="text-center py-10">
            <p className="text-sm text-slate-500">
              No assessments have been run for this product yet.
            </p>
            <div className="mt-4">
              <Button
                variant="outline"
                size="sm"
                icon={Plus}
                onClick={() => setIsAssessmentModalOpen(true)}
              >
                Create First Assessment
              </Button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto mt-4">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                  <th className="pb-3">Assessment ID</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3">Images</th>
                  <th className="pb-3">Notes</th>
                  <th className="pb-3">Created</th>
                  <th className="pb-3 text-right">View</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {assessments.map((a) => (
                  <tr
                    key={a._id}
                    onClick={() => navigate(`/assessments/${a._id}`)}
                    className="hover:bg-slate-50/70 transition-colors cursor-pointer group"
                  >
                    <td className="py-3 font-mono text-xs text-slate-600 group-hover:text-indigo-600 font-medium">
                      #{a._id.substring(a._id.length - 8)}
                    </td>
                    <td className="py-3">
                      <Badge variant={a.assessmentStatus}>
                        {a.assessmentStatus?.replace(/_/g, " ")}
                      </Badge>
                    </td>
                    <td className="py-3 text-xs text-slate-500">
                      {a.images?.length || 0} images
                    </td>
                    <td className="py-3 text-xs text-slate-600 truncate max-w-xs">
                      {a.notes || "—"}
                    </td>
                    <td className="py-3 text-xs text-slate-500">
                      {new Date(a.createdAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </td>
                    <td className="py-3 text-right">
                      <span className="p-1 rounded text-slate-400 group-hover:text-indigo-600 inline-flex items-center">
                        <ArrowRight className="w-4 h-4" />
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Create Assessment Modal */}
      <Modal
        isOpen={isAssessmentModalOpen}
        onClose={() => setIsAssessmentModalOpen(false)}
        title="Start Assessment"
        description={`Initiate a new label compliance review for "${product.productName}"`}
      >
        <form onSubmit={handleCreateAssessment} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 tracking-wide mb-1.5">
              Assessment Notes (Optional)
            </label>
            <textarea
              rows={3}
              placeholder="e.g. Front and back label inspection for batch #2026-A..."
              className="block w-full rounded-lg border border-slate-300 text-sm py-2.5 px-3.5 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
              value={assessmentNotes}
              onChange={(e) => setAssessmentNotes(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <Button
              variant="outline"
              onClick={() => setIsAssessmentModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={isCreatingAssessment}
            >
              Create Assessment
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default ProductDetail;
