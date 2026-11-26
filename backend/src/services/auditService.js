import AuditLog from "../models/AuditLog.js";

/**
 * Log an action to the audit trail.
 * Wrapped in try/catch — logging must NEVER throw or break request flow.
 *
 * @param {Object} params
 * @param {string} params.user - User ID
 * @param {string} params.action - Action performed
 * @param {string} params.resourceType - Type of resource
 * @param {string} params.resourceId - ID of resource
 * @param {Object} params.details - Additional details
 * @param {string} params.ipAddress - Client IP
 * @param {string} params.userAgent - Client user agent
 * @param {string} params.method - HTTP method
 * @param {string} params.path - Request path
 * @param {number} params.statusCode - Response status code
 * @returns {Object|null} Created AuditLog document or null on error
 */
export const logAction = async ({
  user,
  action,
  resourceType,
  resourceId,
  details,
  ipAddress,
  userAgent,
  method,
  path,
  statusCode,
}) => {
  try {
    const logEntry = await AuditLog.create({
      user: user || null,
      action,
      resourceType: resourceType || null,
      resourceId: resourceId || null,
      details: details || null,
      ipAddress: ipAddress || null,
      userAgent: userAgent || null,
      method: method || null,
      path: path || null,
      statusCode: statusCode || null,
    });

    return logEntry;
  } catch (error) {
    // Audit logging must never break request flow
    console.error("Audit logging failed:", error.message);
    return null;
  }
};
