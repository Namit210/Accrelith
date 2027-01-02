import { ethers } from "ethers";
import AuditEvent from "../models/AuditEvent.js";
import Deal from "../models/Deal.js";
import Investment from "../models/Investment.js";
import LoanServicing from "../models/LoanServicing.js";
import TokenSeries from "../models/TokenSeries.js";
import User from "../models/User.js";
import {
  anchorAuditRecord,
  burnSeriesTokens,
  computeIdentityHash,
  createWalletNonceMessage,
  deploySeriesContract,
  forcedTransferTokens,
  generateWalletNonce,
  getBlockchainStatus,
  getOnChainTokenSnapshot,
  hashPayload,
  isWalletVerified,
  mintSeriesTokens,
  pauseSeriesContract,
  registerInvestorIdentity,
  removeInvestorIdentity,
  setWalletFrozen,
  unpauseSeriesContract,
  verifyAnchoredHash,
  verifyWalletSignature,
} from "../services/blockchainService.js";
import {
  backfillInvestorEmbeddedWallets,
  exportEmbeddedPrivateKeyForUser,
  provisionEmbeddedWalletForUser,
} from "../services/embeddedWalletService.js";
import { isValidObjectId } from "../utils/validation.js";

function mapChainError(res, next, error) {
  if (error?.statusCode) {
    return res.status(error.statusCode).json({
      success: false,
      code: error.code || "BLOCKCHAIN_ERROR",
      message: error.message,
    });
  }
  const msg = error?.shortMessage || error?.reason || error?.message || "Blockchain error";
  if (
    msg.includes("RecipientNotVerified") ||
    msg.includes("CapExceeded") ||
    msg.includes("SenderFrozen") ||
    msg.includes("RecipientFrozen") ||
    msg.includes("InsufficientUnfrozenBalance") ||
    msg.includes("EnforcedPause") ||
    msg.includes("HashAlreadyAnchored") ||
    msg.includes("SeriesAlreadyDeployed") ||
    msg.includes("Invalid")
  ) {
    return res.status(409).json({
      success: false,
      code: "CONTRACT_REVERT",
      message: msg,
    });
  }
  return next(error);
}

async function logChainAudit({ eventType, entityType, entityId, dealId, tokenSeriesId = null, user, summary, metadata = {} }) {
  if (!dealId) return null;
  try {
    return await AuditEvent.create({
      eventType,
      entityType,
      entityId,
      deal: dealId,
      tokenSeries: tokenSeriesId,
      actor: user._id,
      actorRole: user.role || "admin",
      actorEmail: user.email || "",
      actorName: user.name || "",
      summary: String(summary).slice(0, 300),
      metadata,
    });
  } catch {
    return null;
  }
}

// ---------- PUBLIC & AUTHENTICATED ENDPOINTS ----------

export const getStatus = async (_req, res) => {
  const status = await getBlockchainStatus();
  return res.status(200).json({ success: true, blockchain: status });
};

export const requestWalletNonce = async (req, res, next) => {
  try {
    const nonce = generateWalletNonce();
    await User.findByIdAndUpdate(req.user._id, {
      $set: { walletVerificationNonce: nonce },
    });
    const message = createWalletNonceMessage(nonce, req.user.email);
    return res.status(200).json({ success: true, nonce, message });
  } catch (error) {
    return next(error);
  }
};

export const linkWallet = async (req, res, next) => {
  try {
    const { walletAddress, signature } = req.body || {};
    if (!walletAddress || !ethers.isAddress(walletAddress)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_WALLET",
        message: "Please provide a valid Ethereum/Polygon wallet address (0x...).",
      });
    }
    if (!signature || typeof signature !== "string") {
      return res.status(400).json({
        success: false,
        code: "SIGNATURE_REQUIRED",
        message: "Wallet signature is required to verify ownership.",
      });
    }

    const user = await User.findById(req.user._id).select("+walletVerificationNonce");
    if (!user || !user.walletVerificationNonce) {
      return res.status(400).json({
        success: false,
        code: "NONCE_MISSING",
        message: "Request a verification nonce before linking your wallet.",
      });
    }

    const expectedMsg = createWalletNonceMessage(user.walletVerificationNonce, user.email);
    const ok = verifyWalletSignature(expectedMsg, signature, walletAddress);
    if (!ok) {
      return res.status(401).json({
        success: false,
        code: "SIGNATURE_INVALID",
        message: "Signature does not match the provided wallet address.",
      });
    }

    const normalized = walletAddress.toLowerCase();
    const conflict = await User.findOne({
      walletAddress: normalized,
      _id: { $ne: user._id },
    }).lean();
    if (conflict) {
      return res.status(409).json({
        success: false,
        code: "WALLET_ALREADY_LINKED",
        message: "This wallet address is already linked to another Accrelith account.",
      });
    }

    user.walletAddress = normalized;
    user.walletType = "metamask";
    user.walletVerified = true;
    user.walletLinkedAt = new Date();
    user.walletVerificationNonce = null;

    // Best-effort check if already registered on-chain
    try {
      const verifiedOnChain = await isWalletVerified(normalized);
      user.kycOnChainStatus = verifiedOnChain ? "verified" : "not_registered";
    } catch {
      user.kycOnChainStatus = user.kycOnChainStatus || "not_registered";
    }

    await user.save();

    return res.status(200).json({
      success: true,
      message: "MetaMask wallet verified and linked successfully.",
      wallet: {
        walletAddress: user.walletAddress,
        walletType: user.walletType,
        embeddedWalletAddress: user.embeddedWalletAddress || null,
        hasEmbeddedWallet: Boolean(user.embeddedWalletAddress),
        walletVerified: user.walletVerified,
        walletLinkedAt: user.walletLinkedAt,
        kycOnChainStatus: user.kycOnChainStatus,
      },
    });
  } catch (error) {
    return mapChainError(res, next, error);
  }
};

export const unlinkWallet = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    // If user has an embedded wallet, revert to it so they always keep an on-chain wallet
    if (user.embeddedWalletAddress) {
      user.walletAddress = user.embeddedWalletAddress;
      user.walletType = "embedded";
      user.walletVerified = true;
      user.walletVerificationNonce = null;
      await user.save();
      return res.status(200).json({
        success: true,
        message: "External MetaMask unlinked. Switched back to your embedded Accrelith wallet.",
        wallet: {
          walletAddress: user.walletAddress,
          walletType: user.walletType,
          embeddedWalletAddress: user.embeddedWalletAddress,
          hasEmbeddedWallet: true,
          walletVerified: true,
          kycOnChainStatus: user.kycOnChainStatus || "not_registered",
        },
      });
    }

    user.walletAddress = null;
    user.walletType = "none";
    user.walletVerified = false;
    user.walletLinkedAt = null;
    user.walletVerificationNonce = null;
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Wallet unlinked from your account.",
      wallet: {
        walletAddress: null,
        walletType: "none",
        embeddedWalletAddress: null,
        hasEmbeddedWallet: false,
        walletVerified: false,
        kycOnChainStatus: "not_registered",
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const provisionEmbeddedWallet = async (req, res, next) => {
  try {
    const result = await provisionEmbeddedWalletForUser(req.user._id);
    return res.status(result?.created ? 201 : 200).json({
      success: true,
      message: result?.created
        ? "Embedded wallet created and secured for your account."
        : "Your account already has an active wallet.",
      wallet: {
        ...result,
        hasEmbeddedWallet: Boolean(result?.embeddedWalletAddress),
      },
    });
  } catch (error) {
    return mapChainError(res, next, error);
  }
};

export const exportEmbeddedKey = async (req, res, next) => {
  try {
    const { password } = req.body || {};
    const exported = await exportEmbeddedPrivateKeyForUser(req.user._id, password);
    return res.status(200).json({
      success: true,
      warning: "Keep this private key strictly secret. Anyone with it controls your wallet.",
      ...exported,
    });
  } catch (error) {
    return mapChainError(res, next, error);
  }
};

export const getMyWallet = async (req, res, next) => {
  try {
    let user = await User.findById(req.user._id)
      .select(
        "role walletAddress walletType embeddedWalletAddress walletVerified walletLinkedAt kycOnChainStatus kycCountryCode kycRegisteredTxHash"
      )
      .lean();

    if (user?.role === "investor" && !user.walletAddress) {
      try {
        await provisionEmbeddedWalletForUser(user._id);
        user = await User.findById(req.user._id)
          .select(
            "role walletAddress walletType embeddedWalletAddress walletVerified walletLinkedAt kycOnChainStatus kycCountryCode kycRegisteredTxHash"
          )
          .lean();
      } catch {
        // non-blocking
      }
    }

    let onChainVerified = null;
    if (user?.walletAddress) {
      try {
        onChainVerified = await isWalletVerified(user.walletAddress);
      } catch {
        onChainVerified = null;
      }
    }
    return res.status(200).json({
      success: true,
      wallet: {
        walletAddress: user?.walletAddress || null,
        walletType: user?.walletType || (user?.walletAddress ? "metamask" : "none"),
        embeddedWalletAddress: user?.embeddedWalletAddress || null,
        hasEmbeddedWallet: Boolean(user?.embeddedWalletAddress),
        walletVerified: Boolean(user?.walletVerified),
        walletLinkedAt: user?.walletLinkedAt || null,
        kycOnChainStatus: user?.kycOnChainStatus || "not_registered",
        kycCountryCode: user?.kycCountryCode || 840,
        kycRegisteredTxHash: user?.kycRegisteredTxHash || "",
        onChainVerified,
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const getTokenOnChainSnapshot = async (req, res, next) => {
  try {
    const { seriesId } = req.params;
    if (!isValidObjectId(seriesId)) {
      return res.status(400).json({ success: false, message: "Invalid series ID" });
    }
    const series = await TokenSeries.findById(seriesId).lean();
    if (!series) {
      return res.status(404).json({ success: false, message: "Token series not found" });
    }
    if (!series.contractAddress) {
      return res.status(200).json({
        success: true,
        deployed: false,
        snapshot: null,
      });
    }
    const wallet =
      (req.query.wallet && ethers.isAddress(req.query.wallet)
        ? req.query.wallet
        : req.user?.walletAddress) || null;
    const snapshot = await getOnChainTokenSnapshot(series.contractAddress, wallet);
    return res.status(200).json({
      success: true,
      deployed: true,
      snapshot,
    });
  } catch (error) {
    return mapChainError(res, next, error);
  }
};

export const verifyAnchor = async (req, res, next) => {
  try {
    const { hash } = req.params;
    if (!hash || hash.length < 4) {
      return res.status(400).json({ success: false, message: "Provide a valid hash or payload" });
    }
    const result = await verifyAnchoredHash(hash);
    return res.status(200).json({ success: true, verification: result });
  } catch (error) {
    return mapChainError(res, next, error);
  }
};

// ---------- ADMIN ON-CHAIN OPERATIONS ----------

export const listIdentities = async (_req, res, next) => {
  try {
    const users = await User.find({
      $or: [
        { walletAddress: { $type: "string" } },
        { role: "investor" },
      ],
    })
      .select(
        "name email role walletAddress walletType embeddedWalletAddress walletVerified walletLinkedAt kycOnChainStatus kycCountryCode kycRegisteredTxHash createdAt"
      )
      .sort({ walletVerified: -1, createdAt: -1 })
      .lean();

    return res.status(200).json({ success: true, identities: users });
  } catch (error) {
    return next(error);
  }
};

export const backfillEmbeddedWalletsAdmin = async (_req, res, next) => {
  try {
    const provisioned = await backfillInvestorEmbeddedWallets();
    return res.status(200).json({
      success: true,
      count: provisioned.length,
      message:
        provisioned.length > 0
          ? `Provisioned embedded wallets for ${provisioned.length} investor(s).`
          : "All investors already have an active wallet.",
      provisioned,
    });
  } catch (error) {
    return mapChainError(res, next, error);
  }
};

export const registerIdentityAdmin = async (req, res, next) => {
  try {
    const { userId, walletAddress, countryCode = 840 } = req.body || {};
    let user = null;
    if (userId && isValidObjectId(userId)) {
      user = await User.findById(userId);
    }
    const targetWallet = (walletAddress || user?.walletAddress || "").trim();
    if (!ethers.isAddress(targetWallet)) {
      return res.status(400).json({
        success: false,
        message: "Provide a valid wallet address (0x...) or a user with a linked wallet.",
      });
    }

    const identityHash = user
      ? computeIdentityHash(user)
      : hashPayload(`manual:${targetWallet.toLowerCase()}:${countryCode}`);

    const receipt = await registerInvestorIdentity({
      walletAddress: targetWallet,
      countryCode: Number(countryCode || 840),
      identityHash,
    });

    if (user) {
      user.walletAddress = targetWallet.toLowerCase();
      user.kycOnChainStatus = "verified";
      user.kycCountryCode = Number(countryCode || 840);
      user.kycRegisteredTxHash = receipt.txHash;
      await user.save();
    }

    return res.status(200).json({
      success: true,
      message: `Wallet ${targetWallet.slice(0, 6)}...${targetWallet.slice(-4)} verified in on-chain Identity Registry.`,
      receipt,
      user: user
        ? {
            _id: user._id,
            name: user.name,
            email: user.email,
            walletAddress: user.walletAddress,
            kycOnChainStatus: user.kycOnChainStatus,
            kycRegisteredTxHash: user.kycRegisteredTxHash,
          }
        : null,
    });
  } catch (error) {
    return mapChainError(res, next, error);
  }
};

export const removeIdentityAdmin = async (req, res, next) => {
  try {
    const { userId, walletAddress } = req.body || {};
    let user = null;
    if (userId && isValidObjectId(userId)) {
      user = await User.findById(userId);
    }
    const targetWallet = (walletAddress || user?.walletAddress || "").trim();
    if (!ethers.isAddress(targetWallet)) {
      return res.status(400).json({ success: false, message: "Valid wallet address required" });
    }
    const receipt = await removeInvestorIdentity(targetWallet);
    if (user) {
      user.kycOnChainStatus = "not_registered";
      await user.save();
    }
    return res.status(200).json({
      success: true,
      message: "Wallet removed from on-chain Identity Registry.",
      receipt,
    });
  } catch (error) {
    return mapChainError(res, next, error);
  }
};

export const freezeWalletAdmin = async (req, res, next) => {
  try {
    const { userId, walletAddress, frozen } = req.body || {};
    let user = null;
    if (userId && isValidObjectId(userId)) {
      user = await User.findById(userId);
    }
    const targetWallet = (walletAddress || user?.walletAddress || "").trim();
    if (!ethers.isAddress(targetWallet)) {
      return res.status(400).json({ success: false, message: "Valid wallet address required" });
    }
    const receipt = await setWalletFrozen(targetWallet, Boolean(frozen));
    if (user) {
      user.kycOnChainStatus = frozen ? "frozen" : "verified";
      await user.save();
    }
    return res.status(200).json({
      success: true,
      message: frozen ? "Wallet frozen on-chain." : "Wallet unfrozen on-chain.",
      receipt,
    });
  } catch (error) {
    return mapChainError(res, next, error);
  }
};

export const deployTokenSeriesOnChain = async (req, res, next) => {
  try {
    const { seriesId } = req.params;
    if (!isValidObjectId(seriesId)) {
      return res.status(400).json({ success: false, message: "Invalid token series ID" });
    }

    const series = await TokenSeries.findById(seriesId);
    if (!series) {
      return res.status(404).json({ success: false, message: "Token series not found" });
    }
    if (series.status === "cancelled") {
      return res.status(409).json({
        success: false,
        message: "Cannot deploy a cancelled token series.",
      });
    }

    const deal = await Deal.findById(series.deal).lean();
    const result = await deploySeriesContract(series, deal);

    series.chainEnabled = true;
    series.chainNetwork = result.network;
    series.chainId = result.chainId;
    series.contractAddress = result.contractAddress;
    if (result.txHash) series.deployTxHash = result.txHash;
    series.deployedAt = series.deployedAt || new Date();
    series.explorerBaseUrl = result.explorerUrl || "";
    await series.save();

    await logChainAudit({
      eventType: "BLOCKCHAIN_SERIES_DEPLOYED",
      entityType: "TokenSeries",
      entityId: series._id,
      dealId: series.deal,
      tokenSeriesId: series._id,
      user: req.user,
      summary: `Deployed ERC-3643 contract ${result.contractAddress.slice(0, 8)}... for ${series.seriesCode} on ${result.network}`,
      metadata: {
        seriesCode: series.seriesCode,
        contractAddress: result.contractAddress,
        txHash: result.txHash,
        network: result.network,
        chainId: result.chainId,
        alreadyDeployed: result.alreadyDeployed,
      },
    });

    return res.status(200).json({
      success: true,
      message: result.alreadyDeployed
        ? `Series already deployed at ${result.contractAddress}`
        : `Deployed ERC-3643 token contract at ${result.contractAddress}`,
      tokenSeries: series,
      deployment: result,
    });
  } catch (error) {
    return mapChainError(res, next, error);
  }
};

export const mintTokensAdmin = async (req, res, next) => {
  try {
    const { seriesId } = req.params;
    const { walletAddress, units, investmentId } = req.body || {};
    if (!isValidObjectId(seriesId)) {
      return res.status(400).json({ success: false, message: "Invalid token series ID" });
    }
    const numUnits = Number(units);
    if (!Number.isFinite(numUnits) || numUnits <= 0 || !Number.isInteger(numUnits)) {
      return res.status(400).json({
        success: false,
        code: "WHOLE_TOKENS_REQUIRED",
        message: "Units must be a positive whole number (fractional tokens are not allowed).",
      });
    }
    if (!walletAddress || !ethers.isAddress(walletAddress)) {
      return res.status(400).json({ success: false, message: "Valid recipient wallet address required." });
    }

    const series = await TokenSeries.findById(seriesId);
    if (!series || !series.contractAddress) {
      return res.status(409).json({
        success: false,
        message: "Deploy the token series smart contract on-chain before minting.",
      });
    }

    const result = await mintSeriesTokens(series.contractAddress, walletAddress, numUnits);

    series.totalMintedUnits = Number(
      (Number(series.totalMintedUnits || 0) + result.unitsMinted).toFixed(6)
    );
    await series.save();

    if (investmentId && isValidObjectId(investmentId)) {
      await Investment.findByIdAndUpdate(investmentId, {
        $set: {
          mintStatus: "minted",
          mintTxHash: result.txHash,
          mintedTokenUnits: result.unitsMinted,
          recipientWallet: result.recipientWallet,
          chainNetwork: result.network,
          chainId: result.chainId,
        },
      });
    }

    await logChainAudit({
      eventType: "BLOCKCHAIN_TOKENS_MINTED",
      entityType: "TokenSeries",
      entityId: series._id,
      dealId: series.deal,
      tokenSeriesId: series._id,
      user: req.user,
      summary: `Minted ${result.unitsMinted} ${series.symbol} to ${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`,
      metadata: {
        txHash: result.txHash,
        recipientWallet: result.recipientWallet,
        unitsMinted: result.unitsMinted,
        contractAddress: series.contractAddress,
        network: result.network,
      },
    });

    return res.status(200).json({
      success: true,
      message: `Minted ${result.unitsMinted} ${series.symbol} on-chain.`,
      mint: result,
      tokenSeries: series,
    });
  } catch (error) {
    return mapChainError(res, next, error);
  }
};

export const burnTokensAdmin = async (req, res, next) => {
  try {
    const { seriesId } = req.params;
    const { walletAddress, units } = req.body || {};
    const series = await TokenSeries.findById(seriesId);
    if (!series || !series.contractAddress) {
      return res.status(409).json({ success: false, message: "Token series is not deployed on-chain." });
    }
    const result = await burnSeriesTokens(series.contractAddress, walletAddress, Number(units));
    series.totalBurnedUnits = Number(
      (Number(series.totalBurnedUnits || 0) + result.unitsBurned).toFixed(6)
    );
    await series.save();

    await logChainAudit({
      eventType: "BLOCKCHAIN_TOKENS_BURNED",
      entityType: "TokenSeries",
      entityId: series._id,
      dealId: series.deal,
      tokenSeriesId: series._id,
      user: req.user,
      summary: `Burned ${result.unitsBurned} ${series.symbol} from ${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`,
      metadata: result,
    });

    return res.status(200).json({
      success: true,
      message: `Burned ${result.unitsBurned} ${series.symbol} on-chain.`,
      burn: result,
      tokenSeries: series,
    });
  } catch (error) {
    return mapChainError(res, next, error);
  }
};

export const forcedTransferAdmin = async (req, res, next) => {
  try {
    const { seriesId } = req.params;
    const { fromWallet, toWallet, units, reason } = req.body || {};
    const series = await TokenSeries.findById(seriesId);
    if (!series || !series.contractAddress) {
      return res.status(409).json({ success: false, message: "Token series is not deployed on-chain." });
    }
    const result = await forcedTransferTokens(
      series.contractAddress,
      fromWallet,
      toWallet,
      Number(units),
      reason
    );

    await logChainAudit({
      eventType: "BLOCKCHAIN_FORCED_TRANSFER",
      entityType: "TokenSeries",
      entityId: series._id,
      dealId: series.deal,
      tokenSeriesId: series._id,
      user: req.user,
      summary: `Compliance forced transfer of ${result.unitsTransferred} ${series.symbol}`,
      metadata: { ...result, fromWallet, toWallet, reason },
    });

    return res.status(200).json({
      success: true,
      message: `Forced transfer of ${result.unitsTransferred} ${series.symbol} completed.`,
      transfer: result,
    });
  } catch (error) {
    return mapChainError(res, next, error);
  }
};

export const pauseSeriesOnChain = async (req, res, next) => {
  try {
    const { seriesId } = req.params;
    const series = await TokenSeries.findById(seriesId);
    if (!series || !series.contractAddress) {
      return res.status(409).json({ success: false, message: "Series is not deployed on-chain." });
    }
    const result = await pauseSeriesContract(series.contractAddress);
    if (series.status === "active") {
      series.status = "paused";
      series.pausedBy = req.user._id;
      series.pausedAt = new Date();
      await series.save();
    }
    return res.status(200).json({ success: true, message: "Contract paused on-chain.", result, tokenSeries: series });
  } catch (error) {
    return mapChainError(res, next, error);
  }
};

export const unpauseSeriesOnChain = async (req, res, next) => {
  try {
    const { seriesId } = req.params;
    const series = await TokenSeries.findById(seriesId);
    if (!series || !series.contractAddress) {
      return res.status(409).json({ success: false, message: "Series is not deployed on-chain." });
    }
    const result = await unpauseSeriesContract(series.contractAddress);
    if (series.status === "paused") {
      series.status = "active";
      await series.save();
    }
    return res.status(200).json({ success: true, message: "Contract unpaused on-chain.", result, tokenSeries: series });
  } catch (error) {
    return mapChainError(res, next, error);
  }
};

export const anchorAuditAdmin = async (req, res, next) => {
  try {
    const { dealId, dealCode, label, eventType = "AUDIT_RECORD", contentHash, payload, note = "" } = req.body || {};

    let resolvedDeal = null;
    if (dealId && isValidObjectId(dealId)) {
      resolvedDeal = await Deal.findById(dealId).lean();
    } else if (dealCode) {
      resolvedDeal = await Deal.findOne({ dealCode: String(dealCode).trim() }).lean();
    }

    const finalDealCode = resolvedDeal?.dealCode || String(dealCode || "GLOBAL").trim();
    const finalHash = contentHash?.trim() || hashPayload(payload || `${finalDealCode}:${label}:${Date.now()}`);

    const result = await anchorAuditRecord({
      dealCode: finalDealCode,
      eventType,
      contentHash: finalHash,
      metadataRef: String(label || note || "").slice(0, 240),
    });

    // Record on LoanServicing if profile exists
    if (resolvedDeal) {
      await LoanServicing.updateOne(
        { deal: resolvedDeal._id },
        {
          $push: {
            onChainAuditRefs: {
              $each: [
                {
                  label: label || eventType,
                  eventType,
                  network: `${result.network} (chainId ${result.chainId})`,
                  txHash: result.txHash,
                  note: note || `Content hash: ${result.contentHash}`,
                  recordedByName: req.user.name || req.user.email || "Admin",
                  recordedAt: new Date(),
                },
              ],
              $position: 0,
            },
          },
        }
      );

      await logChainAudit({
        eventType: "BLOCKCHAIN_AUDIT_ANCHORED",
        entityType: "Deal",
        entityId: resolvedDeal._id,
        dealId: resolvedDeal._id,
        user: req.user,
        summary: `Anchored audit hash on ${result.network}: ${label || eventType}`,
        metadata: result,
      });
    }

    return res.status(201).json({
      success: true,
      message: `Anchored on ${result.network} (block #${result.blockNumber}).`,
      anchor: result,
    });
  } catch (error) {
    return mapChainError(res, next, error);
  }
};
