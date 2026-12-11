import mongoose from "mongoose";
import AuditLog from "../models/AuditLog.js";
import User from "../models/User.js";

const SENSITIVE_DETAIL_KEYS = new Set([
  "password",
  "currentpassword",
  "newpassword",
  "token",
  "credential",
  "secret",
  "jwt",
  "authorization",
  "apikey",
  "api_secret",
]);

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const sanitizeAuditDetails = (value, depth = 0) => {
  if (depth > 4 || value === null || value === undefined) return value ?? null;
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => sanitizeAuditDetails(item, depth + 1));
  }
  if (typeof value === "object") {
    const cleaned = {};
    for (const [key, val] of Object.entries(value)) {
      if (SENSITIVE_DETAIL_KEYS.has(key.toLowerCase())) continue;
      cleaned[key] = sanitizeAuditDetails(val, depth + 1);
    }
    return cleaned;
  }
  return value;
};

/**
 * Log an action to the audit trail.
 * Wrapped in try/catch — logging must NEVER throw or break request flow.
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
      details: details ? sanitizeAuditDetails(details) : null,
      ipAddress: ipAddress || null,
      userAgent: userAgent || null,
      method: method || null,
      path: path || null,
      statusCode: statusCode || null,
    });

    return logEntry;
  } catch (error) {
    console.error("Audit logging failed:", error.message);
    return null;
  }
};

/**
 * Query paginated AuditLog entries with filtering and safe formatting for admins.
 */
export const queryAuditLogs = async (query = {}) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 20));

  const filter = {};

  if (query.action && String(query.action).trim()) {
    filter.action = String(query.action).trim();
  }

  if (query.resourceType && String(query.resourceType).trim()) {
    filter.resourceType = String(query.resourceType).trim();
  }

  if (query.user && mongoose.isValidObjectId(query.user)) {
    filter.user = new mongoose.Types.ObjectId(query.user);
  }

  if (query.method && String(query.method).trim()) {
    filter.method = String(query.method).trim().toUpperCase();
  }

  if (query.statusCode) {
    filter.statusCode = parseInt(query.statusCode, 10);
  } else if (query.outcome === "success") {
    filter.statusCode = { $gte: 200, $lt: 400 };
  } else if (query.outcome === "error") {
    filter.statusCode = { $gte: 400 };
  }

  if (query.startDate || query.endDate) {
    filter.createdAt = {};
    if (query.startDate) {
      filter.createdAt.$gte = new Date(query.startDate);
    }
    if (query.endDate) {
      const rawEnd = String(query.endDate).trim();
      const end = new Date(rawEnd);
      if (/^\d{4}-\d{2}-\d{2}$/.test(rawEnd)) {
        end.setUTCHours(23, 59, 59, 999);
      }
      filter.createdAt.$lte = end;
    }
  }

  if (query.search && String(query.search).trim()) {
    const trimmed = String(query.search).trim();
    const regex = new RegExp(escapeRegex(trimmed), "i");
    const matchingUsers = await User.find({
      $or: [{ name: regex }, { email: regex }],
    })
      .select("_id")
      .limit(50)
      .lean();

    const orClauses = [
      { action: regex },
      { resourceType: regex },
      { path: regex },
      { method: regex },
    ];

    if (matchingUsers.length > 0) {
      orClauses.push({ user: { $in: matchingUsers.map((u) => u._id) } });
    }

    if (mongoose.isValidObjectId(trimmed)) {
      const objId = new mongoose.Types.ObjectId(trimmed);
      orClauses.push({ resourceId: objId }, { user: objId }, { _id: objId });
    }

    filter.$or = orClauses;
  }

  const skip = (page - 1) * limit;

  const [rawLogs, total, distinctActions, distinctResourceTypes] = await Promise.all([
    AuditLog.find(filter)
      .populate("user", "name email role")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    AuditLog.countDocuments(filter),
    AuditLog.distinct("action"),
    AuditLog.distinct("resourceType"),
  ]);

  const logs = rawLogs.map((entry) => ({
    _id: entry._id,
    user: entry.user
      ? {
          _id: entry.user._id,
          name: entry.user.name,
          email: entry.user.email,
          role: entry.user.role,
        }
      : null,
    action: entry.action,
    resourceType: entry.resourceType || null,
    resourceId: entry.resourceId || null,
    details: entry.details ? sanitizeAuditDetails(entry.details) : null,
    method: entry.method || null,
    path: entry.path || null,
    statusCode: entry.statusCode ?? null,
    userAgent: entry.userAgent || null,
    createdAt: entry.createdAt,
  }));

  return {
    logs,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    },
    filters: {
      actions: distinctActions.filter(Boolean).sort(),
      resourceTypes: distinctResourceTypes.filter(Boolean).sort(),
    },
  };
};

export default {
  logAction,
  queryAuditLogs,
};
