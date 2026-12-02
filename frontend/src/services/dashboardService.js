import api from "./api";

/**
 * Service to aggregate live dashboard metrics and workflow statistics
 * from existing backend endpoints (/assessments, /products, /rules).
 */
export const dashboardService = {
  /**
   * Fetch all real metrics for the dashboard across assessments, products, and rules.
   * Scoped to current authenticated user (inspectors see their records, admins see all).
   *
   * @param {Object} options
   * @param {string} options.role - User role ("admin" | "inspector")
   * @returns {Promise<Object>} Aggregated real dashboard metrics
   */
  async getDashboardData({ role = "inspector" } = {}) {
    // Run real queries concurrently
    const queries = [
      api.get("/assessments", { params: { limit: 6 } }), // 0: Recent assessments (up to 6)
      api.get("/assessments", { params: { limit: 1 } }), // 1: Total assessments
      api.get("/products", { params: { limit: 1 } }),    // 2: Total products
      // Status counts based on actual backend assessmentStatus enum values
      api.get("/assessments", { params: { status: "draft", limit: 1 } }),             // 3
      api.get("/assessments", { params: { status: "uploaded", limit: 1 } }),          // 4
      api.get("/assessments", { params: { status: "processing", limit: 1 } }),        // 5
      api.get("/assessments", { params: { status: "extraction_review", limit: 1 } }),  // 6
      api.get("/assessments", { params: { status: "ready_for_validation", limit: 1 } }), // 7
      api.get("/assessments", { params: { status: "validation_completed", limit: 1 } }), // 8
      api.get("/assessments", { params: { status: "manual_review", limit: 1 } }),     // 9
      api.get("/assessments", { params: { status: "failed", limit: 1 } }),            // 10
      api.get("/assessments", { params: { status: "queued", limit: 1 } }),            // 11
    ];

    if (role === "admin") {
      queries.push(api.get("/rules", { params: { limit: 1 } })); // 12
    }

    const results = await Promise.all(queries);

    const recentAssessments = results[0].data?.assessments || [];
    const totalAssessments = results[1].data?.pagination?.total || 0;
    const totalProducts = results[2].data?.pagination?.total || 0;

    const statusDistribution = {
      draft: results[3].data?.pagination?.total || 0,
      uploaded: results[4].data?.pagination?.total || 0,
      processing: (results[5].data?.pagination?.total || 0) + (results[11].data?.pagination?.total || 0),
      extraction_review: results[6].data?.pagination?.total || 0,
      ready_for_validation: results[7].data?.pagination?.total || 0,
      validation_completed: results[8].data?.pagination?.total || 0,
      manual_review: results[9].data?.pagination?.total || 0,
      failed: results[10].data?.pagination?.total || 0,
    };

    const totalRules = role === "admin" ? (results[12]?.data?.total ?? null) : null;

    // Derived operational groups based on real counts
    const inProgress = statusDistribution.draft + statusDistribution.uploaded + statusDistribution.processing;
    const pendingAction = statusDistribution.extraction_review + statusDistribution.ready_for_validation + statusDistribution.manual_review + statusDistribution.failed;
    const completed = statusDistribution.validation_completed;

    return {
      overview: {
        totalAssessments,
        totalProducts,
        totalRules,
        completedAssessments: completed,
        inProgressAssessments: inProgress,
        pendingActionAssessments: pendingAction,
      },
      statusDistribution,
      actionableItems: {
        extractionReview: statusDistribution.extraction_review,
        readyForValidation: statusDistribution.ready_for_validation,
        manualReview: statusDistribution.manual_review,
        failedProcessing: statusDistribution.failed,
      },
      recentAssessments,
    };
  },
};

export default dashboardService;
