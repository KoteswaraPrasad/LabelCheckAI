import CleanupTask from "../models/CleanupTask.js";
import { deleteImageFromCloudinary } from "./imageService.js";

const computeBackoffMs = (attempts) => {
    const exponent = Math.max(0, attempts - 1);
    return Math.min(15 * 60 * 1000, 30 * 1000 * 2 ** exponent);
};

/**
 * Enqueues durable Cloudinary cleanup tasks inside an active MongoDB transaction session.
 */
export const enqueueCloudinaryCleanupTasks = async (
    publicIds,
    assessmentId,
    session
) => {
    const uniquePublicIds = [
        ...new Set(
            (publicIds || [])
                .map((id) => (typeof id === "string" ? id.trim() : ""))
                .filter(Boolean)
        ),
    ];

    if (uniquePublicIds.length === 0) {
        return [];
    }

    const docs = uniquePublicIds.map((publicId) => ({
        resourceType: "cloudinary_image",
        publicId,
        assessmentId: assessmentId || null,
        status: "pending",
        attempts: 0,
        nextRetryAt: new Date(),
    }));

    return CleanupTask.insertMany(docs, session ? { session } : {});
};

/**
 * Processes pending Cloudinary cleanup tasks.
 * - Marks successful deletions (including already-missing "not found" assets) as "completed".
 * - Preserves failed deletions as "pending" with incremented attempts, backoff, and error summary.
 * - Never throws on individual asset failures so callers can handle database commits safely.
 */
export const processPendingCleanupTasks = async ({
    taskIds = null,
    limit = 20,
    forceRetryDue = false,
} = {}) => {
    const query = { status: "pending" };

    if (Array.isArray(taskIds) && taskIds.length > 0) {
        query._id = { $in: taskIds };
    } else if (!forceRetryDue) {
        query.nextRetryAt = { $lte: new Date() };
    }

    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
    const tasks = await CleanupTask.find(query)
        .sort({ createdAt: 1 })
        .limit(safeLimit);

    let completed = 0;
    let pending = 0;
    const details = [];

    for (const task of tasks) {
        const now = new Date();
        task.attempts += 1;
        task.lastAttemptAt = now;

        try {
            const cloudinaryRes = await deleteImageFromCloudinary(task.publicId);
            task.status = "completed";
            task.completedAt = now;
            task.lastError = null;
            await task.save();

            completed += 1;
            details.push({
                taskId: task._id,
                publicId: task.publicId,
                status: "completed",
                cloudinaryResult: cloudinaryRes?.result || "ok",
            });
        } catch (error) {
            task.status = "pending";
            task.lastError = String(error?.message || "Cloudinary cleanup failed.").slice(0, 500);
            task.nextRetryAt = new Date(Date.now() + computeBackoffMs(task.attempts));
            await task.save();

            pending += 1;
            details.push({
                taskId: task._id,
                publicId: task.publicId,
                status: "pending",
                attempts: task.attempts,
                error: task.lastError,
            });
        }
    }

    return {
        processed: tasks.length,
        completed,
        pending,
        details,
    };
};
