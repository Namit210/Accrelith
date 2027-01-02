import express from "express";

import {
  checkEmailAvailability,
  register,
  login,
  logout,
} from "../controllers/authController.js";
import { protect, resolveUserPermissions } from "../middleware/authMiddleware.js";
import { createRateLimiter } from "../middleware/rateLimit.js";
import { provisionEmbeddedWalletForUser } from "../services/embeddedWalletService.js";

const router = express.Router();

const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.AUTH_RATE_LIMIT_MAX || 30),
  message: "Too many authentication attempts. Please try again later.",
  keyPrefix: "auth",
});

router.post("/check-email", authRateLimiter, checkEmailAvailability);
router.post("/register", authRateLimiter, register);
router.post("/login", authRateLimiter, login);
router.post("/logout", logout);

router.get("/me", protect, async (req, res) => {
  let activeWallet = req.user.walletAddress || null;
  let activeWalletType = req.user.walletType || "none";
  let activeWalletVerified = Boolean(req.user.walletVerified);
  let activeKycStatus = req.user.kycOnChainStatus || "not_registered";

  if (req.user.role === "investor" && !activeWallet) {
    try {
      const provisioned = await provisionEmbeddedWalletForUser(req.user._id);
      if (provisioned) {
        activeWallet = provisioned.walletAddress;
        activeWalletType = provisioned.walletType;
        activeWalletVerified = provisioned.walletVerified;
        activeKycStatus = provisioned.kycOnChainStatus;
      }
    } catch {
      // keep session restoration non-blocking
    }
  }

  res.status(200).json({
    success: true,
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role,
      isEmailVerified: Boolean(req.user.isEmailVerified),
      customerType: req.user.customerType || "individual",
      onboardingCompleted: Boolean(req.user.onboardingCompleted),
      walletAddress: activeWallet,
      walletType: activeWalletType,
      walletVerified: activeWalletVerified,
      kycOnChainStatus: activeKycStatus,
      ...(req.user.role === "admin"
        ? {
            adminAccessLevel: req.user.adminAccessLevel || "super_admin",
            adminPermissions: resolveUserPermissions(req.user),
            adminDepartment: req.user.adminDepartment || "",
            adminTitle: req.user.adminTitle || "",
          }
        : {}),
    },
  });
});

export default router;
