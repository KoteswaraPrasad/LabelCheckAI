const VALID_MODES = new Set(["mock", "live"]);
const DEFAULT_ML_URL = "http://localhost:8000";
const DEFAULT_ML_TIMEOUT_MS = 120000;
const MAX_ASSESSMENT_IMAGES = 5;

const parsePositiveInteger = (rawValue, envName, fallbackValue) => {
    if (rawValue === undefined || rawValue === null || String(rawValue).trim() === "") {
        return fallbackValue;
    }

    const numericValue = Number(String(rawValue).trim());

    if (!Number.isInteger(numericValue) || numericValue <= 0) {
        throw new Error(
            `Invalid ${envName}: expected a positive integer (milliseconds).`
        );
    }

    return numericValue;
};

const parseServiceUrl = (rawUrl) => {
    const candidate = String(rawUrl || "").trim().replace(/\/+$/, "");

    if (!candidate) {
        throw new Error(
            "Invalid ML_SERVICE_URL: expected a non-empty http:// or https:// URL."
        );
    }

    let parsed;
    try {
        parsed = new URL(candidate);
    } catch {
        throw new Error(
            "Invalid ML_SERVICE_URL: expected a valid http:// or https:// URL."
        );
    }

    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        throw new Error(
            "Invalid ML_SERVICE_URL: protocol must be http:// or https://."
        );
    }

    return candidate;
};

export const getMlConfig = () => {
    const rawMode = process.env.ML_SERVICE_MODE;
    const mode = (rawMode === undefined || String(rawMode).trim() === ""
        ? "mock"
        : String(rawMode).trim()
    ).toLowerCase();

    if (!VALID_MODES.has(mode)) {
        throw new Error(
            `Invalid ML_SERVICE_MODE "${rawMode}". Expected "mock" or "live".`
        );
    }

    const rawUrl = process.env.ML_SERVICE_URL ?? DEFAULT_ML_URL;
    const url = parseServiceUrl(rawUrl);

    if (mode === "live" && (!process.env.ML_SERVICE_URL || !String(process.env.ML_SERVICE_URL).trim())) {
        throw new Error(
            "ML_SERVICE_URL must be configured when ML_SERVICE_MODE=live."
        );
    }

    const timeoutMs = parsePositiveInteger(
        process.env.ML_SERVICE_TIMEOUT,
        "ML_SERVICE_TIMEOUT",
        DEFAULT_ML_TIMEOUT_MS
    );

    return {
        mode,
        url,
        timeoutMs,
        imageDownloadTimeoutMs: Math.min(timeoutMs, 30000),
        maxImages: MAX_ASSESSMENT_IMAGES,
        isMock: mode === "mock",
        isLive: mode === "live"
    };
};

export const validateMlConfig = () => {
    return getMlConfig();
};

export const validateStartupEnv = () => {
    const missing = ["MONGO_URI", "JWT_SECRET"].filter(
        (key) => !process.env[key] || !String(process.env[key]).trim()
    );
    if (missing.length > 0) {
        throw new Error(`Missing required environment variable(s): ${missing.join(", ")}`);
    }
    return getMlConfig();
};
