import AuditLog from "../models/AuditLog.js";

const auditMiddleware = (req, res, next) => {
    res.on("finish", async () => {
        try {
            if (!req.auditAction) return;

            await AuditLog.create({
                user: req.user?._id || null,
                action: req.auditAction,
                resourceType: req.auditResourceType || undefined,
                resourceId: req.auditResourceId || undefined,
                ipAddress: req.ip,
                userAgent: req.get("user-agent"),
                method: req.method,
                path: req.originalUrl,
                statusCode: res.statusCode,
            });
        } catch (error) {
            console.error("Audit logging failed:", error.message);
        }
    });
    next();
};

export default auditMiddleware;
