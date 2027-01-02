import express from "express";
import { authorize, protect } from "../middleware/authMiddleware.js";
import {
  createAdminPayout,
  createRazorpayOrder,
  getAdminTransactions,
  getMyTransactions,
  getPaymentConfig,
  handleRazorpayWebhook,
  recordPaymentFailure,
  refundAdminTransaction,
  verifyRazorpayPayment,
} from "../controllers/paymentController.js";

import {
  executeDistribution,
  getDistributionLoans,
  previewDistribution,
  updateDistributionSettings,
} from "../controllers/distributionController.js";
import {
  disburseBorrowerFunds,
  getAdminDisbursements,
  getBorrowerPayoutDetails,
  updateBorrowerPayoutDetails,
} from "../controllers/disbursementController.js";

const router = express.Router();

// Public config (safe, never leaks secrets)
router.get("/payments/config", getPaymentConfig);

// Razorpay server-to-server webhook (raw body signature verified)
router.post("/payments/razorpay/webhook", handleRazorpayWebhook);

// Authenticated user checkout endpoints
router.post("/payments/razorpay/order", protect, createRazorpayOrder);
router.post("/payments/razorpay/verify", protect, verifyRazorpayPayment);
router.post("/payments/razorpay/failure", protect, recordPaymentFailure);
router.get("/payments/my", protect, getMyTransactions);

// Admin transaction ledger, refunds & investor payouts
router.get("/admin/transactions", protect, authorize("admin"), getAdminTransactions);
router.post(
  "/admin/transactions/:id/refund",
  protect,
  authorize("admin"),
  refundAdminTransaction
);
router.post("/admin/payouts", protect, authorize("admin"), createAdminPayout);

// Admin pro-rata repayment distribution (manual approval + auto-distribute settings)
router.get(
  "/admin/distributions/loans",
  protect,
  authorize("admin"),
  getDistributionLoans
);
router.post(
  "/admin/distributions/preview",
  protect,
  authorize("admin"),
  previewDistribution
);
router.post(
  "/admin/distributions/execute",
  protect,
  authorize("admin"),
  executeDistribution
);
router.patch(
  "/admin/distributions/loans/:dealId/settings",
  protect,
  authorize("admin"),
  updateDistributionSettings
);

// Borrower payout bank / UPI details
router.get(
  "/borrower/payout-details",
  protect,
  authorize("borrower"),
  getBorrowerPayoutDetails
);
router.put(
  "/borrower/payout-details",
  protect,
  authorize("borrower"),
  updateBorrowerPayoutDetails
);

// Admin borrower loan disbursements (RazorpayX Live or Sandbox)
router.get(
  "/admin/disbursements",
  protect,
  authorize("admin"),
  getAdminDisbursements
);
router.post(
  "/admin/disbursements/:dealId",
  protect,
  authorize("admin"),
  disburseBorrowerFunds
);

export default router;
