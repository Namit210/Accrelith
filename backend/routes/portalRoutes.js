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

export default router;
