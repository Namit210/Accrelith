import express from "express";
import { protect, authorize } from "../middleware/authMiddleware.js";
import {
  createAdminDeal,
  createAdminDealDocument,
  createBorrowerDeal,
  createBorrowerDealDocument,
  createSimulatedInvestment,
  deleteAdminDeal,
  getAdminDealDocuments,
  getAdminOverview,
  getBorrowerOverview,
  getInvestorOverview,
  updateAdminDealStatus,
  updateAdminDocument,
} from "../controllers/portalController.js";
import {
  cancelAdminTokenSeries,
  confirmAdminTokenSeries,
  createAdminTokenSeries,
  getAdminDealTokenSeries,
  getAdminTokenSeriesEvents,
  pauseAdminTokenSeries,
  resumeAdminTokenSeries,
} from "../controllers/tokenSeriesController.js";
import {
  addDocumentVersion,
  downloadAdminDocumentSummary,
  getAdminVerificationDeals,
  getAdminVerificationDetail,
  updateDocumentVerification,
  updateVerificationDecision,
  updateVerificationSection,
} from "../controllers/verificationController.js";
import {
  addAdminCollateral,
  addAdminCommunication,
  addAdminCovenant,
  addAdminPerformanceReport,
  addAdminServicingDocument,
  addOnChainAuditRef,
  createAdminServicingAlert,
  getAdminServicingLoanDetail,
  getAdminServicingLoans,
  initializeAdminServicingProfile,
  publishInvestorServicingUpdate,
  reviewAdminServicingDocument,
  updateAdminCollateral,
  updateAdminCovenant,
  updateAdminRepaymentItem,
  updateAdminServicingAlert,
  updateAdminServicingStatus,
} from "../controllers/servicingController.js";

const router = express.Router();

// Investor routes
router.get("/investor/overview", protect, authorize("investor"), getInvestorOverview);
router.post("/investor/investments", protect, authorize("investor"), createSimulatedInvestment);

// Borrower routes
router.get("/borrower/overview", protect, authorize("borrower"), getBorrowerOverview);
router.post("/borrower/deals", protect, authorize("borrower"), createBorrowerDeal);
router.post(
  "/borrower/deals/:dealId/documents",
  protect,
  authorize("borrower"),
  createBorrowerDealDocument
);

// Admin routes
router.get("/admin/overview", protect, authorize("admin"), getAdminOverview);
router.post("/admin/deals", protect, authorize("admin"), createAdminDeal);
router.patch("/admin/deals/:id/status", protect, authorize("admin"), updateAdminDealStatus);
router.delete("/admin/deals/:id", protect, authorize("admin"), deleteAdminDeal);
router.get(
  "/admin/deals/:dealId/documents",
  protect,
  authorize("admin"),
  getAdminDealDocuments
);
router.post(
  "/admin/deals/:dealId/documents",
  protect,
  authorize("admin"),
  createAdminDealDocument
);
router.patch("/admin/documents/:docId", protect, authorize("admin"), updateAdminDocument);

// Admin demo token series routes
router.get(
  "/admin/deals/:dealId/token-series",
  protect,
  authorize("admin"),
  getAdminDealTokenSeries
);
router.post(
  "/admin/deals/:dealId/token-series",
  protect,
  authorize("admin"),
  createAdminTokenSeries
);
router.post(
  "/admin/token-series/:seriesId/confirm",
  protect,
  authorize("admin"),
  confirmAdminTokenSeries
);
router.post(
  "/admin/token-series/:seriesId/pause",
  protect,
  authorize("admin"),
  pauseAdminTokenSeries
);
router.post(
  "/admin/token-series/:seriesId/resume",
  protect,
  authorize("admin"),
  resumeAdminTokenSeries
);
router.post(
  "/admin/token-series/:seriesId/cancel",
  protect,
  authorize("admin"),
  cancelAdminTokenSeries
);
router.get(
  "/admin/token-series/:seriesId/events",
  protect,
  authorize("admin"),
  getAdminTokenSeriesEvents
);

// Admin deal verification routes
router.get(
  "/admin/verification/deals",
  protect,
  authorize("admin"),
  getAdminVerificationDeals
);
router.get(
  "/admin/verification/deals/:dealId",
  protect,
  authorize("admin"),
  getAdminVerificationDetail
);
router.patch(
  "/admin/verification/deals/:dealId/sections/:section",
  protect,
  authorize("admin"),
  updateVerificationSection
);
router.post(
  "/admin/verification/deals/:dealId/decision",
  protect,
  authorize("admin"),
  updateVerificationDecision
);
router.patch(
  "/admin/verification/documents/:docId",
  protect,
  authorize("admin"),
  updateDocumentVerification
);
router.post(
  "/admin/verification/documents/:docId/versions",
  protect,
  authorize("admin"),
  addDocumentVersion
);
router.get(
  "/admin/verification/documents/:docId/download",
  protect,
  authorize("admin"),
  downloadAdminDocumentSummary
);

// Admin loan servicing routes (post-funding monitoring A-H)
router.get(
  "/admin/servicing/loans",
  protect,
  authorize("admin"),
  getAdminServicingLoans
);
router.get(
  "/admin/servicing/loans/:dealId",
  protect,
  authorize("admin"),
  getAdminServicingLoanDetail
);
router.post(
  "/admin/servicing/loans/:dealId/initialize",
  protect,
  authorize("admin"),
  initializeAdminServicingProfile
);
router.patch(
  "/admin/servicing/loans/:dealId/status",
  protect,
  authorize("admin"),
  updateAdminServicingStatus
);
router.patch(
  "/admin/servicing/loans/:dealId/schedule/:itemId",
  protect,
  authorize("admin"),
  updateAdminRepaymentItem
);
router.post(
  "/admin/servicing/loans/:dealId/performance",
  protect,
  authorize("admin"),
  addAdminPerformanceReport
);
router.post(
  "/admin/servicing/loans/:dealId/collateral",
  protect,
  authorize("admin"),
  addAdminCollateral
);
router.patch(
  "/admin/servicing/loans/:dealId/collateral/:itemId",
  protect,
  authorize("admin"),
  updateAdminCollateral
);
router.post(
  "/admin/servicing/loans/:dealId/covenants",
  protect,
  authorize("admin"),
  addAdminCovenant
);
router.patch(
  "/admin/servicing/loans/:dealId/covenants/:itemId",
  protect,
  authorize("admin"),
  updateAdminCovenant
);
router.post(
  "/admin/servicing/loans/:dealId/documents",
  protect,
  authorize("admin"),
  addAdminServicingDocument
);
router.patch(
  "/admin/servicing/documents/:docId",
  protect,
  authorize("admin"),
  reviewAdminServicingDocument
);
router.post(
  "/admin/servicing/loans/:dealId/alerts",
  protect,
  authorize("admin"),
  createAdminServicingAlert
);
router.patch(
  "/admin/servicing/loans/:dealId/alerts/:alertId",
  protect,
  authorize("admin"),
  updateAdminServicingAlert
);
router.post(
  "/admin/servicing/loans/:dealId/communications",
  protect,
  authorize("admin"),
  addAdminCommunication
);
router.post(
  "/admin/servicing/loans/:dealId/investor-updates",
  protect,
  authorize("admin"),
  publishInvestorServicingUpdate
);
router.post(
  "/admin/servicing/loans/:dealId/blockchain-refs",
  protect,
  authorize("admin"),
  addOnChainAuditRef
);

export default router;
