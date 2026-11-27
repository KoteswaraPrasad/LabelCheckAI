import Modal from "../../components/ui/Modal";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import {
  Scale,
  Edit2,
  Power,
  ShieldCheck,
  AlertTriangle,
  Clock,
  User,
  CheckCircle2,
  XCircle,
  FileText,
  Code2,
} from "lucide-react";

const CATEGORY_NAMES = {
  all: "All Categories (Universal)",
  packaged_food: "Packaged Food",
  cosmetics_personal_care: "Cosmetics & Personal Care",
  household_cleaning: "Household Cleaning",
  consumer_electronics: "Consumer Electronics",
  other: "Other Commodities",
};

export const RuleDetailModal = ({
  isOpen,
  onClose,
  rule,
  onEdit,
  onToggleStatus,
  isTogglingStatus = false,
}) => {
  if (!rule) return null;

  const severityBadge = {
    mandatory: "bg-rose-50 text-rose-700 border-rose-200",
    recommended: "bg-amber-50 text-amber-700 border-amber-200",
    informational: "bg-sky-50 text-sky-700 border-sky-200",
  }[rule.severity] || "bg-slate-100 text-slate-700 border-slate-200";

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Legal Rule: ${rule.ruleCode}`}
      description={`Rule Version ${rule.version || 1} • Last updated ${
        rule.updatedAt ? new Date(rule.updatedAt).toLocaleDateString() : "recently"
      }`}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-6">
        {/* Top Header Card */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-teal-800 bg-teal-50 border border-teal-200/80 px-2 py-0.5 rounded-md">
                {rule.ruleCode}
              </span>
              <span className={`text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border ${severityBadge}`}>
                {rule.severity}
              </span>
            </div>
            <h3 className="text-base font-bold text-slate-900 mt-1.5 leading-snug">
              {rule.title}
            </h3>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {rule.isActive ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">
                <CheckCircle2 className="w-3.5 h-3.5" /> Active
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 border border-slate-200">
                <XCircle className="w-3.5 h-3.5" /> Inactive
              </span>
            )}
            {rule.isVerified && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg bg-teal-50 text-teal-800 border border-teal-200">
                <ShieldCheck className="w-3.5 h-3.5" /> Verified
              </span>
            )}
          </div>
        </div>

        {/* Legal Metrology Statutory Reference */}
        <div className="p-4 rounded-xl bg-teal-50/50 border border-teal-100 flex items-start gap-3">
          <Scale className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-teal-800 uppercase tracking-wider block">
              Official Statutory Citation
            </span>
            <p className="text-xs font-semibold text-slate-800 leading-relaxed">
              {rule.legalReference}
            </p>
          </div>
        </div>

        {/* Description */}
        <div className="space-y-1.5">
          <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
            Statutory Requirement & Purpose
          </span>
          <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line bg-white p-3.5 rounded-xl border border-slate-200/80">
            {rule.description}
          </p>
        </div>

        {/* Target Field & Categories Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-3.5 rounded-xl border border-slate-200/80 space-y-1">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
              Target Field To Check
            </span>
            <code className="text-xs font-mono font-bold text-slate-900 block bg-slate-50 p-1 rounded border border-slate-200">
              {rule.fieldToCheck}
            </code>
          </div>

          <div className="p-3.5 rounded-xl border border-slate-200/80 space-y-1">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
              Rule Type
            </span>
            <span className="inline-block text-xs font-semibold text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200 capitalize">
              {rule.ruleType?.replace(/_/g, " ")}
            </span>
          </div>
        </div>

        {/* Applicable Categories */}
        <div className="space-y-2">
          <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
            Applicable Product Categories
          </span>
          <div className="flex flex-wrap gap-1.5">
            {Array.isArray(rule.applicableCategories) && rule.applicableCategories.length > 0 ? (
              rule.applicableCategories.map((cat) => (
                <Badge key={cat} variant={cat === "all" ? "primary" : cat}>
                  {CATEGORY_NAMES[cat] || cat.replace(/_/g, " ")}
                </Badge>
              ))
            ) : (
              <Badge variant="primary">All Categories</Badge>
            )}
          </div>
        </div>

        {/* Physical Verification Flag */}
        {rule.requiresPhysicalVerification && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-800">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <strong>Physical Inspection Mandatory:</strong> This rule cannot be certified by packaging OCR alone and requires physical measurement, tare weight verification, or lab analysis. Compliance engine routes this rule to <code>manual_review</code>.
            </div>
          </div>
        )}

        {/* Validation Configuration Inspector */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 uppercase tracking-wider">
            <Code2 className="w-4 h-4 text-slate-400" />
            <span>Engine Validation Configuration</span>
          </div>

          <div className="p-4 rounded-xl bg-slate-950 text-slate-100 font-mono text-xs overflow-x-auto shadow-inner border border-slate-800">
            <pre className="text-teal-300">
              {JSON.stringify(rule.validationConfig || {}, null, 2)}
            </pre>
          </div>
        </div>

        {/* Explanation Template if available */}
        {rule.explanationTemplate && (
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 uppercase tracking-wider">
              <FileText className="w-4 h-4 text-slate-400" />
              <span>Assessment Finding Template</span>
            </div>
            <p className="text-xs text-slate-600 italic p-3 rounded-lg bg-slate-50 border border-slate-200">
              "{rule.explanationTemplate}"
            </p>
          </div>
        )}

        {/* Audit Metadata Footer */}
        <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <User className="w-3.5 h-3.5 text-slate-400" />
            <span>Created by: <strong>{rule.createdBy?.name || "System Seed"}</strong></span>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span>Version: <strong>v{rule.version || 1}</strong> ({new Date(rule.updatedAt || rule.createdAt).toLocaleDateString()})</span>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-slate-100">
          <Button
            variant={rule.isActive ? "danger" : "outline"}
            size="sm"
            icon={Power}
            onClick={() => onToggleStatus(rule)}
            isLoading={isTogglingStatus}
          >
            {rule.isActive ? "Deactivate Rule" : "Activate Rule"}
          </Button>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <Button variant="outline" size="sm" onClick={onClose}>
              Close
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={Edit2}
              onClick={() => {
                onClose();
                onEdit(rule);
              }}
            >
              Edit Rule
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default RuleDetailModal;
