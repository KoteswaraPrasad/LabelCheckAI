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
        ["manufacturerDetails", ["manufacturer", "manufacturerName", "manufacturerAddress", "packerDetails", "importerDetails"]],
        ["manufactureDate", ["mfgDate", "dateOfManufacture", "packingDate"]],
        ["consumerCare", ["customerCareInfo", "consumerCareDetails", "customerCare"]],
        ["expiryDate", ["expDate", "bestBefore"]],
        ["batchNumber", ["batchNo", "lotNumber"]]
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
