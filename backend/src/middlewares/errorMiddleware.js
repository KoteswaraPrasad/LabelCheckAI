import ApiError from "../utils/ApiError.js";

export const errorHandler = (err, req, res, next) => {
    console.error("Error:", err.message || err);

    let statusCode = err.statusCode || 500;
    let message = err.message || "Internal server error";
    let errors = err.errors || [];

    // ApiError — use directly
    if (err instanceof ApiError) {
        statusCode = err.statusCode;
        message = err.message;
        errors = err.errors;
    }

    // CORS origin denial
    else if (err.message === "CORS origin not allowed") {
        statusCode = 403;
        message = "Cross-origin request blocked.";
    }

    // Mongoose ValidationError
    else if (err.name === "ValidationError") {
        statusCode = 400;
        message = "Validation failed";
        errors = Object.values(err.errors).map((e) => ({
            field: e.path,
            message: e.message,
        }));
    }

    // Mongoose CastError
    else if (err.name === "CastError") {
        statusCode = 400;
        message = `Invalid ${err.path}: ${err.value}`;
    }

    // Mongoose duplicate key
    else if (err.code === 11000) {
        statusCode = 409;
        const field = Object.keys(err.keyValue).join(", ");
        message = `Duplicate value for: ${field}`;
    }

    // Multer errors
    else if (err.name === "MulterError") {
        if (err.code === "LIMIT_FILE_SIZE") {
            statusCode = 413;
            message = "File too large. Each uploaded image must be 10 MB or smaller.";
        } else if (err.code === "LIMIT_FILE_COUNT" || err.code === "LIMIT_UNEXPECTED_FILE") {
            statusCode = 400;
            message = "A maximum of 5 images can be uploaded per request using the 'images' field.";
        } else {
            statusCode = 400;
            message = err.message;
        }
    }

    // JWT errors
    else if (err.name === "JsonWebTokenError") {
        statusCode = 401;
        message = "Invalid token";
    } else if (err.name === "TokenExpiredError") {
        statusCode = 401;
        message = "Token has expired";
    }

    // Default 500
    else {
        statusCode = 500;
        message = "Internal server error";
    }

    const response = {
        success: false,
        message,
        errors: errors.length ? errors : undefined,
    };

    if (process.env.NODE_ENV !== "production") {
        response.stack = err.stack;
    }

    res.status(statusCode).json(response);
};
