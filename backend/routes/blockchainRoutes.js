import express from "express";
import { authorize, protect } from "../middleware/authMiddleware.js";
import { createRateLimiter } from "../middleware/rateLimit.js";
import {
  anchorAuditAdmin,
  backfillEmbeddedWalletsAdmin,
  burnTokensAdmin,
  deployTokenSeriesOnChain,
  exportEmbeddedKey,
  forcedTransferAdmin,
  freezeWalletAdmin,
  getMyWallet,
  getStatus,
  getTokenOnChainSnapshot,
  linkWallet,
  listIdentities,
  mintTokensAdmin,
  pauseSeriesOnChain,
  provisionEmbeddedWallet,
  registerIdentityAdmin,
  removeIdentityAdmin,
  requestWalletNonce,
  unlinkWallet,
  unpauseSeriesOnChain,
  verifyAnchor,
} from "../controllers/blockchainController.js";

const router = express.Router();

const exportKeyRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: "Too many key export attempts. Please try again later.",
  keyPrefix: "wallet-export",
});

// Public safe status & hash verification
router.get("/blockchain/status", getStatus);
router.get("/blockchain/verify-anchor/:hash", verifyAnchor);
router.get("/blockchain/tokens/:seriesId", getTokenOnChainSnapshot);

// Authenticated embedded & MetaMask wallet linking
router.get("/blockchain/wallet/me", protect, getMyWallet);
router.post("/blockchain/wallet/embedded/provision", protect, provisionEmbeddedWallet);
router.post("/blockchain/wallet/embedded/export", protect, exportKeyRateLimiter, exportEmbeddedKey);
router.post("/blockchain/wallet/nonce", protect, requestWalletNonce);
router.post("/blockchain/wallet/link", protect, linkWallet);
router.delete("/blockchain/wallet/unlink", protect, unlinkWallet);

// Admin on-chain identity / KYC registry
router.get("/admin/blockchain/identities", protect, authorize("admin"), listIdentities);
router.post("/admin/blockchain/identities/backfill-embedded", protect, authorize("admin"), backfillEmbeddedWalletsAdmin);
router.post("/admin/blockchain/identity/register", protect, authorize("admin"), registerIdentityAdmin);
router.post("/admin/blockchain/identity/remove", protect, authorize("admin"), removeIdentityAdmin);
router.post("/admin/blockchain/identity/freeze", protect, authorize("admin"), freezeWalletAdmin);

// Admin on-chain token lifecycle
router.post("/admin/blockchain/token-series/:seriesId/deploy", protect, authorize("admin"), deployTokenSeriesOnChain);
router.post("/admin/blockchain/token-series/:seriesId/mint", protect, authorize("admin"), mintTokensAdmin);
router.post("/admin/blockchain/token-series/:seriesId/burn", protect, authorize("admin"), burnTokensAdmin);
router.post("/admin/blockchain/token-series/:seriesId/forced-transfer", protect, authorize("admin"), forcedTransferAdmin);
router.post("/admin/blockchain/token-series/:seriesId/pause", protect, authorize("admin"), pauseSeriesOnChain);
router.post("/admin/blockchain/token-series/:seriesId/unpause", protect, authorize("admin"), unpauseSeriesOnChain);

// Admin on-chain audit anchoring
router.post("/admin/blockchain/anchor", protect, authorize("admin"), anchorAuditAdmin);

export default router;
