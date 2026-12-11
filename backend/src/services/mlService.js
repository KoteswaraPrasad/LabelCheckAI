import path from "path";
import axios from "axios";
import { getMlConfig } from "../config/mlConfig.js";
import { resolveCanonicalExtractionFieldName } from "../utils/extractionAdapter.js";

const FORMAT_TO_MIME = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    gif: "image/gif",
    bmp: "image/bmp",
    tif: "image/tiff",
    tiff: "image/tiff"
};

const MIME_TO_EXT = {
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "image/bmp": "bmp",
    "image/tiff": "tiff"
};

const SNAKE_CASE_REGEX = /_([a-z0-9])/g;
const MAX_IMAGE_BYTES = 25 * 1024 * 1024;

export class MlServiceError extends Error {
    constructor(
        message,
        { statusCode = 502, code = "ML_SERVICE_ERROR", details = null, rawFailureData = null, warnings = [] } = {}
    ) {
        super(message);
        this.name = "MlServiceError";
        this.statusCode = statusCode;
        this.code = code;
        this.details = details;
        this.rawFailureData = rawFailureData;
        this.warnings = warnings;
    }
}

const toCamelCaseKey = (key) =>
    String(key || "").replace(SNAKE_CASE_REGEX, (_, ch) => ch.toUpperCase());

const isPrivateOrLoopbackHost = (hostname) => {
    if (
        hostname === "localhost" ||
        hostname === "127.0.0.1" ||
        hostname === "::1" ||
        hostname === "[::1]" ||
        hostname.endsWith(".local")
    ) {
        return true;
    }

    const ipv4Match = hostname.match(/^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/);
    if (!ipv4Match) return false;

    const first = Number(ipv4Match[1]);
    const second = Number(ipv4Match[2]);
    return (
        first === 10 ||
        first === 127 ||
        (first === 172 && second >= 16 && second <= 31) ||
        (first === 192 && second === 168) ||
        (first === 169 && second === 254)
    );
};

const shouldDisableProxy = (targetUrl) => {
    try {
        const hostname = new URL(targetUrl).hostname.toLowerCase();
        return isPrivateOrLoopbackHost(hostname);
    } catch {
        return false;
    }
};

const isPlainObject = (value) =>
    value !== null && typeof value === "object" && !Array.isArray(value);

const normalizeContentType = (rawHeader) =>
    String(rawHeader || "")
        .split(";")[0]
        .trim()
        .toLowerCase();

const resolveImageFileMetadata = (imageDoc, index, responseContentType) => {
    const normalizedMime = normalizeContentType(responseContentType);
    const docFormat = String(imageDoc.format || "").trim().toLowerCase().replace(/^\./, "");

    const mimeType =
        (normalizedMime.startsWith("image/") ? normalizedMime : null) ||
        FORMAT_TO_MIME[docFormat] ||
        null;

    if (!mimeType) {
        throw new MlServiceError(
            "Retrieved assessment asset is not a supported image format.",
            { statusCode: 422, code: "INVALID_IMAGE_RESPONSE" }
        );
    }

    const fallbackExt = MIME_TO_EXT[mimeType] || docFormat || "jpg";
    const rawName = String(imageDoc.originalName || "").trim();
    const baseName = rawName ? path.basename(rawName).replace(/[^\w.\-() ]+/g, "_") : "";

    let filename = baseName || `image-${index + 1}.${fallbackExt}`;
    if (!path.extname(filename)) {
        filename = `${filename}.${fallbackExt}`;
    }

    return { filename, mimeType };
};

const validateImageOwnershipAndUrl = (imageDoc, assessmentId) => {
    if (!imageDoc || !imageDoc.imageUrl) {
        throw new MlServiceError(
            "Assessment image is missing a valid storage URL.",
            { statusCode: 400, code: "INVALID_IMAGE_RECORD" }
        );
    }

    if (
        assessmentId &&
        imageDoc.assessment &&
        imageDoc.assessment.toString() !== assessmentId.toString()
    ) {
        throw new MlServiceError(
            "Image does not belong to the requested assessment.",
            { statusCode: 403, code: "IMAGE_OWNERSHIP_MISMATCH" }
        );
    }

    let parsedUrl;
    try {
        parsedUrl = new URL(imageDoc.imageUrl);
    } catch {
        throw new MlServiceError(
            "Stored assessment image URL is malformed.",
            { statusCode: 400, code: "INVALID_IMAGE_URL" }
        );
    }

    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
        throw new MlServiceError(
            "Stored assessment image URL uses an unsupported protocol.",
            { statusCode: 400, code: "INVALID_IMAGE_URL" }
        );
    }
};

export const downloadAssessmentImages = async (assessment, images, config = getMlConfig()) => {
    if (!Array.isArray(images) || images.length === 0) {
        throw new MlServiceError("Upload at least one image before analysis.", {
            statusCode: 400,
            code: "NO_IMAGES"
        });
    }

    if (images.length > config.maxImages) {
        throw new MlServiceError(
            `An assessment can submit at most ${config.maxImages} images for analysis.`,
            { statusCode: 400, code: "TOO_MANY_IMAGES" }
        );
    }

    const assessmentId = assessment?._id || assessment;
    const downloaded = [];

    for (let index = 0; index < images.length; index++) {
        const imageDoc = images[index];
        validateImageOwnershipAndUrl(imageDoc, assessmentId);

        let response;
        try {
            response = await axios.get(imageDoc.imageUrl, {
                responseType: "arraybuffer",
                timeout: config.imageDownloadTimeoutMs,
                maxContentLength: MAX_IMAGE_BYTES,
                maxBodyLength: MAX_IMAGE_BYTES,
                ...(shouldDisableProxy(imageDoc.imageUrl) ? { proxy: false } : {}),
                validateStatus: (status) => status >= 200 && status < 300
            });
        } catch (error) {
            const isTimeout =
                error.code === "ECONNABORTED" ||
                error.code === "ETIMEDOUT" ||
                error.code === "ERR_CANCELED";

            throw new MlServiceError(
                isTimeout
                    ? "Timed out while retrieving assessment images from storage."
                    : "Failed to retrieve assessment images from storage.",
                {
                    statusCode: isTimeout ? 504 : 502,
                    code: "CLOUDINARY_FETCH_FAILED",
                    details: {
                        imageId: imageDoc._id?.toString() || null,
                        filename: imageDoc.originalName || `image-${index + 1}`
                    }
                }
            );
        }

        const buffer = Buffer.isBuffer(response.data)
            ? response.data
            : Buffer.from(response.data || []);

        if (!buffer.length) {
            throw new MlServiceError(
                "Retrieved assessment image file is empty.",
                {
                    statusCode: 422,
                    code: "INVALID_IMAGE_RESPONSE",
                    details: {
                        imageId: imageDoc._id?.toString() || null,
                        filename: imageDoc.originalName || `image-${index + 1}`
                    }
                }
            );
        }

        const contentType = normalizeContentType(response.headers?.["content-type"]);
        if (
            contentType &&
            !contentType.startsWith("image/") &&
            contentType !== "application/octet-stream"
        ) {
            throw new MlServiceError(
                "Retrieved storage asset is not a valid image.",
                {
                    statusCode: 422,
                    code: "INVALID_IMAGE_RESPONSE",
                    details: {
                        imageId: imageDoc._id?.toString() || null,
                        filename: imageDoc.originalName || `image-${index + 1}`
                    }
                }
            );
        }

        const { filename, mimeType } = resolveImageFileMetadata(
            imageDoc,
            index,
            contentType
        );

        downloaded.push({
            index,
            imageId: imageDoc._id?.toString() || null,
            filename,
            mimeType,
            buffer
        });
    }

    return downloaded;
};

const buildImagesFormData = (imageFiles) => {
    const formData = new FormData();
    for (const file of imageFiles) {
        const blob = new Blob([file.buffer], { type: file.mimeType });
        formData.append("images", blob, file.filename);
    }
    return formData;
};

const parseMlJsonPayload = (rawData, endpointName) => {
    if (typeof rawData === "string") {
        try {
            const parsed = JSON.parse(rawData);
            if (!isPlainObject(parsed)) {
                throw new Error("Non-object JSON payload");
            }
            return parsed;
        } catch {
            throw new MlServiceError(
                `ML service returned an invalid JSON response from ${endpointName}.`,
                { statusCode: 502, code: "MALFORMED_ML_JSON" }
            );
        }
    }

    if (!isPlainObject(rawData)) {
        throw new MlServiceError(
            `ML service returned an unexpected response structure from ${endpointName}.`,
            { statusCode: 502, code: "INVALID_ML_RESPONSE" }
        );
    }

    return rawData;
};

const mapAxiosTransportError = (error, endpointName) => {
    if (error instanceof MlServiceError) {
        return error;
    }

    const code = error?.code;
    if (code === "ECONNABORTED" || code === "ETIMEDOUT" || code === "ERR_CANCELED") {
        return new MlServiceError(
            `ML analysis request timed out at ${endpointName}. Please try again.`,
            { statusCode: 504, code: "ML_TIMEOUT" }
        );
    }

    if (
        code === "ECONNREFUSED" ||
        code === "ENOTFOUND" ||
        code === "EAI_AGAIN" ||
        code === "ECONNRESET" ||
        !error?.response
    ) {
        return new MlServiceError(
            "ML analysis service is currently unavailable. Please try again later.",
            { statusCode: 503, code: "ML_UNAVAILABLE" }
        );
    }

    const status = error.response.status;
    if (status === 400) {
        return new MlServiceError(
            "ML service rejected the submitted image payload.",
            { statusCode: 502, code: "ML_BAD_REQUEST" }
        );
    }

    if (status === 413) {
        return new MlServiceError(
            "Submitted images exceed the maximum payload size accepted by the ML service.",
            { statusCode: 413, code: "ML_PAYLOAD_TOO_LARGE" }
        );
    }

    if (status >= 500) {
        return new MlServiceError(
            "ML service encountered an internal processing error.",
            { statusCode: 502, code: "ML_INTERNAL_ERROR" }
        );
    }

    return new MlServiceError(
        `ML service returned an unexpected error (${status}).`,
        { statusCode: 502, code: "ML_HTTP_ERROR" }
    );
};

const postImagesToFlask = async (endpointPath, imageFiles, config) => {
    const formData = buildImagesFormData(imageFiles);

    try {
        const targetUrl = `${config.url}${endpointPath}`;
        const response = await axios.post(targetUrl, formData, {
            timeout: config.timeoutMs,
            maxBodyLength: Infinity,
            maxContentLength: Infinity,
            ...(shouldDisableProxy(targetUrl) ? { proxy: false } : {}),
            transformResponse: [(data) => data],
            validateStatus: () => true
        });

        return {
            status: response.status,
            rawData: response.data
        };
    } catch (error) {
        throw mapAxiosTransportError(error, endpointPath);
    }
};

const isAnalyzeEntryAccepted = (entry) => {
    if (!isPlainObject(entry)) return false;
    if (typeof entry.accepted === "boolean") return entry.accepted;
    if (typeof entry.is_accepted === "boolean") return entry.is_accepted;
    if (typeof entry.quality_passed === "boolean") return entry.quality_passed;
    if (typeof entry.rejected === "boolean") return !entry.rejected;
    if (typeof entry.status === "string") {
        const status = entry.status.toLowerCase();
        if (status === "accepted" || status === "passed" || status === "ok") return true;
        if (status === "rejected" || status === "failed") return false;
    }
    return false;
};

const collectPerImageIssues = (entries = []) =>
    entries.map((entry, idx) => ({
        index: entry?.index ?? entry?.image_index ?? idx,
        filename: entry?.filename || entry?.original_filename || entry?.image_name || entry?.name || `image-${idx + 1}`,
        accepted: entry?.accepted ?? entry?.is_accepted ?? null,
        status: entry?.status || null,
        qualityChecks: entry?.quality_checks || entry?.checks || null,
        reasons: entry?.reasons || entry?.issues || (entry?.error ? [entry.error] : entry?.message ? [entry.message] : [])
    }));

const selectAcceptedImages = (downloadedImages, analyzeData) => {
    const responseImages = Array.isArray(analyzeData.images) ? analyzeData.images : [];
    const acceptedListTop = Array.isArray(analyzeData.accepted) ? analyzeData.accepted : null;

    if (analyzeData.accepted === false && responseImages.length === 0) {
        return [];
    }

    if (analyzeData.accepted_count === 0) {
        return [];
    }

    const acceptedImages = [];
    const usedIndices = new Set();

    if (responseImages.length > 0) {
        responseImages.forEach((entry, entryIdx) => {
            if (!isAnalyzeEntryAccepted(entry)) return;

            let matched = null;
            const explicitIndex =
                entry?.index ??
                entry?.image_index ??
                (Number.isInteger(entry?.image_number) ? entry.image_number - 1 : undefined);

            if (Number.isInteger(explicitIndex) && downloadedImages[explicitIndex] && !usedIndices.has(explicitIndex)) {
                matched = downloadedImages[explicitIndex];
            } else {
                const candidateName = entry?.filename || entry?.original_filename || entry?.image_name || entry?.name;
                const positionalImg = responseImages.length === downloadedImages.length ? downloadedImages[entryIdx] : null;
                if (
                    positionalImg &&
                    !usedIndices.has(entryIdx) &&
                    (!candidateName || positionalImg.filename.toLowerCase() === String(candidateName).trim().toLowerCase())
                ) {
                    matched = positionalImg;
                } else if (candidateName) {
                    matched = downloadedImages.find(
                        (img, idx) =>
                            !usedIndices.has(idx) &&
                            img.filename.toLowerCase() === String(candidateName).trim().toLowerCase()
                    );
                }
                if (!matched && positionalImg && !usedIndices.has(entryIdx)) {
                    matched = positionalImg;
                }
            }

            if (matched) {
                usedIndices.add(matched.index);
                acceptedImages.push(matched);
            }
        });

        return acceptedImages;
    }

    if (acceptedListTop) {
        for (const item of acceptedListTop) {
            if (typeof item === "number" && downloadedImages[item] && !usedIndices.has(item)) {
                usedIndices.add(item);
                acceptedImages.push(downloadedImages[item]);
            } else if (typeof item === "string" || isPlainObject(item)) {
                const targetName = typeof item === "string" ? item : item.filename || item.name;
                const matched = downloadedImages.find(
                    (img, idx) =>
                        !usedIndices.has(idx) &&
                        img.filename.toLowerCase() === String(targetName || "").trim().toLowerCase()
                );
                if (matched) {
                    usedIndices.add(matched.index);
                    acceptedImages.push(matched);
                }
            }
        }
        return acceptedImages;
    }

    if (analyzeData.accepted === true) {
        return downloadedImages;
    }

    return [];
};

const findSourceImageDoc = (candidateNameOrIndex, downloadedImages) => {
    if (!Array.isArray(downloadedImages) || downloadedImages.length === 0) return null;

    if (Number.isInteger(candidateNameOrIndex) && downloadedImages[candidateNameOrIndex]) {
        return downloadedImages[candidateNameOrIndex];
    }

    if (typeof candidateNameOrIndex === "string" && candidateNameOrIndex.trim()) {
        const lower = candidateNameOrIndex.trim().toLowerCase();
        return (
            downloadedImages.find((img) => img.filename.toLowerCase() === lower) ||
            null
        );
    }

    return null;
};

const extractImageRefName = (detail) => {
    if (!isPlainObject(detail)) return null;
    const raw =
        detail.source_image ||
        detail.sourceImage ||
        detail.filename ||
        detail.original_filename ||
        detail.image;
    return typeof raw === "string" && raw.trim() ? raw.trim() : null;
};

const matchSourceImageId = (detail, downloadedImages) => {
    if (!isPlainObject(detail)) return null;

    const candidateIndex =
        detail.image_index ??
        detail.index ??
        (Number.isInteger(detail.image_number) ? detail.image_number - 1 : undefined);
    const byIndex = findSourceImageDoc(candidateIndex, downloadedImages);
    if (byIndex) return byIndex.imageId;

    const byName = findSourceImageDoc(extractImageRefName(detail), downloadedImages);
    return byName ? byName.imageId : null;
};

const hasMeaningfulValue = (val) => {
    if (val === null || val === undefined) return false;
    if (typeof val === "string") return val.trim() !== "";
    if (typeof val === "number") return Number.isFinite(val);
    if (typeof val === "boolean") return true;
    if (Array.isArray(val)) return val.some(hasMeaningfulValue);
    if (isPlainObject(val)) {
        if (Object.hasOwn(val, "value")) return hasMeaningfulValue(val.value);
        return Object.values(val).some(hasMeaningfulValue);
    }
    return false;
};

const normalizeUnitConfidence = (val) => {
    if (typeof val !== "number" || !Number.isFinite(val) || val < 0) return null;
    if (val <= 1) return val;
    if (val <= 100) return Number((val / 100).toFixed(6));
    return null;
};

const normalizeOcrScore = (val) => {
    if (typeof val !== "number" || !Number.isFinite(val) || val < 0 || val > 100) return null;
    return val;
};

const normalizeValueForField = (canonicalField, rawVal) => {
    if (rawVal === null || rawVal === undefined) return null;

    if (typeof rawVal === "string") {
        const cleaned = rawVal.replace(/\u00a0/g, " ").trim();
        if (!cleaned) return null;

        if (canonicalField === "customerCareEmail") {
            return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned) ? cleaned : null;
        }

        if (
            canonicalField === "netQuantity" ||
            canonicalField === "grossQuantity" ||
            canonicalField === "mrp" ||
            canonicalField === "customerCarePhone" ||
            canonicalField === "consumerContact"
        ) {
            return cleaned.replace(/\s+/g, " ");
        }

        return cleaned;
    }

    if (Array.isArray(rawVal)) {
        const items = rawVal
            .map((item) => (typeof item === "string" ? item.replace(/\u00a0/g, " ").trim() : item))
            .filter(hasMeaningfulValue);
        return items.length > 0 ? items : null;
    }

    if (isPlainObject(rawVal) && Object.hasOwn(rawVal, "value")) {
        const { value: innerValue, confidence: _ignoredConf, ...rest } = rawVal;
        const normalizedInner = normalizeValueForField(canonicalField, innerValue);
        const remainingKeys = Object.keys(rest).filter((k) => hasMeaningfulValue(rest[k]));
        if (normalizedInner === null && remainingKeys.length === 0) {
            return null;
        }
        return remainingKeys.length > 0 ? { value: normalizedInner, ...rest } : normalizedInner;
    }

    if (isPlainObject(rawVal)) {
        return hasMeaningfulValue(rawVal) ? rawVal : null;
    }

    return rawVal;
};

const serializeComparableValue = (val) => {
    if (!hasMeaningfulValue(val)) return "";
    if (typeof val === "string") {
        return val.trim().replace(/\s+/g, " ").toLowerCase();
    }
    if (isPlainObject(val)) {
        return JSON.stringify(val);
    }
    return String(val).trim().toLowerCase();
};

const isNoisyCandidateOrValue = (canonicalField, value, originalText = "") => {
    if (!hasMeaningfulValue(value)) return true;

    if (canonicalField === "manufacturer" || canonicalField === "manufacturerAddress") {
        const text = typeof value === "string" ? value.trim() : "";
        if (!text || text.length < 3) return true;

        const lower = text.toLowerCase();
        const origLower = String(originalText || "").toLowerCase();

        // Do not promote marketer addresses into manufacturer/manufacturerAddress
        const hasMarketerPrefix =
            /\bmarketed\s+by\b/i.test(text) || /\bmarketed\s+by\b/i.test(origLower);
        const hasManufacturerPrefix =
            /\b(manufactured|mfg\.?|packed)\s+by\b/i.test(text);
        if (hasMarketerPrefix && !hasManufacturerPrefix) {
            return true;
        }

        // Reject nutrition-table OCR fragments mistakenly captured as manufacturer/address
        if (
            /\b(kcal|saturated\s*fat|mono\s*u\b|mono\s*unsaturated|poly\s*unsaturated|trans\s*fat|cholesterol|sodium|carbohydrates|total\s*sugar|added\s*sugar|per\s*100\s*g|%\s*rda)\b/i.test(
                lower
            )
        ) {
            return true;
        }

        // Reject tiny license-fragment noise without an actual postal address
        if (/^(lic\.?\s*no\.?|fssai)\b/i.test(lower) && text.length < 25) {
            return true;
        }
    }

    return false;
};

const normalizeCandidateEntry = (rawCand, canonicalField, downloadedImages, fallbackDetail = null) => {
    if (rawCand === null || rawCand === undefined) return null;

    if (typeof rawCand === "string" || typeof rawCand === "number") {
        const val = normalizeValueForField(canonicalField, String(rawCand));
        if (!hasMeaningfulValue(val)) return null;
        const srcName = extractImageRefName(fallbackDetail);
        return {
            value: val,
            normalizedValue: val,
            originalText: null,
            confidence: null,
            sourceOcrConfidence: null,
            sourceImage: srcName,
            sourceImageId: findSourceImageDoc(srcName, downloadedImages)?.imageId || null,
            sourceEngine: null,
            needsReview: Boolean(fallbackDetail?.needs_review ?? fallbackDetail?.needsReview)
        };
    }

    if (!isPlainObject(rawCand)) return null;

    const rawVal = rawCand.value ?? rawCand.normalized_value ?? rawCand.normalizedValue ?? null;
    const value = normalizeValueForField(canonicalField, rawVal);
    const normalizedValue =
        normalizeValueForField(
            canonicalField,
            rawCand.normalized_value ?? rawCand.normalizedValue
        ) ?? value;
    const originalText =
        typeof (rawCand.original_text ?? rawCand.originalText) === "string" &&
        (rawCand.original_text ?? rawCand.originalText).trim()
            ? (rawCand.original_text ?? rawCand.originalText).trim()
            : null;

    if (!hasMeaningfulValue(value) && !originalText) return null;

    const srcName = extractImageRefName(rawCand) || extractImageRefName(fallbackDetail);
    const sourceImageId =
        matchSourceImageId(rawCand, downloadedImages) ||
        findSourceImageDoc(srcName, downloadedImages)?.imageId ||
        null;

    return {
        value,
        normalizedValue,
        originalText,
        confidence: normalizeUnitConfidence(
            rawCand.confidence ?? rawCand.field_confidence ?? rawCand.fieldConfidence
        ),
        sourceOcrConfidence: normalizeOcrScore(
            rawCand.source_ocr_confidence ??
                rawCand.sourceOcrConfidence ??
                rawCand.ocr_confidence ??
                rawCand.ocrConfidence
        ),
        sourceImage: srcName,
        sourceImageId,
        sourceEngine:
            typeof (rawCand.source_engine ?? rawCand.sourceEngine) === "string"
                ? (rawCand.source_engine ?? rawCand.sourceEngine).trim()
                : null,
        needsReview: Boolean(rawCand.needs_review ?? rawCand.needsReview)
    };
};

const deduplicateCandidates = (candidates) => {
    const seen = new Map();
    for (const cand of candidates) {
        if (!cand) continue;
        const valKey = serializeComparableValue(cand.normalizedValue ?? cand.value);
        const origKey = String(cand.originalText || "").trim().toLowerCase();
        const imgKey = String(cand.sourceImage || "").trim().toLowerCase();
        const key = `${valKey || origKey}|${imgKey}`;

        const existing = seen.get(key);
        if (!existing) {
            seen.set(key, cand);
        } else {
            // Merge any missing metadata into existing candidate without duplicating
            if (!existing.originalText && cand.originalText) existing.originalText = cand.originalText;
            if (existing.confidence === null && cand.confidence !== null) existing.confidence = cand.confidence;
            if (existing.sourceOcrConfidence === null && cand.sourceOcrConfidence !== null) {
                existing.sourceOcrConfidence = cand.sourceOcrConfidence;
            }
            if (!existing.sourceImageId && cand.sourceImageId) existing.sourceImageId = cand.sourceImageId;
            if (!existing.sourceEngine && cand.sourceEngine) existing.sourceEngine = cand.sourceEngine;
            existing.needsReview = existing.needsReview || cand.needsReview;
        }
    }
    return Array.from(seen.values());
};

const buildNormalizedExtractionPayload = (extractData, downloadedImages) => {
    const structured = isPlainObject(extractData?.structured_fields)
        ? extractData.structured_fields
        : {};
    const fieldDetails = isPlainObject(extractData?.field_details)
        ? extractData.field_details
        : {};
    const validationResults = isPlainObject(extractData?.validation_results)
        ? extractData.validation_results
        : {};
    const extractionFields = Array.isArray(extractData?.extraction?.fields)
        ? extractData.extraction.fields
        : [];
    const additionalEntries = [
        ...(Array.isArray(extractData?.additional_fields) ? extractData.additional_fields : []),
        ...(Array.isArray(extractData?.extraction?.additionalFields)
            ? extractData.extraction.additionalFields
            : [])
    ];

    const conflictingRawSet = new Set();
    for (const name of Array.isArray(extractData?.conflicting_fields)
        ? extractData.conflicting_fields
        : []) {
        const canonical = resolveCanonicalExtractionFieldName(name);
        if (canonical) conflictingRawSet.add(canonical);
    }

    const reviewRawSet = new Set();
    for (const name of Array.isArray(extractData?.review_fields) ? extractData.review_fields : []) {
        const canonical = resolveCanonicalExtractionFieldName(name);
        if (canonical) reviewRawSet.add(canonical);
    }

    const buckets = new Map();
    const ensureBucket = (canonicalField, originalFieldName = null) => {
        if (!buckets.has(canonicalField)) {
            buckets.set(canonicalField, {
                fieldName: canonicalField,
                originalFieldName: originalFieldName ? String(originalFieldName).trim() : null,
                primaryEntries: [],
                secondaryEntries: [],
                candidates: [],
                confidence: null,
                sourceOcrConfidence: null,
                sourceImageId: null,
                sourceImageName: null,
                sourceEngine: null,
                originalText: null,
                normalizedValue: null,
                validationStatus: null,
                validationMessage: null,
                needsReview: reviewRawSet.has(canonicalField),
                isConflicting: conflictingRawSet.has(canonicalField)
            });
        } else if (originalFieldName && !buckets.get(canonicalField).originalFieldName) {
            buckets.get(canonicalField).originalFieldName = String(originalFieldName).trim();
        }
        return buckets.get(canonicalField);
    };

    const mergeMetaFromEntry = (bucket, entry, allowUnitConfidence = false) => {
        if (!isPlainObject(entry)) return;

        if (entry.conflict === true || entry.conflicting === true) {
            bucket.isConflicting = true;
        }
        if (entry.needs_review === true || entry.needsReview === true) {
            bucket.needsReview = true;
        }

        if (allowUnitConfidence && bucket.confidence === null) {
            const conf = normalizeUnitConfidence(
                entry.confidence ?? entry.field_confidence ?? entry.fieldConfidence
            );
            if (conf !== null) bucket.confidence = conf;
        }

        if (bucket.sourceOcrConfidence === null) {
            const ocrScore = normalizeOcrScore(
                entry.source_ocr_confidence ??
                    entry.sourceOcrConfidence ??
                    entry.ocr_confidence ??
                    entry.ocrConfidence
            );
            if (ocrScore !== null) {
                bucket.sourceOcrConfidence = ocrScore;
            } else if (typeof entry.confidence === "number" && entry.confidence > 1 && entry.confidence <= 100) {
                bucket.sourceOcrConfidence = entry.confidence;
            }
        }

        if (!bucket.sourceImageId) {
            const imgId = matchSourceImageId(entry, downloadedImages);
            if (imgId) bucket.sourceImageId = imgId;
        }
        if (!bucket.sourceImageName) {
            const imgName = extractImageRefName(entry);
            if (imgName) bucket.sourceImageName = imgName;
        }
        if (!bucket.sourceEngine) {
            const eng = entry.source_engine ?? entry.sourceEngine;
            if (typeof eng === "string" && eng.trim()) bucket.sourceEngine = eng.trim();
        }
        if (!bucket.originalText) {
            const orig = entry.original_text ?? entry.originalText;
            if (typeof orig === "string" && orig.trim()) bucket.originalText = orig.trim();
        }
        if (!hasMeaningfulValue(bucket.normalizedValue)) {
            const norm = normalizeValueForField(
                bucket.fieldName,
                entry.normalized_value ?? entry.normalizedValue
            );
            if (hasMeaningfulValue(norm)) bucket.normalizedValue = norm;
        }

        const vStatus = entry.validation_status ?? entry.validationStatus ?? entry.status;
        if (!bucket.validationStatus && typeof vStatus === "string" && vStatus.trim()) {
            bucket.validationStatus = vStatus.trim();
        }
        const vMsg = entry.validation_message ?? entry.validationMessage ?? entry.message;
        if (!bucket.validationMessage && typeof vMsg === "string" && vMsg.trim()) {
            bucket.validationMessage = vMsg.trim();
        }

        if (Array.isArray(entry.candidates)) {
            for (const rawCand of entry.candidates) {
                const normCand = normalizeCandidateEntry(
                    rawCand,
                    bucket.fieldName,
                    downloadedImages,
                    entry
                );
                if (normCand) bucket.candidates.push(normCand);
            }
        }
    };

    // 1. Primary structured_fields
    for (const [rawKey, rawVal] of Object.entries(structured)) {
        const canonicalField = resolveCanonicalExtractionFieldName(rawKey);
        if (!canonicalField) continue;

        const bucket = ensureBucket(canonicalField, rawKey);
        if (isPlainObject(rawVal)) {
            if (Object.hasOwn(rawVal, "confidence")) {
                const explicitConf = normalizeUnitConfidence(rawVal.confidence);
                if (explicitConf !== null && bucket.confidence === null) {
                    bucket.confidence = explicitConf;
                }
                if (
                    bucket.sourceOcrConfidence === null &&
                    typeof rawVal.confidence === "number" &&
                    rawVal.confidence > 1 &&
                    rawVal.confidence <= 100
                ) {
                    bucket.sourceOcrConfidence = rawVal.confidence;
                }
            }
            const rawOcr = normalizeOcrScore(
                rawVal.source_ocr_confidence ??
                    rawVal.sourceOcrConfidence ??
                    rawVal.ocr_confidence ??
                    rawVal.ocrConfidence
            );
            if (rawOcr !== null && bucket.sourceOcrConfidence === null) {
                bucket.sourceOcrConfidence = rawOcr;
            }
        }

        const normalizedVal = normalizeValueForField(canonicalField, rawVal);
        if (hasMeaningfulValue(normalizedVal)) {
            bucket.primaryEntries.push({ rawKey, value: normalizedVal });
        }
    }

    // 2. field_details & validation_results metadata
    for (const [rawKey, detail] of Object.entries(fieldDetails)) {
        const canonicalField = resolveCanonicalExtractionFieldName(rawKey);
        if (!canonicalField) continue;
        const bucket = ensureBucket(canonicalField, rawKey);
        mergeMetaFromEntry(bucket, detail, true);

        const valFromDetail = normalizeValueForField(canonicalField, detail?.value);
        if (hasMeaningfulValue(valFromDetail)) {
            bucket.secondaryEntries.push({
                value: valFromDetail,
                originalText: detail?.original_text ?? detail?.originalText ?? null,
                ocrConfidence: detail?.source_ocr_confidence ?? detail?.ocr_confidence ?? null,
                sourceImage: extractImageRefName(detail),
                sourceEngine: detail?.source_engine ?? detail?.sourceEngine ?? null
            });
        }
    }

    for (const [rawKey, vResult] of Object.entries(validationResults)) {
        const canonicalField = resolveCanonicalExtractionFieldName(rawKey);
        if (!canonicalField || !buckets.has(canonicalField) || !isPlainObject(vResult)) continue;
        const bucket = buckets.get(canonicalField);
        if (typeof vResult.status === "string" && vResult.status.trim()) {
            bucket.validationStatus = vResult.status.trim();
        }
        if (typeof vResult.message === "string" && vResult.message.trim()) {
            bucket.validationMessage = vResult.message.trim();
        }
    }

    // 3. extraction.fields canonical summary entries (dynamic)
    for (const entry of extractionFields) {
        if (!isPlainObject(entry) || !entry.fieldName) continue;
        const canonicalField = resolveCanonicalExtractionFieldName(entry.fieldName);
        if (!canonicalField) continue;

        const bucket = ensureBucket(canonicalField, entry.fieldName);
        mergeMetaFromEntry(bucket, entry, true);

        const val = normalizeValueForField(canonicalField, entry.value);
        if (hasMeaningfulValue(val)) {
            bucket.secondaryEntries.push({
                value: val,
                originalText: entry.originalText ?? null,
                ocrConfidence: entry.sourceOcrConfidence ?? entry.ocrConfidence ?? null,
                sourceImage: extractImageRefName(entry),
                sourceEngine: entry.sourceEngine ?? null
            });
        }
    }

    // 4. additional_fields and extraction.additionalFields (dynamic: all non-empty / conflicting fields)
    for (const entry of additionalEntries) {
        if (!isPlainObject(entry) || !entry.fieldName) continue;
        const canonicalField = resolveCanonicalExtractionFieldName(entry.fieldName);
        if (!canonicalField) continue;

        const bucket = ensureBucket(canonicalField, entry.fieldName);
        mergeMetaFromEntry(bucket, entry, false);

        const val = normalizeValueForField(canonicalField, entry.value);
        if (hasMeaningfulValue(val)) {
            bucket.secondaryEntries.push({
                value: val,
                originalText: entry.originalText ?? entry.original_text ?? null,
                ocrConfidence: entry.ocrConfidence ?? entry.sourceOcrConfidence ?? null,
                sourceImage: extractImageRefName(entry),
                sourceEngine: entry.sourceEngine ?? entry.source_engine ?? null
            });
        }
    }

    // 5. Per-image field_confidences fallback (strictly field-specific; never global average_confidence)
    for (const imgEntry of Array.isArray(extractData?.images) ? extractData.images : []) {
        if (!isPlainObject(imgEntry) || !isPlainObject(imgEntry.field_confidences)) continue;
        const imgName = extractImageRefName(imgEntry);
        for (const [rawKey, rawConf] of Object.entries(imgEntry.field_confidences)) {
            const canonicalField = resolveCanonicalExtractionFieldName(rawKey);
            if (!canonicalField || !buckets.has(canonicalField)) continue;
            const bucket = buckets.get(canonicalField);
            const score = normalizeOcrScore(rawConf);
            if (score === null) continue;
            const matchesBucketSource =
                !bucket.sourceImageName ||
                !imgName ||
                bucket.sourceImageName.toLowerCase() === imgName.toLowerCase();
            if (bucket.sourceOcrConfidence === null && matchesBucketSource) {
                bucket.sourceOcrConfidence = score;
                if (!bucket.sourceImageName && imgName) {
                    bucket.sourceImageName = imgName;
                    const doc = findSourceImageDoc(imgName, downloadedImages);
                    if (doc) bucket.sourceImageId = doc.imageId;
                }
            }
        }
    }

    // Resolve each bucket safely without fabricating confidence or resolving conflicts
    const extractedFields = [];
    const enrichedFieldDetails = { ...fieldDetails };
    const enrichedConflictingFields = new Set(
        Array.isArray(extractData?.conflicting_fields) ? extractData.conflicting_fields : []
    );

    for (const bucket of buckets.values()) {
        bucket.candidates = deduplicateCandidates(bucket.candidates);

        // Distinct non-empty candidate values check
        const distinctCandidateValues = new Set(
            bucket.candidates
                .map((c) => serializeComparableValue(c.normalizedValue ?? c.value))
                .filter(Boolean)
        );
        if (distinctCandidateValues.size > 1) {
            bucket.isConflicting = true;
            bucket.needsReview = true;
        }

        // Distinct non-empty primary values across aliases
        const cleanPrimaryEntries = bucket.primaryEntries.filter(
            (e) => !isNoisyCandidateOrValue(bucket.fieldName, e.value, bucket.originalText)
        );
        const distinctPrimaryValues = new Set(
            cleanPrimaryEntries.map((e) => serializeComparableValue(e.value)).filter(Boolean)
        );

        let finalValue = null;

        if (distinctPrimaryValues.size > 1) {
            // Contradictory structured alias values -> preserve conflict as candidates for review
            bucket.isConflicting = true;
            bucket.needsReview = true;
            for (const entry of cleanPrimaryEntries) {
                bucket.candidates.push({
                    value: entry.value,
                    normalizedValue: entry.value,
                    originalText: null,
                    confidence: null,
                    sourceOcrConfidence: null,
                    sourceImage: bucket.sourceImageName,
                    sourceImageId: bucket.sourceImageId,
                    sourceEngine: bucket.sourceEngine,
                    needsReview: true
                });
            }
            bucket.candidates = deduplicateCandidates(bucket.candidates);
        } else if (distinctPrimaryValues.size === 1) {
            finalValue = cleanPrimaryEntries[0].value;
        } else {
            // No valid primary structured_fields value: inspect secondary entries ONLY if no conflict exists
            const cleanSecondary = bucket.secondaryEntries.filter(
                (e) => !isNoisyCandidateOrValue(bucket.fieldName, e.value, e.originalText)
            );
            const distinctSecondaryValues = new Set(
                cleanSecondary.map((e) => serializeComparableValue(e.value)).filter(Boolean)
            );

            if (distinctSecondaryValues.size > 1) {
                bucket.isConflicting = true;
                bucket.needsReview = true;
                for (const entry of cleanSecondary) {
                    const normCand = normalizeCandidateEntry(entry, bucket.fieldName, downloadedImages);
                    if (normCand) bucket.candidates.push(normCand);
                }
                bucket.candidates = deduplicateCandidates(bucket.candidates);
            } else if (!bucket.isConflicting && distinctSecondaryValues.size === 1) {
                finalValue = cleanSecondary[0].value;
                if (!bucket.sourceImageId && cleanSecondary[0].sourceImage) {
                    const doc = findSourceImageDoc(cleanSecondary[0].sourceImage, downloadedImages);
                    if (doc) bucket.sourceImageId = doc.imageId;
                }
                if (!bucket.sourceImageName && cleanSecondary[0].sourceImage) {
                    bucket.sourceImageName = cleanSecondary[0].sourceImage;
                }
            }
        }

        if (bucket.isConflicting) {
            bucket.needsReview = true;
            if (!conflictingRawSet.has(bucket.fieldName)) {
                enrichedConflictingFields.add(bucket.fieldName);
            }
        }

        if (finalValue === null && bucket.candidates.length > 0 && !bucket.validationStatus) {
            bucket.validationStatus = "requiresReview";
        }

        // Unresolved conflicting fields must not assign a single candidate's confidence as field confidence
        if (bucket.isConflicting && finalValue === null) {
            bucket.confidence = null;
            bucket.sourceOcrConfidence = null;
        }

        // Exclude pure empty/missing fields with no conflict and no candidates
        const shouldIncludeBucket =
            hasMeaningfulValue(finalValue) ||
            bucket.isConflicting ||
            bucket.candidates.length > 0;

        if (!shouldIncludeBucket) {
            continue;
        }

        const existingDetail = isPlainObject(enrichedFieldDetails[bucket.fieldName])
            ? enrichedFieldDetails[bucket.fieldName]
            : {};
        if (bucket.candidates.length > 0 || bucket.isConflicting || finalValue !== null) {
            enrichedFieldDetails[bucket.fieldName] = {
                ...existingDetail,
                ...(finalValue !== null ? { value: finalValue } : {}),
                ...(bucket.sourceImageName ? { source_image: bucket.sourceImageName } : {}),
                ...(bucket.candidates.length > 0 ? { candidates: bucket.candidates } : {}),
                conflict: bucket.isConflicting,
                needs_review: bucket.needsReview
            };
        }

        extractedFields.push({
            fieldName: bucket.fieldName,
            originalFieldName: bucket.originalFieldName,
            value: finalValue,
            normalizedValue: hasMeaningfulValue(bucket.normalizedValue)
                ? bucket.normalizedValue
                : finalValue,
            originalText: bucket.originalText,
            confidence: bucket.confidence,
            sourceOcrConfidence: bucket.sourceOcrConfidence,
            sourceImageId: bucket.sourceImageId,
            sourceImageName: bucket.sourceImageName,
            sourceEngine: bucket.sourceEngine,
            validationStatus: bucket.validationStatus,
            validationMessage: bucket.validationMessage,
            needsReview: bucket.needsReview,
            isConflicting: bucket.isConflicting,
            candidates: bucket.candidates
        });
    }

    return {
        extractedFields,
        enrichedFieldDetails,
        enrichedConflictingFields: Array.from(enrichedConflictingFields)
    };
};

export const mapStructuredFields = (extractData, downloadedImages) =>
    buildNormalizedExtractionPayload(extractData, downloadedImages).extractedFields;

export { buildNormalizedExtractionPayload };

const buildExtractionWarnings = (analyzeData, extractData, conflictingFieldsOverride = null) => {
    const warnings = [];

    const analyzeImages = Array.isArray(analyzeData?.images) ? analyzeData.images : [];
    for (const entry of analyzeImages) {
        if (isPlainObject(entry) && !isAnalyzeEntryAccepted(entry)) {
            const name = entry.filename || entry.original_filename || entry.image_name || "Image";
            const reasonList = entry.reasons || entry.issues || (entry.error ? [entry.error] : entry.message ? [entry.message] : []);
            const reasonText = Array.isArray(reasonList) && reasonList.length > 0
                ? `: ${reasonList.join("; ")}`
                : "";
            warnings.push(`Quality check rejected ${name}${reasonText}`);
        }
    }

    if (Array.isArray(extractData?.missing_fields) && extractData.missing_fields.length > 0) {
        warnings.push(`Missing fields reported: ${extractData.missing_fields.join(", ")}`);
    }

    const conflictsList = Array.isArray(conflictingFieldsOverride)
        ? conflictingFieldsOverride
        : Array.isArray(extractData?.conflicting_fields)
        ? extractData.conflicting_fields
        : [];
    if (conflictsList.length > 0) {
        warnings.push(`Conflicting values detected for: ${conflictsList.join(", ")}`);
    }

    if (Array.isArray(extractData?.invalid_fields) && extractData.invalid_fields.length > 0) {
        warnings.push(`Validation flagged invalid fields: ${extractData.invalid_fields.join(", ")}`);
    }

    if (Array.isArray(extractData?.review_fields) && extractData.review_fields.length > 0) {
        warnings.push(`Fields requiring manual review: ${extractData.review_fields.join(", ")}`);
    }

    if (extractData?.manual_review_required) {
        warnings.push("Manual review is required for this extraction.");
    }

    return warnings;
};

const hasSuccessfullyProcessedOcrImages = (extractData) => {
    const imageOutputs = Array.isArray(extractData.images) ? extractData.images : [];

    if (imageOutputs.length > 0) {
        const anySucceeded = imageOutputs.some((img) => {
            if (!isPlainObject(img)) return false;
            if (img.accepted === false || img.success === false || img.status === "failed" || img.status === "error") {
                return false;
            }
            if (img.success === true || img.accepted === true || img.status === "completed" || img.status === "ok" || img.status === "success") {
                return true;
            }
            return Boolean(img.extracted_text || img.word_count > 0 || (Array.isArray(img.lines) && img.lines.length > 0));
        });

        return anySucceeded;
    }

    const hasText = typeof extractData.extracted_text === "string" && extractData.extracted_text.trim().length > 0;
    const hasFields = isPlainObject(extractData.structured_fields) && Object.keys(extractData.structured_fields).length > 0;
    return hasText || hasFields;
};

export const analyzeImagesWithFlask = async (downloadedImages, config = getMlConfig()) => {
    const { status, rawData } = await postImagesToFlask("/analyze", downloadedImages, config);

    if (status < 200 || status >= 300) {
        throw mapAxiosTransportError({ response: { status, data: rawData } }, "/analyze");
    }

    return parseMlJsonPayload(rawData, "/analyze");
};

export const extractFieldsWithFlask = async (acceptedImages, config = getMlConfig()) => {
    const { status, rawData } = await postImagesToFlask("/extract", acceptedImages, config);

    if (status === 422) {
        let parsed422 = null;
        try {
            parsed422 = parseMlJsonPayload(rawData, "/extract");
        } catch {
            parsed422 = { rawError: typeof rawData === "string" ? rawData.slice(0, 500) : null };
        }

        const perImageErrors = collectPerImageIssues(parsed422?.images);
        const manualReviewRequired = parsed422?.manual_review_required ?? true;

        throw new MlServiceError(
            "OCR extraction could not process the submitted images and requires manual review.",
            {
                statusCode: 422,
                code: "EXTRACTION_UNPROCESSABLE",
                details: {
                    stage: "extract",
                    httpStatus: 422,
                    manualReviewRequired: Boolean(manualReviewRequired),
                    perImageErrors,
                    validationSummary: parsed422?.validation_summary || null
                },
                warnings: [
                    "OCR extraction returned HTTP 422; manual review is required.",
                    ...perImageErrors
                        .filter((item) => item.reasons.length > 0)
                        .map((item) => `${item.filename}: ${item.reasons.join("; ")}`)
                ],
                rawFailureData: {
                    provider: "flask-ml",
                    stage: "extract",
                    httpStatus: 422,
                    failed: true,
                    manualReviewRequired: Boolean(manualReviewRequired),
                    perImageResults: parsed422?.images || [],
                    validationSummary: parsed422?.validation_summary || null,
                    missingFields: parsed422?.missing_fields || [],
                    invalidFields: parsed422?.invalid_fields || [],
                    reviewFields: parsed422?.review_fields || [],
                    flaskExtractError: parsed422
                }
            }
        );
    }

    if (status < 200 || status >= 300) {
        throw mapAxiosTransportError({ response: { status, data: rawData } }, "/extract");
    }

    return parseMlJsonPayload(rawData, "/extract");
};

export const processAssessmentWithFlask = async (assessment, images, config = getMlConfig()) => {
    const downloadedImages = await downloadAssessmentImages(assessment, images, config);

    const analyzeData = await analyzeImagesWithFlask(downloadedImages, config);
    const acceptedImages = selectAcceptedImages(downloadedImages, analyzeData);

    if (acceptedImages.length === 0) {
        const perImageResults = collectPerImageIssues(analyzeData.images);
        throw new MlServiceError(
            "All uploaded images failed quality inspection and were rejected before OCR extraction.",
            {
                statusCode: 422,
                code: "NO_ACCEPTED_IMAGES",
                details: {
                    stage: "analyze",
                    totalImages: analyzeData.total_images ?? downloadedImages.length,
                    acceptedCount: 0,
                    rejectedCount: analyzeData.rejected_count ?? downloadedImages.length,
                    manualReviewRequired: true,
                    perImageResults
                },
                warnings: perImageResults.map((item) =>
                    item.reasons.length > 0
                        ? `Quality check rejected ${item.filename}: ${item.reasons.join("; ")}`
                        : `Quality check rejected ${item.filename}`
                ),
                rawFailureData: {
                    provider: "flask-ml",
                    stage: "analyze",
                    failed: true,
                    manualReviewRequired: true,
                    analyzeResult: {
                        totalImages: analyzeData.total_images ?? downloadedImages.length,
                        acceptedCount: analyzeData.accepted_count ?? 0,
                        rejectedCount: analyzeData.rejected_count ?? downloadedImages.length,
                        accepted: analyzeData.accepted ?? false,
                        images: analyzeData.images ?? []
                    },
                    flaskAnalyze: analyzeData
                }
            }
        );
    }

    const extractData = await extractFieldsWithFlask(acceptedImages, config);

    if (!hasSuccessfullyProcessedOcrImages(extractData)) {
        const perImageErrors = collectPerImageIssues(extractData.images);
        throw new MlServiceError(
            "OCR extraction produced no readable image results.",
            {
                statusCode: 422,
                code: "NO_PROCESSED_OCR_IMAGES",
                details: {
                    stage: "extract",
                    manualReviewRequired: Boolean(extractData.manual_review_required ?? true),
                    perImageErrors
                },
                warnings: buildExtractionWarnings(analyzeData, extractData),
                rawFailureData: {
                    provider: "flask-ml",
                    stage: "extract",
                    failed: true,
                    manualReviewRequired: Boolean(extractData.manual_review_required ?? true),
                    analyzeResult: analyzeData,
                    flaskExtract: extractData
                }
            }
        );
    }

    const modelVersion = extractData.method ? `flask-${extractData.method}` : "flask-ocr";
    const {
        extractedFields,
        enrichedFieldDetails,
        enrichedConflictingFields
    } = buildNormalizedExtractionPayload(extractData, acceptedImages);
    const warnings = buildExtractionWarnings(analyzeData, extractData, enrichedConflictingFields);

    return {
        modelVersion,
        extractedFields,
        warnings,
        imagesProcessed: acceptedImages.length,
        provider: "flask-ml",
        extractedText: extractData.extracted_text ?? null,
        averageConfidence:
            typeof extractData.average_confidence === "number"
                ? extractData.average_confidence
                : null,
        wordCount: typeof extractData.word_count === "number" ? extractData.word_count : null,
        method: extractData.method ?? null,
        lines: Array.isArray(extractData.lines) ? extractData.lines : [],
        perImageResults: Array.isArray(extractData.images) ? extractData.images : [],
        structuredFields: extractData.structured_fields ?? {},
        fieldDetails: enrichedFieldDetails,
        missingFields: Array.isArray(extractData.missing_fields) ? extractData.missing_fields : [],
        conflictingFields: enrichedConflictingFields,
        validationResults: extractData.validation_results ?? {},
        invalidFields: Array.isArray(extractData.invalid_fields) ? extractData.invalid_fields : [],
        reviewFields: Array.isArray(extractData.review_fields) ? extractData.review_fields : [],
        validationSummary: extractData.validation_summary ?? null,
        manualReviewRequired: Boolean(extractData.manual_review_required || enrichedConflictingFields.length > 0),
        analyzeResult: {
            totalImages: analyzeData.total_images ?? downloadedImages.length,
            acceptedCount: analyzeData.accepted_count ?? acceptedImages.length,
            rejectedCount: analyzeData.rejected_count ?? (downloadedImages.length - acceptedImages.length),
            accepted: analyzeData.accepted ?? true,
            images: Array.isArray(analyzeData.images) ? analyzeData.images : []
        },
        flaskAnalyze: analyzeData,
        flaskExtract: extractData
    };
};

export const submitToMlService = async (assessment, images) => {
    try {
        const config = getMlConfig();
        const data = await processAssessmentWithFlask(assessment, images, config);

        return {
            success: true,
            data
        };
    } catch (error) {
        const mlError =
            error instanceof MlServiceError
                ? error
                : mapAxiosTransportError(error, "/extract");

        return {
            success: false,
            error: mlError.message,
            statusCode: mlError.statusCode,
            code: mlError.code,
            details: mlError.details,
            warnings: mlError.warnings,
            rawFailureData: mlError.rawFailureData
        };
    }
};

export const checkMlJobStatus = async () => {
    return {
        success: false,
        error: "Flask ML integration executes synchronously without background job polling."
    };
};

/**
 * Generate sample extraction data for development.
 * This is simulated data, not an actual ML result.
 */
export const getMockExtractionResult = async (imageUrls) => {
    try {
        await new Promise(resolve => setTimeout(resolve, 1500));

        return {
            success: true,
            data: {
                modelVersion: "mock-1.0.0",
                extractedFields: {
                    productName: {
                        value: "Whole Wheat Atta",
                        confidence: 0.95
                    },
                    brand: {
                        value: "Aashirvaad",
                        confidence: 0.97
                    },
                    netQuantity: {
                        value: "5",
                        unit: "kg",
                        confidence: 0.93
                    },
                    mrp: {
                        value: "295",
                        currency: "INR",
                        confidence: 0.91
                    },
                    mfgDate: {
                        value: "2026-08-15",
                        confidence: 0.88
                    },
                    expDate: {
                        value: "2027-02-15",
                        confidence: 0.87
                    },
                    ingredients: [
                        { value: "Whole Wheat Grain", confidence: 0.92 },
                        { value: "Fortified with Iron", confidence: 0.85 },
                        { value: "Folic Acid", confidence: 0.83 },
                        { value: "Vitamin B12", confidence: 0.81 }
                    ],
                    manufacturerName: {
                        value: "ITC Limited",
                        confidence: 0.96
                    },
                    manufacturerAddress: {
                        value:
                            "ITC Limited, Virginia House, 37 J.L. Nehru Road, Kolkata 700071",
                        confidence: 0.82
                    },
                    countryOfOrigin: {
                        value: "India",
                        confidence: 0.98
                    },
                    fssaiLicense: {
                        value: "10012011000125",
                        confidence: 0.89
                    },
                    nutritionalInfo: {
                        type: {
                            energy: "348 kcal",
                            protein: "12.1 g",
                            carbohydrates: "73.4 g",
                            totalFat: "1.7 g",
                            dietaryFibre: "11.4 g",
                            sodium: "4 mg"
                        },
                        confidence: 0.78
                    },
                    allergenInfo: {
                        value: "Contains: Wheat (Gluten)",
                        confidence: 0.86
                    },
                    vegetarianMark: {
                        value: "vegetarian",
                        confidence: 0.99
                    },
                    batchNumber: {
                        value: "B2026081500234",
                        confidence: 0.84
                    },
                    storageInstructions: {
                        value:
                            "Store in a cool and dry place. Keep away from direct sunlight.",
                        confidence: 0.79
                    },
                    customerCareInfo: {
                        value:
                            "Consumer Helpline: 1800-419-0202, Email: customercare@itc.in",
                        confidence: 0.77
                    },
                    declarations: {
                        value:
                            "This product is made from 100% whole wheat grain.",
                        confidence: 0.73
                    }
                },
                warnings: [
                    "Simulated extraction data. Not produced by an ML model."
                ],
                processingTimeMs: 1500,
                imagesProcessed: imageUrls?.length || 0
            }
        };
    } catch (error) {
        return {
            success: false,
            error: error.message || "Mock extraction failed"
        };
    }
};

export const isMockMode = () => getMlConfig().isMock;
