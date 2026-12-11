import { logAction } from "../services/auditService.js";

const MUTATION_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;

const resolveAuditMetadata = (req) => {
    const rawPath = (req.originalUrl || req.path || "").split("?")[0];
    const segments = rawPath.split("/").filter(Boolean);
    const objectIds = segments.filter((seg) => OBJECT_ID_REGEX.test(seg));
    const method = req.method;

    if (rawPath.startsWith("/api/v1/products")) {
        const actionMap = {
            POST: "PRODUCT_CREATED",
            PUT: "PRODUCT_UPDATED",
            DELETE: "PRODUCT_DELETED",
        };
        return {
            action: actionMap[method] || `PRODUCT_${method}`,
            resourceType: "Product",
            resourceId: objectIds[objectIds.length - 1] || null,
        };
    }

    if (rawPath.startsWith("/api/v1/assessments")) {
        const actionMap = {
            POST: "ASSESSMENT_CREATED",
            PUT: "ASSESSMENT_UPDATED",
            DELETE: "ASSESSMENT_DELETED",
        };
        return {
            action: actionMap[method] || `ASSESSMENT_${method}`,
            resourceType: "Assessment",
            resourceId: objectIds[objectIds.length - 1] || null,
        };
    }

    if (rawPath.startsWith("/api/v1/images")) {
        return {
            action: method === "POST" ? "IMAGES_UPLOADED" : method === "DELETE" ? "IMAGE_DELETED" : `IMAGE_${method}`,
            resourceType: "PackageImage",
            resourceId: objectIds[objectIds.length - 1] || null,
            details: objectIds[0] ? { assessmentId: objectIds[0] } : null,
        };
    }

    if (rawPath.startsWith("/api/v1/analysis")) {
        return {
            action: "EXTRACTION_TRIGGERED",
            resourceType: "Assessment",
            resourceId: objectIds[0] || null,
        };
    }

    if (rawPath.startsWith("/api/v1/extractions")) {
        const isApprove = rawPath.endsWith("/approve");
        return {
            action: isApprove
                ? "EXTRACTION_APPROVED"
                : method === "PATCH"
                ? "EXTRACTION_CORRECTED"
                : `EXTRACTION_${method}`,
            resourceType: "Assessment",
            resourceId: objectIds[0] || null,
            details:
                method === "PATCH" && Array.isArray(req.body?.fields)
                    ? { correctedFields: req.body.fields.map((f) => f?.fieldName).filter(Boolean) }
                    : null,
        };
    }

    if (rawPath.startsWith("/api/v1/compliance")) {
        return {
            action: "COMPLIANCE_EVALUATED",
            resourceType: "Assessment",
            resourceId: objectIds[0] || null,
        };
    }

    if (rawPath.startsWith("/api/v1/rules")) {
        const isToggle = rawPath.endsWith("/status");
        const actionMap = {
            POST: "RULE_CREATED",
            PUT: "RULE_UPDATED",
            PATCH: isToggle ? "RULE_STATUS_TOGGLED" : "RULE_UPDATED",
            DELETE: "RULE_DELETED",
        };
        return {
            action: actionMap[method] || `RULE_${method}`,
            resourceType: "LegalRule",
            resourceId: objectIds[0] || null,
        };
    }

    if (rawPath.startsWith("/api/v1/reports")) {
        const isEmail = rawPath.endsWith("/email");
        return {
            action: isEmail ? "REPORT_EMAILED" : "REPORT_GENERATED",
            resourceType: "Report",
            resourceId: objectIds[0] || req.body?.assessmentId || null,
            details: req.body?.reportType ? { reportType: req.body.reportType } : null,
        };
    }

    if (rawPath.startsWith("/api/v1/users")) {
        if (rawPath.endsWith("/profile")) {
            return { action: "PROFILE_UPDATED", resourceType: "User", resourceId: req.user?._id || null };
        }
        if (rawPath.endsWith("/change-password")) {
            return { action: "PASSWORD_CHANGED", resourceType: "User", resourceId: req.user?._id || null };
        }
        return {
            action: method === "DELETE" ? "USER_DELETED_BY_ADMIN" : method === "PATCH" ? "USER_UPDATED_BY_ADMIN" : `USER_${method}`,
            resourceType: "User",
            resourceId: objectIds[0] || null,
        };
    }

    return null;
};

const auditMiddleware = (req, res, next) => {
    res.on("finish", async () => {
        try {
            if (req.auditAction) {
                await logAction({
                    user: req.user?._id || null,
                    action: req.auditAction,
                    resourceType: req.auditResourceType || null,
                    resourceId: req.auditResourceId || null,
                    details: req.auditDetails || null,
                    ipAddress: req.ip,
                    userAgent: req.get("user-agent"),
                    method: req.method,
                    path: (req.originalUrl || "").split("?")[0],
                    statusCode: res.statusCode,
                });
                return;
            }

            if (!req.user || !MUTATION_METHODS.has(req.method)) {
                return;
            }

            const meta = resolveAuditMetadata(req);
            if (!meta) return;

            await logAction({
                user: req.user._id,
                action: meta.action,
                resourceType: meta.resourceType,
                resourceId: meta.resourceId,
                details: meta.details || null,
                ipAddress: req.ip,
                userAgent: req.get("user-agent"),
                method: req.method,
                path: (req.originalUrl || "").split("?")[0],
                statusCode: res.statusCode,
            });
        } catch (error) {
            console.error("Audit logging failed:", error.message);
        }
    });
    next();
};

export default auditMiddleware;
