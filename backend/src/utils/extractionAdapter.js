/**
 * Adapts an ExtractionResult document or extractedFields array into a key-value dictionary
 * lookup structure optimized for compliance rule evaluations.
 *
 * Handles both flat primitive values and structured/nested objects safely without data loss.
 *
 * @param {Object|Array} extraction - An ExtractionResult document or its extractedFields array
 * @returns {Record<string, { value: any, rawValue: any, confidence: number|null, sourceImage: any, isCorrected: boolean, originalValue: any }>}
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

        dictionary[fieldName] = {
            value,
            rawValue,
            confidence: typeof item.confidence === "number" ? item.confidence : null,
            sourceImage: item.sourceImage || null,
            isCorrected: Boolean(item.isCorrected),
            originalValue: item.originalValue !== undefined ? item.originalValue : null,
            editReason: item.editReason || null,
            correctedAt: item.correctedAt || null,
            correctedBy: item.correctedBy || null
        };
    }

    return dictionary;
};

export default adaptExtractedFieldsToDictionary;
