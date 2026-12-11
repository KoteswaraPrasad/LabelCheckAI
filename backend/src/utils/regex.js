/**
 * Escapes regular-expression metacharacters so user-provided search text
 * is matched literally in MongoDB $regex / RegExp queries.
 */
export const escapeRegex = (value) =>
    String(value ?? "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
