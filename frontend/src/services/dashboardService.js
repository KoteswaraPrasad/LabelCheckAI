import api from "./api";

/**
 * Service to fetch role-scoped dashboard metrics, compliance distribution,
 * and recent activity in a single backend request.
 */
export const dashboardService = {
  async getDashboardData() {
    const response = await api.get("/assessments/dashboard-summary");
    const payload = response.data || {};

    return {
      overview: payload.overview || {
        totalAssessments: 0,
        totalProducts: 0,
        totalRules: null,
        completedAssessments: 0,
        pendingAssessments: 0,
        processingAssessments: 0,
        failedAssessments: 0,
        inProgressAssessments: 0,
        pendingActionAssessments: 0,
        compliantAssessments: 0,
        nonCompliantAssessments: 0,
        manualReviewAssessments: 0,
      },
      statusDistribution: payload.statusDistribution || {
        draft: 0,
        uploaded: 0,
        processing: 0,
        extraction_review: 0,
        ready_for_validation: 0,
        validation_completed: 0,
        manual_review: 0,
        failed: 0,
      },
      complianceDistribution: payload.complianceDistribution || {
        compliant: 0,
        non_compliant: 0,
        requires_review: 0,
        pending: 0,
      },
      actionableItems: payload.actionableItems || {
        extractionReview: 0,
        readyForValidation: 0,
        manualReview: 0,
        failedProcessing: 0,
      },
      recentAssessments: payload.recentAssessments || [],
      recentActivity: payload.recentActivity || [],
    };
  },
};

export default dashboardService;
