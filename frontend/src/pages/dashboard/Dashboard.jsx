import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import useAuth from "../../context/useAuth";
import productService from "../../services/productService";
import assessmentService from "../../services/assessmentService";
import {
  Package,
  ClipboardCheck,
  PlusCircle,
  ArrowRight,
  TrendingUp,
  Layers,
  Clock,
  Sparkles,
} from "lucide-react";
import Card, { CardHeader } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import LoadingSpinner from "../../components/ui/LoadingSpinner";
import EmptyState from "../../components/ui/EmptyState";

export const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [isLoading, setIsLoading] = useState(true);
  const [stats, setStats] = useState({
    totalProducts: 0,
    totalAssessments: 0,
  });
  const [recentAssessments, setRecentAssessments] = useState([]);

  useEffect(() => {
    let isMounted = true;
    const fetchDashboardData = async () => {
      setIsLoading(true);
      try {
        const [productsRes, assessmentsRes] = await Promise.all([
          productService.getProducts({ limit: 1 }),
          assessmentService.getAssessments({ limit: 5 }),
        ]);

        if (isMounted) {
          setStats({
            totalProducts: productsRes?.pagination?.total || 0,
            totalAssessments: assessmentsRes?.pagination?.total || 0,
          });

          setRecentAssessments(assessmentsRes?.assessments || []);
        }
      } catch (error) {
        console.error("Failed to load dashboard metrics:", error);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    fetchDashboardData();
    return () => {
      isMounted = false;
    };
  }, []);

  const formatDate = (dateString) => {
    if (!dateString) return "—";
    return new Date(dateString).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  if (isLoading) {
    return (
      <div className="py-20 flex justify-center">
        <LoadingSpinner size="lg" message="Loading your compliance dashboard..." />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-6 sm:p-8 border border-slate-800 shadow-sm">
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-400/20 text-indigo-300 text-xs font-semibold mb-3">
            <Sparkles className="w-3.5 h-3.5" /> Legal Metrology Compliance Assistant
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Welcome back, {user?.name || "User"}
          </h1>
          <p className="mt-2 text-sm text-slate-300 leading-relaxed">
            Manage your packaged product catalog, conduct label verification
            workflows, and review regulatory compliance against Legal Metrology Rules.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Button
              variant="primary"
              icon={PlusCircle}
              onClick={() => navigate("/products?action=new")}
            >
              Add New Product
            </Button>
            <Button
              variant="white"
              icon={ClipboardCheck}
              onClick={() => navigate("/assessments?action=new")}
            >
              Create Assessment
            </Button>
          </div>
        </div>

        {/* Subtle Decorative Background Graphic */}
        <div className="absolute -right-12 -bottom-12 w-64 h-64 bg-indigo-600/10 rounded-full blur-2xl pointer-events-none" />
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        <Card hover className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
            <Package className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500">Total Registered Products</p>
            <h3 className="text-2xl font-bold text-slate-900 tracking-tight mt-0.5">
              {stats.totalProducts}
            </h3>
            <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
              <Layers className="w-3 h-3" /> In product catalog
            </p>
          </div>
        </Card>

        <Card hover className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
            <ClipboardCheck className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500">Total Assessments</p>
            <h3 className="text-2xl font-bold text-slate-900 tracking-tight mt-0.5">
              {stats.totalAssessments}
            </h3>
            <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
              <TrendingUp className="w-3 h-3 text-emerald-500" /> Compliance inspection runs
            </p>
          </div>
        </Card>

        <Card hover className="flex items-center gap-4 sm:col-span-2 lg:col-span-1">
          <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 shrink-0">
            <Clock className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500">Active Workflow</p>
            <h3 className="text-sm font-semibold text-slate-800 tracking-tight mt-1 truncate">
              {recentAssessments[0]?.product?.productName || "No recent activity"}
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {recentAssessments[0]
                ? `Last updated: ${formatDate(recentAssessments[0].updatedAt)}`
                : "Create an assessment to start"}
            </p>
          </div>
        </Card>
      </div>

      {/* Recent Assessments Section */}
      <Card>
        <CardHeader
          title="Recent Assessments"
          subtitle="Latest product packaging compliance runs"
          action={
            <Link
              to="/assessments"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
            >
              View all <ArrowRight className="w-3.5 h-3.5" />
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
          <div className="overflow-x-auto mt-4">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                  <th className="pb-3 pl-2">Product Name</th>
                  <th className="pb-3">Category</th>
                  <th className="pb-3">Images</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3">Date</th>
                  <th className="pb-3 text-right pr-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {recentAssessments.map((assessment) => (
                  <tr
                    key={assessment._id}
                    className="hover:bg-slate-50/70 transition-colors cursor-pointer group"
                    onClick={() => navigate(`/assessments/${assessment._id}`)}
                  >
                    <td className="py-3.5 pl-2 font-medium text-slate-900 group-hover:text-indigo-600 transition-colors">
                      {assessment.product?.productName || "Unknown Product"}
                      {assessment.product?.brand && (
                        <span className="block text-xs font-normal text-slate-400">
                          {assessment.product.brand}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5">
                      <Badge variant={assessment.product?.category || "other"}>
                        {assessment.product?.category?.replace(/_/g, " ") || "other"}
                      </Badge>
                    </td>
                    <td className="py-3.5 text-xs text-slate-500">
                      {assessment.images?.length || 0} / 5
                    </td>
                    <td className="py-3.5">
                      <Badge variant={assessment.assessmentStatus}>
                        {assessment.assessmentStatus?.replace(/_/g, " ")}
                      </Badge>
                    </td>
                    <td className="py-3.5 text-xs text-slate-500">
                      {formatDate(assessment.createdAt)}
                    </td>
                    <td className="py-3.5 text-right pr-2">
                      <Link
                        to={`/assessments/${assessment._id}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 inline-flex items-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
};

export default Dashboard;
