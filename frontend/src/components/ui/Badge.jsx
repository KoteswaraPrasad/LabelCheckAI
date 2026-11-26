export const Badge = ({ children, variant = "default", className = "" }) => {
  const variants = {
    default: "bg-slate-100 text-slate-700 border-slate-200",
    primary: "bg-indigo-50 text-indigo-700 border-indigo-200",
    success: "bg-emerald-50 text-emerald-700 border-emerald-200",
    warning: "bg-amber-50 text-amber-700 border-amber-200",
    danger: "bg-rose-50 text-rose-700 border-rose-200",
    info: "bg-sky-50 text-sky-700 border-sky-200",
    purple: "bg-purple-50 text-purple-700 border-purple-200",

    // Assessment Status Mappings
    draft: "bg-slate-100 text-slate-700 border-slate-300",
    uploaded: "bg-blue-50 text-blue-700 border-blue-200",
    queued: "bg-amber-50 text-amber-700 border-amber-200",
    processing: "bg-indigo-50 text-indigo-700 border-indigo-300 animate-pulse",
    extraction_review: "bg-teal-50 text-teal-700 border-teal-200",
    ready_for_validation: "bg-cyan-50 text-cyan-700 border-cyan-200",
    validation_completed: "bg-emerald-50 text-emerald-700 border-emerald-300",
    manual_review: "bg-orange-50 text-orange-700 border-orange-300",
    failed: "bg-rose-50 text-rose-700 border-rose-300",

    // Product Category Mappings
    packaged_food: "bg-amber-50 text-amber-800 border-amber-200",
    cosmetics_personal_care: "bg-pink-50 text-pink-700 border-pink-200",
    household_cleaning: "bg-cyan-50 text-cyan-800 border-cyan-200",
    consumer_electronics: "bg-indigo-50 text-indigo-800 border-indigo-200",
    other: "bg-slate-100 text-slate-700 border-slate-200",
  };

  const selectedVariant = variants[variant] || variants.default;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${selectedVariant} ${className}`}
    >
      {variant === "processing" && (
        <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 animate-ping" />
      )}
      {children}
    </span>
  );
};

export default Badge;
