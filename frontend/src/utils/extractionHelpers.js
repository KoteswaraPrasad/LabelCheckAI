export const toCamelCaseKey = (key) =>
  String(key || "").replace(/_([a-z0-9])/g, (_, ch) => ch.toUpperCase());

export const toSnakeCaseKey = (key) =>
  String(key || "")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase();

const FRONTEND_FIELD_ALIASES = {
  product_name: "productName",
  productname: "productName",
  commodity_name: "productName",
  commodityname: "productName",
  manufacturer_name: "manufacturer",
  manufacturername: "manufacturer",
  manufacturer_address: "manufacturerAddress",
  manufactureraddress: "manufacturerAddress",
  manufacturing_facility_address: "manufacturerAddress",
  manufacturingfacilityaddress: "manufacturerAddress",
  manufacture_date: "manufactureDate",
  manufacturedate: "manufactureDate",
  manufacturing_date: "manufactureDate",
  manufacturingdate: "manufactureDate",
  mfg_date: "manufactureDate",
  mfgdate: "manufactureDate",
  packaging_date: "packagingDate",
  packagingdate: "packagingDate",
  packing_date: "packagingDate",
  packingdate: "packagingDate",
  expiry_date: "expiryDate",
  expirydate: "expiryDate",
  exp_date: "expiryDate",
  expdate: "expiryDate",
  best_before: "bestBefore",
  bestbefore: "bestBefore",
  net_quantity: "netQuantity",
  netquantity: "netQuantity",
  net_gross_quantity: "netQuantity",
  netgrossquantity: "netQuantity",
  gross_quantity: "grossQuantity",
  grossquantity: "grossQuantity",
  fssai_license: "fssaiLicense",
  fssailicense: "fssaiLicense",
  fssai_license_number: "fssaiLicense",
  fssailicensenumber: "fssaiLicense",
  consumer_contact: "consumerContact",
  consumercontact: "consumerContact",
  customer_care_phone: "customerCarePhone",
  customercarephone: "customerCarePhone",
  customer_care_email: "customerCareEmail",
  customercareemail: "customerCareEmail",
  customer_care_address: "customerCareAddress",
  customercareaddress: "customerCareAddress",
};

export const toCanonicalFieldName = (key) => {
  const trimmed = String(key || "").trim();
  if (!trimmed) return "";
  const snake = trimmed.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
  return (
    FRONTEND_FIELD_ALIASES[snake] ||
    FRONTEND_FIELD_ALIASES[snake.replace(/_/g, "")] ||
    toCamelCaseKey(trimmed)
  );
};

export const hasNonEmptyFieldValue = (val) => {
  if (val === null || val === undefined) return false;
  if (typeof val === "string") return val.trim() !== "";
  if (typeof val === "number") return Number.isFinite(val);
  if (typeof val === "boolean") return true;
  if (Array.isArray(val)) return val.some(hasNonEmptyFieldValue);
  if (typeof val === "object") {
    if (Object.hasOwn(val, "value")) return hasNonEmptyFieldValue(val.value);
    return Object.values(val).some(hasNonEmptyFieldValue);
  }
  return false;
};

const LABEL_ACRONYMS = new Set(["MRP", "FSSAI", "OCR", "URL", "ID", "RDA"]);

export const formatFieldLabel = (key) => {
  if (!key) return "—";
  const words = String(key)
    .replace(/[_-]+/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([a-z])(\d)/g, "$1 $2")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) return "—";

  return words
    .map((word) => {
      const upper = word.toUpperCase();
      if (LABEL_ACRONYMS.has(upper)) return upper;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ");
};

export const shouldDisplayExtractedField = (field) => {
  if (!field || !field.fieldName) return false;
  return (
    hasNonEmptyFieldValue(field.value) ||
    Boolean(field.isCorrected) ||
    Boolean(field.isConflicting) ||
    (Array.isArray(field.candidates) && field.candidates.length > 0)
  );
};

/**
 * Categorizes any extracted field dynamically into 'identification', 'declarations',
 * or fallback 'additional' ("Additional Extracted Fields") so unknown fields never vanish.
 */
export const categorizeExtractionField = (field, diagnostics) => {
  const name = String(field?.fieldName || "").trim();
  const canonical = toCanonicalFieldName(name);
  const detailsMap = diagnostics?.fieldDetails || {};
  const explicitCategory = String(
    field?.category ||
      detailsMap[name]?.category ||
      detailsMap[canonical]?.category ||
      ""
  )
    .trim()
    .toLowerCase();

  if (explicitCategory === "identification" || explicitCategory === "product_identification") {
    return "identification";
  }
  if (
    explicitCategory === "declarations" ||
    explicitCategory === "mandatory_declarations" ||
    explicitCategory === "regulatory" ||
    explicitCategory === "consumer"
  ) {
    return "declarations";
  }
  if (explicitCategory === "additional" || explicitCategory === "other") {
    return "additional";
  }

  const lower = canonical.toLowerCase();
  if (
    /^(brand|productname|commodityname|manufacturer|manufacturername|manufacturerdetails|manufactureraddress|packer|packerdetails|importer|importerdetails|marketer)$/.test(
      lower
    )
  ) {
    return "identification";
  }

  if (
    /^(netquantity|grossquantity|mrp|manufacturedate|mfgdate|manufacturingdate|packagingdate|packingdate|expirydate|expdate|bestbefore|countryoforigin|ingredients|fssailicense|fssailicensenumber|consumercontact|customercarephone|customercareemail|customercareaddress|customercareinfo|customercare|consumercaredetails|batchnumber|batchno|lotnumber)$/.test(
      lower
    )
  ) {
    return "declarations";
  }

  return "additional";
};

export const formatExtractedDisplayValue = (value) => {
  if (!hasNonEmptyFieldValue(value)) return null;

  if (Array.isArray(value)) {
    const items = value
      .map((entry) => {
        if (entry === null || entry === undefined) return "";
        if (typeof entry === "object") {
          return entry.value ?? JSON.stringify(entry);
        }
        return String(entry).trim();
      })
      .filter(Boolean);
    return items.join(", ");
  }

  if (typeof value === "object") {
    if (Object.hasOwn(value, "value")) {
      const main = value.value ?? "";
      const unit = value.unit ? ` ${value.unit}` : "";
      const currency = value.currency ? `${value.currency} ` : "";
      const extras = Object.entries(value)
        .filter(([k, v]) => !["value", "unit", "currency"].includes(k) && hasNonEmptyFieldValue(v))
        .map(([k, v]) => `${formatFieldLabel(k)}: ${v}`);
      const primary = `${currency}${main}${unit}`.trim();
      return [primary, ...extras].filter(Boolean).join(" · ");
    }

    const entries = Object.entries(value)
      .filter(([, v]) => hasNonEmptyFieldValue(v))
      .map(([k, v]) =>
        typeof v === "object"
          ? `${formatFieldLabel(k)}: ${formatExtractedDisplayValue(v)}`
          : `${formatFieldLabel(k)}: ${v}`
      );
    return entries.join(" · ");
  }

  return String(value);
};

/**
 * Normalizes OCR confidence for safe display without inventing missing scores.
 * Handles 0-1 floats as well as 0-100 percentages if provided on rawResponse.averageConfidence.
 */
export const formatConfidencePercent = (value) => {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 100) {
    return null;
  }
  const pct = value <= 1 ? value * 100 : value;
  return Math.round(pct * 100) / 100;
};

const pickNumericScore = (...candidates) => {
  for (const val of candidates) {
    if (typeof val === "number" && Number.isFinite(val) && val >= 0 && val <= 100) {
      return val;
    }
  }
  return null;
};

/**
 * Resolves a field's own ML confidence percentage from persisted field metadata or field_details.
 * Never returns global average_confidence and never inherits ML confidence for manual corrections.
 */
export const resolveFieldConfidencePercent = (field, diagnostics) => {
  if (!field || field.isCorrected) return null;
  if (field.isConflicting && !hasNonEmptyFieldValue(field.value)) return null;

  const name = field.fieldName || "";
  const canonical = toCanonicalFieldName(name);
  const detailsMap = diagnostics?.fieldDetails || {};
  const detail =
    detailsMap[name] ||
    detailsMap[canonical] ||
    detailsMap[toSnakeCaseKey(name)] ||
    detailsMap[toSnakeCaseKey(canonical)] ||
    detailsMap[toCamelCaseKey(name)] ||
    null;

  if (detail?.conflict && !hasNonEmptyFieldValue(field.value)) return null;

  const fieldUnitConf =
    typeof field.confidence === "number" && Number.isFinite(field.confidence)
      ? field.confidence
      : null;
  const fieldOcrConf =
    typeof field.sourceOcrConfidence === "number" && Number.isFinite(field.sourceOcrConfidence)
      ? field.sourceOcrConfidence
      : null;

  // Prefer higher-precision sourceOcrConfidence when calibrated unit confidence is absent or rounded to 1
  const rawScore =
    fieldOcrConf !== null && (fieldUnitConf === null || fieldUnitConf === 1)
      ? fieldOcrConf
      : pickNumericScore(
          fieldUnitConf,
          fieldOcrConf,
          field.ocrConfidence,
          detail?.source_ocr_confidence,
          detail?.sourceOcrConfidence,
          detail?.ocr_confidence,
          detail?.ocrConfidence,
          detail?.confidence
        );

  return formatConfidencePercent(rawScore);
};

export const resolveOriginalFieldConfidencePercent = (field) => {
  if (!field || !field.isCorrected) return null;
  const rawScore = pickNumericScore(
    field.originalSourceOcrConfidence,
    field.originalConfidence
  );
  return formatConfidencePercent(rawScore);
};

export const getCandidateConfidencePercent = (candidate) => {
  if (!candidate || typeof candidate !== "object") return null;
  const rawScore = pickNumericScore(
    candidate.sourceOcrConfidence,
    candidate.source_ocr_confidence,
    candidate.ocrConfidence,
    candidate.ocr_confidence,
    candidate.confidence,
    candidate.fieldConfidence,
    candidate.field_confidence
  );
  return formatConfidencePercent(rawScore);
};

/**
 * Extracts safe diagnostics from an ExtractionResult document and its rawResponse.
 */
export const normalizeExtractionDiagnostics = (extraction) => {
  const raw = extraction?.rawResponse && typeof extraction.rawResponse === "object"
    ? extraction.rawResponse
    : {};

  const averageConfidence =
    typeof raw.averageConfidence === "number"
      ? raw.averageConfidence
      : typeof raw.average_confidence === "number"
      ? raw.average_confidence
      : null;

  const extractedText =
    typeof raw.extractedText === "string"
      ? raw.extractedText
      : typeof raw.extracted_text === "string"
      ? raw.extracted_text
      : null;

  const fieldDetails =
    raw.fieldDetails && typeof raw.fieldDetails === "object" && !Array.isArray(raw.fieldDetails)
      ? raw.fieldDetails
      : raw.field_details && typeof raw.field_details === "object" && !Array.isArray(raw.field_details)
      ? raw.field_details
      : {};

  const rawMissingFields = Array.isArray(raw.missingFields)
    ? raw.missingFields
    : Array.isArray(raw.missing_fields)
    ? raw.missing_fields
    : [];

  const rawConflictingFields = Array.isArray(raw.conflictingFields)
    ? raw.conflictingFields
    : Array.isArray(raw.conflicting_fields)
    ? raw.conflicting_fields
    : [];

  const manualReviewRequired = Boolean(
    raw.manualReviewRequired ?? raw.manual_review_required ?? false
  );

  const perImageFailures = [];
  const analyzeImages = Array.isArray(raw.analyzeResult?.images) ? raw.analyzeResult.images : [];
  for (const img of analyzeImages) {
    if (img && (img.accepted === false || img.is_accepted === false || img.status === "rejected")) {
      const reasons = img.reasons || img.issues || (img.error ? [img.error] : img.message ? [img.message] : []);
      perImageFailures.push({
        filename: img.filename || img.original_filename || img.image_name || "Image",
        stage: "analyze",
        reason: Array.isArray(reasons) && reasons.length > 0 ? reasons.join("; ") : "Failed quality checks",
      });
    }
  }

  const extractImages = Array.isArray(raw.perImageResults)
    ? raw.perImageResults
    : Array.isArray(raw.flaskExtractError?.images)
    ? raw.flaskExtractError.images
    : [];
  for (const img of extractImages) {
    if (img && (img.success === false || img.accepted === false || img.status === "failed" || img.status === "error")) {
      const reasons = img.reasons || img.issues || (img.error ? [img.error] : img.message ? [img.message] : []);
      perImageFailures.push({
        filename: img.filename || img.original_filename || img.image_name || "Image",
        stage: "extract",
        reason: Array.isArray(reasons) && reasons.length > 0 ? reasons.join("; ") : "OCR extraction failed",
      });
    }
  }

  const existingCanonicalKeys = new Set();
  for (const f of extraction?.extractedFields || []) {
    if (!f?.fieldName) continue;
    if (hasNonEmptyFieldValue(f.value) || Boolean(f.isCorrected)) {
      existingCanonicalKeys.add(toCamelCaseKey(f.fieldName));
      existingCanonicalKeys.add(toCanonicalFieldName(f.fieldName));
    }
  }

  const missingByCanonical = new Map();
  for (const name of rawMissingFields) {
    if (typeof name !== "string" || !name.trim()) continue;
    const trimmed = name.trim();
    const canonical = toCanonicalFieldName(trimmed);
    const camel = toCamelCaseKey(trimmed);
    if (!missingByCanonical.has(canonical)) {
      missingByCanonical.set(canonical, {
        rawName: trimmed,
        fieldName: canonical,
        label: formatFieldLabel(canonical),
        isResolved:
          existingCanonicalKeys.has(canonical) ||
          existingCanonicalKeys.has(camel) ||
          existingCanonicalKeys.has(trimmed),
      });
    }
  }
  const missingFields = Array.from(missingByCanonical.values());

  const conflictingSet = new Set();
  for (const name of rawConflictingFields) {
    if (typeof name === "string" && name.trim()) {
      conflictingSet.add(name.trim());
      conflictingSet.add(toCamelCaseKey(name.trim()));
      conflictingSet.add(toSnakeCaseKey(name.trim()));
      conflictingSet.add(toCanonicalFieldName(name.trim()));
    }
  }

  return {
    averageConfidence,
    averageConfidencePercent: formatConfidencePercent(averageConfidence),
    extractedText,
    fieldDetails,
    missingFields,
    conflictingFields: rawConflictingFields,
    conflictingSet,
    manualReviewRequired,
    perImageFailures,
    method: raw.method || null,
  };
};

/**
 * Looks up candidate values and source image fallback metadata for a given fieldName.
 */
export const getFieldDiagnosticDetails = (field, diagnostics) => {
  const name = field?.fieldName || "";
  const canonical = toCanonicalFieldName(name);
  const detailsMap = diagnostics?.fieldDetails || {};
  const detail =
    detailsMap[name] ||
    detailsMap[canonical] ||
    detailsMap[toSnakeCaseKey(name)] ||
    detailsMap[toSnakeCaseKey(canonical)] ||
    detailsMap[toCamelCaseKey(name)] ||
    null;

  const rawCandidates =
    Array.isArray(field?.candidates) && field.candidates.length > 0
      ? field.candidates
      : detail?.candidates || detail?.candidate_values || [];

  const candidates = Array.isArray(rawCandidates)
    ? rawCandidates.filter((c) => {
        if (c === null || c === undefined) return false;
        if (typeof c === "object") {
          return hasNonEmptyFieldValue(c.value ?? c.normalizedValue ?? c.originalText);
        }
        return String(c).trim() !== "";
      })
    : [];

  const sourceImageName =
    field?.sourceImage?.originalName ||
    field?.sourceImageName ||
    detail?.source_image ||
    detail?.sourceImage ||
    detail?.filename ||
    detail?.original_filename ||
    null;

  const isConflicting =
    Boolean(field?.isConflicting || detail?.conflicting || detail?.conflict) ||
    Boolean(
      diagnostics?.conflictingSet?.has(name) ||
        diagnostics?.conflictingSet?.has(toCamelCaseKey(name)) ||
        diagnostics?.conflictingSet?.has(canonical)
    );

  const needsReview = Boolean(
    field?.needsReview || detail?.needs_review || detail?.needsReview || isConflicting
  );

  return {
    candidates,
    sourceImageName,
    isConflicting,
    needsReview,
    sourceOcrConfidence:
      typeof field?.sourceOcrConfidence === "number" ? field.sourceOcrConfidence : null,
    originalText: field?.originalText || detail?.original_text || detail?.originalText || null,
  };
};

/**
 * Builds the corrected value payload while preserving extra object properties
 * (such as currency, net/gross metadata, or structured nutrition keys).
 */
export const buildCorrectedFieldValue = (originalFieldValue, editValue, editUnit) => {
  const trimmedValue = String(editValue ?? "").trim();
  const trimmedUnit = String(editUnit ?? "").trim();

  const isPlainObj =
    originalFieldValue !== null &&
    typeof originalFieldValue === "object" &&
    !Array.isArray(originalFieldValue);

  if (isPlainObj) {
    if (Object.hasOwn(originalFieldValue, "value")) {
      if (trimmedValue === "" && trimmedUnit === "") {
        return null;
      }

      const nextObj = {
        ...originalFieldValue,
        value: trimmedValue,
      };

      if (trimmedUnit !== "") {
        nextObj.unit = trimmedUnit;
      } else if (Object.hasOwn(originalFieldValue, "unit")) {
        delete nextObj.unit;
      }

      return nextObj;
    }

    // Structured object without a `.value` key (e.g. nutritionalInfo or multi-key object)
    if (trimmedValue === "") {
      return null;
    }

    if (trimmedValue.startsWith("{") || trimmedValue.startsWith("[")) {
      try {
        return JSON.parse(trimmedValue);
      } catch {
        // Fall through to string if not valid JSON
      }
    }

    return trimmedUnit !== "" ? { value: trimmedValue, unit: trimmedUnit } : trimmedValue;
  }

  if (trimmedUnit !== "") {
    return {
      value: trimmedValue,
      unit: trimmedUnit,
    };
  }

  if (trimmedValue === "") {
    return null;
  }

  if (Array.isArray(originalFieldValue) && trimmedValue.startsWith("[")) {
    try {
      return JSON.parse(trimmedValue);
    } catch {
      return trimmedValue;
    }
  }

  return trimmedValue;
};
