export const Badge = ({ children, variant = "default", className = "" }) => {
  const variants = {
    default: "bg-slate-100 text-slate-700 border-slate-200",
    primary: "bg-teal-50 text-teal-800 border-teal-200/80",
    success: "bg-emerald-50 text-emerald-800 border-emerald-200/80",
    warning: "bg-amber-50 text-amber-800 border-amber-200/80",
    danger: "bg-rose-50 text-rose-800 border-rose-200/80",
    info: "bg-sky-50 text-sky-800 border-sky-200/80",
    purple: "bg-purple-50 text-purple-800 border-purple-200/80",

    // Assessment Status Mappings
    draft: "bg-slate-100 text-slate-700 border-slate-300",
    uploaded: "bg-sky-50 text-sky-800 border-sky-200",
    queued: "bg-amber-50 text-amber-800 border-amber-200",
    processing: "bg-teal-50 text-teal-800 border-teal-300 animate-pulse",
    extraction_review: "bg-cyan-50 text-cyan-800 border-cyan-200",
    ready_for_validation: "bg-teal-50 text-teal-800 border-teal-300",
    validation_completed: "bg-emerald-50 text-emerald-800 border-emerald-300",
    manual_review: "bg-amber-50 text-amber-800 border-amber-300",
    failed: "bg-rose-50 text-rose-800 border-rose-300",

    // Product Category Mappings
    packaged_food: "bg-amber-50 text-amber-800 border-amber-200",
    cosmetics_personal_care: "bg-pink-50 text-pink-700 border-pink-200",
    household_cleaning: "bg-cyan-50 text-cyan-800 border-cyan-200",
    consumer_electronics: "bg-teal-50 text-teal-800 border-teal-200",
    other: "bg-slate-100 text-slate-700 border-slate-200",
  };

  const selectedVariant = variants[variant] || variants.default;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${selectedVariant} ${className}`}
    >
      {variant === "processing" && (
        <span className="w-1.5 h-1.5 rounded-full bg-teal-600 animate-ping" />
      )}
      {children}
    </span>
  );
};

export default Badge;
