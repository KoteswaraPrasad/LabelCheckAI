const CANONICAL_FIELD_ALIASES = {
    product_name: "productName",
    productname: "productName",
    commodity_name: "productName",
    commodityname: "productName",
    brand: "brand",
    manufacturer: "manufacturer",
    manufacturer_name: "manufacturer",
    manufacturername: "manufacturer",
    manufacturer_address: "manufacturerAddress",
    manufactureraddress: "manufacturerAddress",
    manufacturing_facility_address: "manufacturerAddress",
    manufacturingfacilityaddress: "manufacturerAddress",
    packer: "packer",
    packer_details: "packer",
    packerdetails: "packer",
    importer: "importer",
    importer_details: "importer",
    importerdetails: "importer",
    batch_number: "batchNumber",
    batchnumber: "batchNumber",
    batch_no: "batchNumber",
    batchno: "batchNumber",
    lot_number: "batchNumber",
    lotnumber: "batchNumber",
    manufacture_date: "manufactureDate",
    manufacturedate: "manufactureDate",
    manufacturing_date: "manufactureDate",
    manufacturingdate: "manufactureDate",
    mfg_date: "manufactureDate",
    mfgdate: "manufactureDate",
    date_of_manufacture: "manufactureDate",
    dateofmanufacture: "manufactureDate",
    packaging_date: "packagingDate",
    packagingdate: "packagingDate",
    packing_date: "packagingDate",
    packingdate: "packagingDate",
    packed_on: "packagingDate",
    packedon: "packagingDate",
    expiry_date: "expiryDate",
    expirydate: "expiryDate",
    exp_date: "expiryDate",
    expdate: "expiryDate",
    use_by: "expiryDate",
    useby: "expiryDate",
    best_before: "bestBefore",
    bestbefore: "bestBefore",
    net_quantity: "netQuantity",
    netquantity: "netQuantity",
    net_gross_quantity: "netQuantity",
    netgrossquantity: "netQuantity",
    gross_quantity: "grossQuantity",
    grossquantity: "grossQuantity",
    mrp: "mrp",
    maximum_retail_price: "mrp",
    maximumretailprice: "mrp",
    country_of_origin: "countryOfOrigin",
    countryoforigin: "countryOfOrigin",
    ingredients: "ingredients",
    fssai_license: "fssaiLicense",
    fssailicense: "fssaiLicense",
    fssai_license_number: "fssaiLicense",
    fssailicensenumber: "fssaiLicense",
    consumer_contact: "consumerContact",
    consumercontact: "consumerContact",
    customer_care_phone: "customerCarePhone",
    customercarephone: "customerCarePhone",
    consumer_care_phone: "customerCarePhone",
    consumercarephone: "customerCarePhone",
    customer_care_email: "customerCareEmail",
    customercareemail: "customerCareEmail",
    consumer_care_email: "customerCareEmail",
    consumercareemail: "customerCareEmail",
    customer_care_address: "customerCareAddress",
    customercareaddress: "customerCareAddress",
    consumer_care_address: "customerCareAddress",
    consumercareaddress: "customerCareAddress",
    customer_care_info: "customerCareInfo",
    customercareinfo: "customerCareInfo",
    nutritional_info: "nutritionalInfo",
    nutritionalinfo: "nutritionalInfo",
    nutritional_information: "nutritionalInfo",
    nutritionalinformation: "nutritionalInfo",
    allergen_info: "allergenInfo",
    allergeninfo: "allergenInfo",
    vegetarian_mark: "vegetarianMark",
    vegetarianmark: "vegetarianMark",
    vegetarian_status: "vegetarianMark",
    vegetarianstatus: "vegetarianMark",
    storage_instructions: "storageInstructions",
    storageinstructions: "storageInstructions",
    declarations: "declarations"
};

export const SUPPORTED_EXTRACTION_FIELDS = new Set(Object.values(CANONICAL_FIELD_ALIASES));

export const toCamelCaseFieldKey = (key) =>
    String(key || "")
        .trim()
        .replace(/_([a-z0-9])/g, (_, ch) => ch.toUpperCase());

/**
 * Resolves ML/OCR field names and legacy aliases to the canonical LabelCheckAI field name.
 */
export const resolveCanonicalExtractionFieldName = (rawKey) => {
    const trimmed = String(rawKey || "").trim();
    if (!trimmed) return "";

    const lookupKey = trimmed
        .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
        .replace(/[^a-z0-9_]/gi, "_")
        .toLowerCase();

    if (CANONICAL_FIELD_ALIASES[lookupKey]) {
        return CANONICAL_FIELD_ALIASES[lookupKey];
    }

    const compactKey = lookupKey.replace(/_/g, "");
    if (CANONICAL_FIELD_ALIASES[compactKey]) {
        return CANONICAL_FIELD_ALIASES[compactKey];
    }

    return toCamelCaseFieldKey(trimmed);
};

/**
 * Adapts an ExtractionResult document or extractedFields array into a key-value dictionary
 * lookup structure optimized for compliance rule evaluations.
 *
 * Handles both flat primitive values and structured/nested objects safely without data loss.
 * Resolves duplicate field names safely by prioritizing human corrections and higher confidence scores.
 *
 * @param {Object|Array} extraction - An ExtractionResult document or its extractedFields array
 * @returns {Record<string, { value: any, rawValue: any, confidence: number|null, sourceImage: any, isCorrected: boolean, originalValue: any, editReason: string|null, correctedAt: Date|null, correctedBy: any }>}
 */
export const adaptExtractedFieldsToDictionary = (extraction) => {
    const dictionary = {};

    if (!extraction) {
        return dictionary;
    }

    // Support extraction document, subdocument array, or already-adapted dictionary
    const fieldsList = Array.isArray(extraction)
        ? extraction
        : Array.isArray(extraction.extractedFields)
        ? extraction.extractedFields
        : null;

    if (!fieldsList) {
        // If it's already an object dictionary, return as is
        if (typeof extraction === "object") {
            return extraction;
        }
        return dictionary;
    }

    for (const item of fieldsList) {
        if (!item || !item.fieldName) continue;

        const fieldName = String(item.fieldName).trim();
        let value = item.value;
        const rawValue = item.value;

        // If the value is a nested object (e.g. { value: "5", unit: "kg" }), extract the primary value
        // while retaining the full structure under rawValue
        if (
            typeof value === "object" &&
            value !== null &&
            !Array.isArray(value) &&
            Object.prototype.hasOwnProperty.call(value, "value")
        ) {
            value = value.value;
        }

        const isCorrected = Boolean(item.isCorrected);
        const confidence = typeof item.confidence === "number" ? item.confidence : null;

        // Handle duplicate fields safely:
        // 1. A human-corrected field always supersedes an uncorrected duplicate
        // 2. If neither is corrected, prefer the one with higher confidence score
        if (dictionary[fieldName]) {
            const existing = dictionary[fieldName];
            if (!isCorrected && existing.isCorrected) {
                continue;
            }
            if (!isCorrected && !existing.isCorrected && (confidence || 0) < (existing.confidence || 0)) {
                continue;
            }
        }

        dictionary[fieldName] = {
            value,
            rawValue,
            confidence,
            sourceImage: item.sourceImage || null,
            isCorrected,
            originalValue: item.originalValue !== undefined ? item.originalValue : null,
            editReason: item.editReason || null,
            correctedAt: item.correctedAt || null,
            correctedBy: item.correctedBy || null
        };
    }

    // Non-overwriting canonical field aliases so LegalRule fieldToCheck keys match
    // both canonical declarations and ML/OCR field variants.
    const aliasGroups = [
        ["manufacturerDetails", ["manufacturer", "manufacturerName", "manufacturerAddress", "packer", "packerDetails", "importer", "importerDetails"]],
        ["manufactureDate", ["mfgDate", "dateOfManufacture", "packingDate", "packagingDate", "manufacturingDate"]],
        ["consumerCare", ["customerCareInfo", "consumerCareDetails", "customerCare", "consumerContact", "customerCarePhone", "customerCareEmail", "customerCareAddress"]],
        ["expiryDate", ["expDate", "bestBefore"]],
        ["batchNumber", ["batchNo", "lotNumber"]],
        ["fssaiLicense", ["fssaiLicenseNumber"]]
    ];

    for (const [canonicalKey, aliases] of aliasGroups) {
        if (!dictionary[canonicalKey]) {
            const matchedAlias = aliases.find(
                (alias) => dictionary[alias] && dictionary[alias].value !== null && dictionary[alias].value !== undefined && String(dictionary[alias].value).trim() !== ""
            );
            if (matchedAlias) {
                dictionary[canonicalKey] = dictionary[matchedAlias];
            }
        }
    }

    return dictionary;
};

export default adaptExtractedFieldsToDictionary;
