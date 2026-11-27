import { useState } from "react";
import Modal from "../../components/ui/Modal";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Select from "../../components/ui/Select";
import ruleService from "../../services/ruleService";
import { AlertCircle, Save, Check } from "lucide-react";
import toast from "react-hot-toast";

const CATEGORY_OPTIONS = [
  { value: "all", label: "All Categories (Universal)" },
  { value: "packaged_food", label: "Packaged Food" },
  { value: "cosmetics_personal_care", label: "Cosmetics & Personal Care" },
  { value: "household_cleaning", label: "Household Cleaning" },
  { value: "consumer_electronics", label: "Consumer Electronics" },
  { value: "other", label: "Other Commodities" },
];

const RULE_TYPE_OPTIONS = [
  { value: "presence", label: "Presence (Declaration Exists)" },
  { value: "format", label: "Format (Regex Pattern Match)" },
  { value: "range", label: "Range (Numeric Boundary)" },
  { value: "cross_reference", label: "Cross Reference (Field Comparison)" },
  { value: "custom", label: "Custom (Specialized Statutory Logic)" },
];

const SEVERITY_OPTIONS = [
  { value: "mandatory", label: "Mandatory (Statutory Violation)" },
  { value: "recommended", label: "Recommended (Best Practice)" },
  { value: "informational", label: "Informational (Advisory)" },
];

const COMMON_FIELDS = [
  { value: "mrp", label: "mrp (Maximum Retail Price)" },
  { value: "netQuantity", label: "netQuantity (Net Quantity & Unit)" },
  { value: "dateOfManufacture", label: "dateOfManufacture (Mfg / Packing Date)" },
  { value: "expiryDate", label: "expiryDate (Expiry Date)" },
  { value: "bestBefore", label: "bestBefore (Best Before Statement)" },
  { value: "consumerCareDetails", label: "consumerCareDetails (Helpline & Email)" },
  { value: "manufacturerDetails", label: "manufacturerDetails (Name & Address)" },
  { value: "countryOfOrigin", label: "countryOfOrigin (Import Origin)" },
  { value: "unitSalePrice", label: "unitSalePrice (Per-Unit Price)" },
  { value: "dimensions", label: "dimensions (Pack Dimensions)" },
  { value: "genericName", label: "genericName (Common / Generic Name)" },
  { value: "ingredients", label: "ingredients (Ingredient List)" },
  { value: "custom", label: "-- Custom Field Name --" },
];

const computeInitialFormData = (rule) => {
  if (rule) {
    const isKnownField = COMMON_FIELDS.some((f) => f.value === rule.fieldToCheck && f.value !== "custom");
    const config = rule.validationConfig || {};

    let rangeMin = "";
    let rangeMax = "";
    let numericValue = "";

    if (config.value && typeof config.value === "object") {
      rangeMin = config.value.min !== undefined ? String(config.value.min) : "";
      rangeMax = config.value.max !== undefined ? String(config.value.max) : "";
    } else if (config.value !== undefined && config.value !== null) {
      numericValue = String(config.value);
    }

    return {
      ruleCode: rule.ruleCode || "",
      title: rule.title || "",
      description: rule.description || "",
      legalReference: rule.legalReference || "",
      fieldToCheck: isKnownField ? rule.fieldToCheck : "custom",
      customFieldToCheck: isKnownField ? "" : (rule.fieldToCheck || ""),
      ruleType: rule.ruleType || "presence",
      applicableCategories: Array.isArray(rule.applicableCategories) && rule.applicableCategories.length > 0
        ? rule.applicableCategories
        : ["all"],
      severity: rule.severity || "mandatory",
      explanationTemplate: rule.explanationTemplate || "",
      requiresPhysicalVerification: Boolean(rule.requiresPhysicalVerification),
      isActive: rule.isActive !== undefined ? Boolean(rule.isActive) : true,
      isVerified: rule.isVerified !== undefined ? Boolean(rule.isVerified) : true,
      pattern: config.pattern || "",
      operator: config.operator || "",
      numericValue,
      rangeMin,
      rangeMax,
      referencedField: config.referencedField || "dateOfManufacture",
      customLogicKey: config.customLogicKey || "",
    };
  }

  return {
    ruleCode: "",
    title: "",
    description: "",
    legalReference: "Legal Metrology (Packaged Commodities) Rules, 2011",
    fieldToCheck: "mrp",
    customFieldToCheck: "",
    ruleType: "presence",
    applicableCategories: ["all"],
    severity: "mandatory",
    explanationTemplate: "",
    requiresPhysicalVerification: false,
    isActive: true,
    isVerified: true,
    pattern: "",
    operator: "",
    numericValue: "",
    rangeMin: "",
    rangeMax: "",
    referencedField: "dateOfManufacture",
    customLogicKey: "",
  };
};

export const RuleFormModal = ({ isOpen, onClose, rule, onSuccess }) => {
  const isEditing = Boolean(rule?._id);

  const [formData, setFormData] = useState(() => computeInitialFormData(rule));
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleCategoryToggle = (categoryValue) => {
    setFormData((prev) => {
      let updated;
      if (categoryValue === "all") {
        updated = prev.applicableCategories.includes("all") ? [] : ["all"];
      } else {
        const withoutAll = prev.applicableCategories.filter((c) => c !== "all");
        if (withoutAll.includes(categoryValue)) {
          updated = withoutAll.filter((c) => c !== categoryValue);
        } else {
          updated = [...withoutAll, categoryValue];
        }
      }
      return {
        ...prev,
        applicableCategories: updated.length === 0 ? ["all"] : updated,
      };
    });
  };

  const validateForm = () => {
    const errs = {};
    if (!formData.ruleCode.trim()) {
      errs.ruleCode = "Rule code is required (e.g. PCR_2011_R06_MRP)";
    }
    if (!formData.title.trim()) {
      errs.title = "Rule title is required";
    }
    if (!formData.description.trim()) {
      errs.description = "Rule description is required";
    }
    if (!formData.legalReference.trim()) {
      errs.legalReference = "Legal Metrology citation is required";
    }

    const effectiveField = formData.fieldToCheck === "custom"
      ? formData.customFieldToCheck.trim()
      : formData.fieldToCheck;

    if (!effectiveField) {
      errs.fieldToCheck = "Target field to check is required";
    }

    if (formData.ruleType === "format" && !formData.pattern.trim()) {
      errs.pattern = "Regex pattern is required for format verification";
    }

    if (formData.ruleType === "range") {
      if (!formData.operator) {
        errs.operator = "Comparison operator is required";
      }
      if (formData.operator === "between") {
        if (!formData.rangeMin || !formData.rangeMax) {
          errs.rangeValues = "Both minimum and maximum values are required";
        }
      } else if (!formData.numericValue) {
        errs.numericValue = "Threshold value is required";
      }
    }

    if (formData.ruleType === "cross_reference" && !formData.referencedField.trim()) {
      errs.referencedField = "Referenced field is required for cross-reference comparison";
    }

    if (formData.ruleType === "custom" && !formData.customLogicKey.trim()) {
      errs.customLogicKey = "Custom logic evaluation key is required";
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) {
      toast.error("Please fill in all required fields properly.");
      return;
    }

    setIsSubmitting(true);
    try {
      const effectiveField = formData.fieldToCheck === "custom"
        ? formData.customFieldToCheck.trim()
        : formData.fieldToCheck;

      // Construct validationConfig according to rule type
      const validationConfig = {};
      if (formData.ruleType === "format") {
        validationConfig.pattern = formData.pattern.trim();
      } else if (formData.ruleType === "range") {
        validationConfig.operator = formData.operator;
        if (formData.operator === "between") {
          validationConfig.value = {
            min: parseFloat(formData.rangeMin),
            max: parseFloat(formData.rangeMax),
          };
        } else {
          validationConfig.value = parseFloat(formData.numericValue);
        }
      } else if (formData.ruleType === "cross_reference") {
        validationConfig.referencedField = formData.referencedField.trim();
        if (formData.operator) validationConfig.operator = formData.operator;
        if (formData.numericValue) validationConfig.value = formData.numericValue;
      } else if (formData.ruleType === "custom") {
        validationConfig.customLogicKey = formData.customLogicKey.trim();
      }

      const payload = {
        ruleCode: formData.ruleCode.trim().toUpperCase(),
        title: formData.title.trim(),
        description: formData.description.trim(),
        legalReference: formData.legalReference.trim(),
        fieldToCheck: effectiveField,
        ruleType: formData.ruleType,
        applicableCategories: formData.applicableCategories,
        severity: formData.severity,
        validationConfig,
        requiresPhysicalVerification: formData.requiresPhysicalVerification,
        isActive: formData.isActive,
        isVerified: formData.isVerified,
        explanationTemplate: formData.explanationTemplate.trim() || undefined,
      };

      let result;
      if (isEditing) {
        result = await ruleService.updateRule(rule._id, payload);
        toast.success(`Rule '${payload.ruleCode}' updated successfully.`);
      } else {
        result = await ruleService.createRule(payload);
        toast.success(`Rule '${payload.ruleCode}' created successfully.`);
      }

      if (onSuccess) {
        onSuccess(result.rule || result);
      }
      onClose();
    } catch (err) {
      const msg = err.response?.data?.message || err.message || "Failed to save rule.";
      toast.error(msg);
      if (err.response?.data?.errors) {
        const backendErrs = {};
        err.response.data.errors.forEach((e) => {
          backendErrs[e.path || e.param] = e.msg;
        });
        setErrors((prev) => ({ ...prev, ...backendErrs }));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? `Edit Legal Rule: ${rule?.ruleCode}` : "Create New Legal Rule"}
      description={
        isEditing
          ? `Editing version ${rule?.version || 1}. Changes are versioned and audited.`
          : "Define a statutory compliance rule under Legal Metrology (Packaged Commodities) Rules, 2011."
      }
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Basic Rule Identity */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Rule Code"
            required
            placeholder="e.g. PCR_2011_R06_MRP"
            value={formData.ruleCode}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, ruleCode: e.target.value.toUpperCase() }))
            }
            error={errors.ruleCode}
            helperText="Unique uppercase identifier for this statutory rule."
          />

          <Select
            label="Severity Level"
            required
            value={formData.severity}
            onChange={(e) => setFormData((prev) => ({ ...prev, severity: e.target.value }))}
            options={SEVERITY_OPTIONS}
          />
        </div>

        {/* Title & Legal Reference */}
        <Input
          label="Rule Title"
          required
          placeholder="e.g. Maximum Retail Price (MRP) Declaration"
          value={formData.title}
          onChange={(e) => setFormData((prev) => ({ ...prev, title: e.target.value }))}
          error={errors.title}
        />

        <Input
          label="Statutory / Legal Reference"
          required
          placeholder="e.g. Rule 6(1)(e), Legal Metrology (Packaged Commodities) Rules, 2011"
          value={formData.legalReference}
          onChange={(e) => setFormData((prev) => ({ ...prev, legalReference: e.target.value }))}
          error={errors.legalReference}
          helperText="The exact Gazette notification, rule, or sub-clause citation."
        />

        {/* Description */}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-700 tracking-wide">
            Description <span className="text-rose-500">*</span>
          </label>
          <textarea
            rows={3}
            required
            value={formData.description}
            onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
            placeholder="Explain the statutory requirement and compliance expectation..."
            className={`block w-full rounded-lg border text-sm py-2.5 px-3.5 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-700 ${
              errors.description ? "border-rose-400" : "border-slate-300"
            }`}
          />
          {errors.description && (
            <p className="text-xs text-rose-500 font-medium">{errors.description}</p>
          )}
        </div>

        {/* Applicable Categories */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700 tracking-wide">
            Applicable Product Categories <span className="text-rose-500">*</span>
          </label>
          <p className="text-xs text-slate-500">
            Select "All Categories" for universal rules, or select specific target product categories.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
            {CATEGORY_OPTIONS.map((cat) => {
              const isSelected = formData.applicableCategories.includes(cat.value);
              return (
                <button
                  type="button"
                  key={cat.value}
                  onClick={() => handleCategoryToggle(cat.value)}
                  className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs font-medium text-left transition-all ${
                    isSelected
                      ? "bg-teal-50 border-teal-300 text-teal-800 font-semibold ring-1 ring-teal-400/30"
                      : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                      isSelected
                        ? "bg-teal-700 border-teal-700 text-white"
                        : "border-slate-300 bg-white"
                    }`}
                  >
                    {isSelected && <Check className="w-3 h-3" />}
                  </div>
                  <span className="truncate">{cat.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Rule Type & Target Field */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <Select
            label="Rule Type"
            required
            value={formData.ruleType}
            onChange={(e) => setFormData((prev) => ({ ...prev, ruleType: e.target.value }))}
            options={RULE_TYPE_OPTIONS}
          />

          <Select
            label="Target Field to Check"
            required
            value={formData.fieldToCheck}
            onChange={(e) => setFormData((prev) => ({ ...prev, fieldToCheck: e.target.value }))}
            options={COMMON_FIELDS}
          />
        </div>

        {formData.fieldToCheck === "custom" && (
          <Input
            label="Custom Field Name"
            required
            placeholder="e.g. batchNumber, maxUsageLimit"
            value={formData.customFieldToCheck}
            onChange={(e) => setFormData((prev) => ({ ...prev, customFieldToCheck: e.target.value }))}
            error={errors.fieldToCheck}
            helperText="Exact key name in the extracted fields dataset."
          />
        )}

        {/* Dynamic Validation Config Box */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Validation Engine Configuration ({formData.ruleType})
            </span>
          </div>

          {formData.ruleType === "presence" && (
            <div className="text-xs text-slate-600 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
              <span>
                <strong>Presence Verification:</strong> The engine checks whether{" "}
                <code className="text-teal-800 font-mono font-bold">
                  {formData.fieldToCheck === "custom"
                    ? formData.customFieldToCheck || "field"
                    : formData.fieldToCheck}
                </code>{" "}
                was successfully detected, parsed, and contains non-empty statutory content.
              </span>
            </div>
          )}

          {formData.ruleType === "format" && (
            <Input
              label="Regex Pattern"
              required
              placeholder="e.g. ^(\+91[\-\s]?)?[0]?(91)?[6789]\d{9}$ or MRP\s*Rs\.?"
              value={formData.pattern}
              onChange={(e) => setFormData((prev) => ({ ...prev, pattern: e.target.value }))}
              error={errors.pattern}
              helperText="JavaScript-compatible regular expression used to test the field value."
            />
          )}

          {formData.ruleType === "range" && (
            <div className="space-y-3">
              <Select
                label="Comparison Operator"
                required
                value={formData.operator}
                onChange={(e) => setFormData((prev) => ({ ...prev, operator: e.target.value }))}
                options={[
                  { value: "", label: "Select comparison..." },
                  { value: "between", label: "Between (Min & Max)" },
                  { value: ">=", label: "Greater Than or Equal (>=)" },
                  { value: "<=", label: "Less Than or Equal (<=)" },
                  { value: ">", label: "Greater Than (>)" },
                  { value: "<", label: "Less Than (<)" },
                ]}
                error={errors.operator}
              />

              {formData.operator === "between" ? (
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Minimum Value"
                    type="number"
                    step="any"
                    value={formData.rangeMin}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, rangeMin: e.target.value }))
                    }
                    placeholder="Min"
                  />
                  <Input
                    label="Maximum Value"
                    type="number"
                    step="any"
                    value={formData.rangeMax}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, rangeMax: e.target.value }))
                    }
                    placeholder="Max"
                  />
                  {errors.rangeValues && (
                    <p className="col-span-2 text-xs text-rose-500 font-medium">
                      {errors.rangeValues}
                    </p>
                  )}
                </div>
              ) : (
                formData.operator && (
                  <Input
                    label="Threshold Value"
                    type="number"
                    step="any"
                    placeholder="e.g. 100"
                    value={formData.numericValue}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, numericValue: e.target.value }))
                    }
                    error={errors.numericValue}
                  />
                )
              )}
            </div>
          )}

          {formData.ruleType === "cross_reference" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Referenced Field"
                required
                placeholder="e.g. dateOfManufacture"
                value={formData.referencedField}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, referencedField: e.target.value }))
                }
                error={errors.referencedField}
                helperText="Field to compare against."
              />

              <Select
                label="Relationship Operator"
                value={formData.operator}
                onChange={(e) => setFormData((prev) => ({ ...prev, operator: e.target.value }))}
                options={[
                  { value: "after", label: "Chronologically After" },
                  { value: "before", label: "Chronologically Before" },
                  { value: "equals", label: "Equals" },
                  { value: "greater_than", label: "Greater Than" },
                  { value: "less_than", label: "Less Than" },
                ]}
              />
            </div>
          )}

          {formData.ruleType === "custom" && (
            <Input
              label="Custom Statutory Logic Key"
              required
              placeholder="e.g. net_quantity_metric_unit, fssai_14_digit_license"
              value={formData.customLogicKey}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, customLogicKey: e.target.value }))
              }
              error={errors.customLogicKey}
              helperText="Handler identifier registered in complianceService.js"
            />
          )}
        </div>

        {/* Explanation Template */}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-700 tracking-wide">
            Statutory Explanation / Finding Template
          </label>
          <textarea
            rows={2}
            value={formData.explanationTemplate}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, explanationTemplate: e.target.value }))
            }
            placeholder="e.g. Net quantity must be declared using standard metric units (g, kg, ml, l) conforming to Rule 11."
            className="block w-full rounded-lg border border-slate-300 text-sm py-2 px-3 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-700"
          />
          <p className="text-xs text-slate-400">
            Displayed on compliance reports when this requirement is evaluated.
          </p>
        </div>

        {/* Checkbox Flags */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-3">
          <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
            Operational Flags
          </span>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={formData.requiresPhysicalVerification}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  requiresPhysicalVerification: e.target.checked,
                }))
              }
              className="mt-0.5 rounded border-slate-300 text-teal-700 focus:ring-teal-600 w-4 h-4"
            />
            <div>
              <span className="text-xs font-semibold text-slate-800 block">
                Requires Physical Verification
              </span>
              <span className="text-xs text-slate-500 block">
                If checked, evaluations for this rule automatically route to <code>manual_review</code> for physical weighment or laboratory inspection.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={formData.isActive}
              onChange={(e) => setFormData((prev) => ({ ...prev, isActive: e.target.checked }))}
              className="mt-0.5 rounded border-slate-300 text-teal-700 focus:ring-teal-600 w-4 h-4"
            />
            <div>
              <span className="text-xs font-semibold text-slate-800 block">
                Active for Compliance Evaluation
              </span>
              <span className="text-xs text-slate-500 block">
                When active, all packaging assessments matching the applicable category will be evaluated against this rule.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={formData.isVerified}
              onChange={(e) => setFormData((prev) => ({ ...prev, isVerified: e.target.checked }))}
              className="mt-0.5 rounded border-slate-300 text-teal-700 focus:ring-teal-600 w-4 h-4"
            />
            <div>
              <span className="text-xs font-semibold text-slate-800 block">
                Legally Verified Rule
              </span>
              <span className="text-xs text-slate-500 block">
                Indicates this rule has been audited against the latest official Legal Metrology gazettes.
              </span>
            </div>
          </label>
        </div>

        {/* Modal Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" icon={Save} isLoading={isSubmitting}>
            {isEditing ? "Save Rule Changes" : "Create Rule"}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default RuleFormModal;
