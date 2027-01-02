import crypto from "crypto";
import AuditEvent from "../models/AuditEvent.js";
import Deal from "../models/Deal.js";
import Investment from "../models/Investment.js";
import LoanServicing from "../models/LoanServicing.js";
import PaymentTransaction from "../models/PaymentTransaction.js";
import TokenSeries from "../models/TokenSeries.js";
import User from "../models/User.js";
import { serializePublicTokenSeries } from "./tokenSeriesController.js";
import {
  getBlockchainConfig,
  isWalletVerified,
  mintSeriesTokens,
} from "../services/blockchainService.js";
import {
  ensureInvestorWhitelistedOnChain,
  provisionEmbeddedWalletForUser,
} from "../services/embeddedWalletService.js";
import {
  computeSimulatedUnits,
  escapeRegex,
  formatZodErrors,
  isValidObjectId,
  isWholeTokenAmount,
} from "../utils/validation.js";
import {
  adminPayoutSchema,
  adminRefundSchema,
  adminTransactionsQuerySchema,
  createPaymentOrderSchema,
  failPaymentSchema,
  verifyPaymentSchema,
} from "../utils/paymentValidation.js";
import {
  evaluateAndSyncAlerts,
  recomputeLoanMetrics,
} from "../utils/servicingValidation.js";
import {
  convertAmountForCheckout,
  createGatewayOrder,
  createSandboxPaymentCredentials,
  getPublicPaymentConfig,
  getRazorpayCurrency,
  issueGatewayRefund,
  verifyPaymentSignature,
  verifyWebhookSignature,
} from "../services/razorpayService.js";
import { executeRepaymentDistribution } from "../services/distributionService.js";
import { autoEnrollFundedDeal } from "./servicingController.js";

function generateReceipt(prefix = "ACC") {
  const short = crypto.randomBytes(4).toString("hex").toUpperCase();
  const ts = Date.now().toString(36).toUpperCase().slice(-5);
  return `${prefix}-${ts}-${short}`.slice(0, 40);
}

function serializeTransaction(tx) {
  if (!tx) return null;
  const obj = typeof tx.toObject === "function" ? tx.toObject() : { ...tx };
  delete obj.razorpaySignature;
  return obj;
}

async function logPaymentAudit({
  eventType,
  transaction,
  actor,
  summary,
  metadata = {},
}) {
  if (!transaction?.deal) return null;
  try {
    return await AuditEvent.create({
      eventType,
      entityType: "PaymentTransaction",
      entityId: transaction._id,
      deal: transaction.deal,
      actor: actor?._id || transaction.user,
      actorRole: actor?.role || transaction.role || "system",
      actorEmail: actor?.email || "",
      actorName: actor?.name || "System",
      summary: String(summary).slice(0, 300),
      metadata: {
        type: transaction.type,
        provider: transaction.provider,
        status: transaction.status,
        amount: transaction.amount,
        currency: transaction.currency,
        dealAmount: transaction.dealAmount,
        razorpayOrderId: transaction.razorpayOrderId,
        razorpayPaymentId: transaction.razorpayPaymentId,
        ...metadata,
      },
    });
  } catch (err) {
    console.error("Failed to write payment audit event:", err.message);
    return null;
  }
}

/**
 * Shared idempotent settlement logic used by both client verification
 * and Razorpay server-to-server webhooks.
 */
async function settleCapturedTransaction(txId, { paymentId, signature, method, actor }) {
  // Atomically transition from pending/failed -> captured to prevent double-crediting
  const tx = await PaymentTransaction.findOneAndUpdate(
    {
      _id: txId,
      status: { $in: ["created", "authorized", "failed"] },
    },
    {
      $set: {
        status: "captured",
        razorpayPaymentId: paymentId,
        razorpaySignature: signature || null,
        method: method || "",
        failureReason: "",
        verifiedAt: new Date(),
        capturedAt: new Date(),
      },
    },
    { returnDocument: "after" }
  );

  if (!tx) {
    // Already captured or refunded — return current state idempotently
    const current = await PaymentTransaction.findById(txId)
      .populate("deal", "dealCode title status fundedAmount targetAmount assetType targetAPY version")
      .populate("investment")
      .lean();
    return { alreadySettled: true, transaction: current };
  }

  let investment = null;
  let updatedDeal = null;
  let tokenSeries = null;
  let simulatedUnits = null;
  let updatedRepaymentItem = null;

  if (tx.type === "investment") {
    const applyAmount = Number(tx.dealAmount || tx.amount);
    const dealSnapshot = await Deal.findById(tx.deal).lean();

    if (dealSnapshot) {
      updatedDeal = await Deal.findOneAndUpdate(
        {
          _id: tx.deal,
          status: "open",
          $expr: {
            $lte: [{ $add: ["$fundedAmount", applyAmount] }, "$targetAmount"],
          },
        },
        { $inc: { fundedAmount: applyAmount } },
        { returnDocument: "after" }
      );

      if (updatedDeal && updatedDeal.fundedAmount >= updatedDeal.targetAmount) {
        updatedDeal = await Deal.findByIdAndUpdate(
          tx.deal,
          { $set: { status: "funded" } },
          { returnDocument: "after" }
        );
        // Auto-enroll into Loan Servicing immediately so borrower sees schedule right away
        await autoEnrollFundedDeal(updatedDeal, actor).catch((err) => {
          console.error("Auto-enroll LoanServicing failed:", err.message);
        });
      }

      if (!updatedDeal) {
        // Capacity changed after checkout started — flag for admin refund/review
        await PaymentTransaction.findByIdAndUpdate(tx._id, {
          $set: {
            metadata: {
              ...(tx.metadata || {}),
              requiresManualRefundReview: true,
              capacityConflict: true,
            },
          },
        });
        await logPaymentAudit({
          eventType: "PAYMENT_VERIFIED",
          transaction: tx,
          actor,
          summary: `Payment ${paymentId} captured but deal capacity changed — flagged for refund review`,
        });
        return {
          alreadySettled: false,
          capacityConflict: true,
          transaction: serializeTransaction(tx),
          deal: dealSnapshot,
        };
      }

      const activeSeries = await TokenSeries.findOne({
        deal: tx.deal,
        dealVersion: Number(dealSnapshot.version || 1),
        status: "active",
      }).lean();

      tokenSeries = serializePublicTokenSeries(activeSeries);
      simulatedUnits = activeSeries
        ? computeSimulatedUnits(applyAmount, activeSeries.unitDenomination)
        : null;

      investment = await Investment.create({
        investor: tx.user,
        deal: tx.deal,
        amount: applyAmount,
        status: "confirmed",
        paymentProvider: tx.provider,
        paymentTransaction: tx._id,
        razorpayOrderId: tx.razorpayOrderId,
        razorpayPaymentId: paymentId,
        currency: tx.dealCurrency || "USD",
        note: tx.note || "",
        tokenSeries: activeSeries ? activeSeries._id : null,
        simulatedUnits,
      });

      await PaymentTransaction.findByIdAndUpdate(tx._id, {
        $set: { investment: investment._id },
      });
      tx.investment = investment._id;

      // Best-effort automatic ERC-3643 on-chain provisioning, allowlisting & minting for every investor
      if (activeSeries?.contractAddress && simulatedUnits > 0 && getBlockchainConfig().canWrite) {
        try {
          let investorUser = await User.findById(tx.user)
            .select("walletAddress walletType walletVerified kycOnChainStatus")
            .lean();

          // Auto-create an embedded wallet if this non-crypto investor doesn't have one yet
          if (investorUser && !investorUser.walletAddress) {
            const provisioned = await provisionEmbeddedWalletForUser(tx.user);
            if (provisioned) {
              investorUser = {
                ...investorUser,
                walletAddress: provisioned.walletAddress,
                walletType: provisioned.walletType,
                walletVerified: true,
              };
            }
          }

          if (investorUser?.walletAddress && investorUser.walletVerified) {
            if (investorUser.kycOnChainStatus === "frozen") {
              await Investment.findByIdAndUpdate(investment._id, {
                $set: { mintStatus: "pending", recipientWallet: investorUser.walletAddress },
              });
            } else {
              let onChainOk = await isWalletVerified(investorUser.walletAddress);
              const allowAutoWhitelist =
                investorUser.kycOnChainStatus === "verified" ||
                (investorUser.walletType === "embedded" &&
                  String(process.env.BLOCKCHAIN_AUTO_WHITELIST_EMBEDDED || "true").toLowerCase() !== "false");

              if (!onChainOk && allowAutoWhitelist) {
                const wlRes = await ensureInvestorWhitelistedOnChain(tx.user);
                onChainOk = Boolean(wlRes?.whitelisted);
              }

              if (onChainOk) {
                const mintRes = await mintSeriesTokens(
                  activeSeries.contractAddress,
                  investorUser.walletAddress,
                  simulatedUnits
                );
                await Promise.all([
                  Investment.findByIdAndUpdate(investment._id, {
                    $set: {
                      mintStatus: "minted",
                      mintTxHash: mintRes.txHash,
                      mintedTokenUnits: mintRes.unitsMinted,
                      recipientWallet: mintRes.recipientWallet,
                      chainNetwork: mintRes.network,
                      chainId: mintRes.chainId,
                    },
                  }),
                  TokenSeries.findByIdAndUpdate(activeSeries._id, {
                    $inc: { totalMintedUnits: mintRes.unitsMinted },
                  }),
                ]);
                investment.mintStatus = "minted";
                investment.mintTxHash = mintRes.txHash;
                await logPaymentAudit({
                  eventType: "BLOCKCHAIN_TOKENS_MINTED",
                  transaction: tx,
                  actor,
                  summary: `Auto-minted ${mintRes.unitsMinted} ${activeSeries.symbol} to ${investorUser.walletAddress.slice(0, 6)}...${investorUser.walletAddress.slice(-4)} (${investorUser.walletType || "wallet"})`,
                });
              } else {
                await Investment.findByIdAndUpdate(investment._id, {
                  $set: { mintStatus: "pending", recipientWallet: investorUser.walletAddress },
                });
              }
            }
          } else {
            await Investment.findByIdAndUpdate(investment._id, {
              $set: { mintStatus: "skipped_no_wallet" },
            });
          }
        } catch (mintErr) {
          console.error("Auto-mint skipped:", mintErr.message);
          await Investment.findByIdAndUpdate(investment._id, {
            $set: { mintStatus: "failed" },
          });
        }
      }
    }

    await logPaymentAudit({
      eventType: "PAYMENT_VERIFIED",
      transaction: tx,
      actor,
      summary: `Investor payment verified via ${tx.provider} (${tx.currency} ${tx.amount.toLocaleString()} -> $${applyAmount.toLocaleString()})`,
    });
  } else if (tx.type === "repayment") {
    const profile = await LoanServicing.findById(tx.loanServicing);
    if (profile && tx.repaymentItemId) {
      const item = profile.repaymentSchedule.id(tx.repaymentItemId);
      if (item) {
        const appliedUsd = Number(tx.dealAmount || tx.amount);
        const newReceived = Number((Number(item.actualReceived || 0) + appliedUsd).toFixed(2));
        item.actualReceived = newReceived;
        item.paymentDate = new Date();
        item.referenceCode = paymentId;
        item.status =
          newReceived + 0.01 >= Number(item.expectedTotal || 0) ? "paid" : "partially_paid";
        item.verificationNote = `Verified via ${tx.provider} (${tx.razorpayOrderId}). ${tx.note || ""}`.trim();
        item.verifiedAt = new Date();
        item.verifiedBy = actor?._id || tx.user;
        item.verifiedByName = actor?.name || "Borrower (Razorpay)";

        recomputeLoanMetrics(profile);
        evaluateAndSyncAlerts(profile);
        profile.lastMonitoredAt = new Date();
        await profile.save();
        updatedRepaymentItem = item.toObject();

        // If Admin enabled Auto-Distribute mode on this loan, execute pro-rata payouts immediately
        if (profile.autoDistributePayouts) {
          await executeRepaymentDistribution({
            dealId: tx.deal,
            installmentIds: [item._id],
            currency: tx.currency || "INR",
            actor: actor?._id ? actor : { _id: tx.user, name: "Auto-Distribution Engine", role: "admin", email: "" },
            isAuto: true,
          }).catch((err) => {
            console.error("Auto-distribution skipped:", err.message);
          });
        }
      }
    }

    await logPaymentAudit({
      eventType: "BORROWER_REPAYMENT_RECORDED",
      transaction: tx,
      actor,
      summary: `Borrower repayment installment #${tx.installmentNumber || "?"} paid via ${tx.provider} (${tx.currency} ${tx.amount.toLocaleString()})`,
    });
  }

  return {
    alreadySettled: false,
    transaction: serializeTransaction(tx),
    investment,
    deal: updatedDeal
      ? {
          _id: updatedDeal._id,
          dealCode: updatedDeal.dealCode,
          title: updatedDeal.title,
          fundedAmount: updatedDeal.fundedAmount,
          targetAmount: updatedDeal.targetAmount,
          status: updatedDeal.status,
        }
      : null,
    tokenSeries,
    simulatedUnits,
    repaymentItem: updatedRepaymentItem,
  };
}

// GET /api/payments/config
export const getPaymentConfig = (req, res) => {
  return res.status(200).json({
    success: true,
    ...getPublicPaymentConfig(),
  });
};

// POST /api/payments/razorpay/order
export const createRazorpayOrder = async (req, res, next) => {
  try {
    const parsed = createPaymentOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = formatZodErrors(parsed.error);
      return res.status(400).json({
        success: false,
        code: "VALIDATION_ERROR",
        message: Object.values(errors)[0] || "Invalid payment order request",
        errors,
      });
    }

    const { type, dealId, amount, repaymentItemId, currency, note } = parsed.data;
    const checkoutCurrency = currency || getRazorpayCurrency();

    // Role checks
    if (type === "investment" && req.user.role !== "investor") {
      return res.status(403).json({
        success: false,
        code: "FORBIDDEN",
        message: "Only investor accounts can initiate deal investment payments",
      });
    }

    if (type === "repayment" && req.user.role !== "borrower") {
      return res.status(403).json({
        success: false,
        code: "FORBIDDEN",
        message: "Only borrower accounts can initiate loan repayment orders",
      });
    }

    const deal = await Deal.findById(dealId).lean();
    if (!deal) {
      return res.status(404).json({
        success: false,
        code: "DEAL_NOT_FOUND",
        message: "Deal not found",
      });
    }

    let dealAmountUsd = 0;
    let loanServicingId = null;
    let installmentNumber = null;
    let description = "";

    if (type === "investment") {
      if (deal.status !== "open") {
        return res.status(409).json({
          success: false,
          code: "DEAL_NOT_OPEN",
          message: "Only open deals can accept investments",
        });
      }

      const activeSeries = await TokenSeries.findOne({
        deal: deal._id,
        dealVersion: Number(deal.version || 1),
        status: "active",
      }).lean();

      if (!activeSeries) {
        return res.status(409).json({
          success: false,
          code: "TOKEN_SERIES_REQUIRED",
          message:
            "This deal does not have an active Token Series yet. Investing is unavailable until an administrator creates and confirms one.",
        });
      }

      if (!isWholeTokenAmount(amount, activeSeries.unitDenomination)) {
        const denom = Number(activeSeries.unitDenomination);
        const suggestedUnits = Math.max(1, Math.round(amount / denom));
        const suggestedAmount = Number((suggestedUnits * denom).toFixed(2));
        return res.status(400).json({
          success: false,
          code: "WHOLE_TOKENS_REQUIRED",
          message: `Only whole ${activeSeries.symbol} tokens can be purchased. Enter a multiple of $${denom.toLocaleString()} (e.g. $${suggestedAmount.toLocaleString()} for ${suggestedUnits} token${suggestedUnits === 1 ? "" : "s"}).`,
        });
      }

      if (amount < deal.minimumInvestment) {
        return res.status(400).json({
          success: false,
          code: "BELOW_MINIMUM",
          message: `Minimum investment for this deal is $${deal.minimumInvestment.toLocaleString()}`,
        });
      }

      const remainingTarget = Number(deal.targetAmount) - Number(deal.fundedAmount);
      if (amount > remainingTarget) {
        return res.status(400).json({
          success: false,
          code: "EXCEEDS_TARGET",
          message:
            remainingTarget <= 0
              ? "This deal has already reached its target funding amount"
              : `Amount exceeds remaining capacity ($${remainingTarget.toLocaleString()})`,
        });
      }

      dealAmountUsd = Number(amount);
      description = `Investment in ${deal.dealCode} — ${deal.title}`;
    } else {
      // Borrower repayment
      if (!deal.borrowerUser || String(deal.borrowerUser) !== String(req.user._id)) {
        return res.status(403).json({
          success: false,
          code: "FORBIDDEN",
          message: "You can only make repayments on your own deals",
        });
      }

      const profile = await LoanServicing.findOne({ deal: deal._id }).lean();
      if (!profile) {
        return res.status(404).json({
          success: false,
          code: "SERVICING_NOT_FOUND",
          message: "No active loan servicing schedule exists for this deal yet",
        });
      }

      const item = (profile.repaymentSchedule || []).find(
        (entry) => String(entry._id) === String(repaymentItemId)
      );
      if (!item) {
        return res.status(404).json({
          success: false,
          code: "INSTALLMENT_NOT_FOUND",
          message: "Repayment installment not found",
        });
      }

      if (item.status === "paid") {
        return res.status(409).json({
          success: false,
          code: "ALREADY_PAID",
          message: `Installment #${item.installmentNumber} has already been paid`,
        });
      }

      const remainingDue = Number(
        Math.max(0, Number(item.expectedTotal || 0) - Number(item.actualReceived || 0)).toFixed(2)
      );
      if (remainingDue <= 0) {
        return res.status(409).json({
          success: false,
          code: "ALREADY_PAID",
          message: "No remaining balance is due on this installment",
        });
      }

      if (amount !== undefined && amount > remainingDue + 0.01) {
        return res.status(400).json({
          success: false,
          code: "EXCEEDS_DUE",
          message: `Amount exceeds remaining installment balance ($${remainingDue.toLocaleString()})`,
        });
      }

      dealAmountUsd = amount !== undefined ? Number(amount) : remainingDue;
      loanServicingId = profile._id;
      installmentNumber = item.installmentNumber;
      description = `Repayment #${item.installmentNumber} for ${profile.loanId} (${deal.dealCode})`;
    }

    const conversion = convertAmountForCheckout(dealAmountUsd, checkoutCurrency);
    const receipt = generateReceipt(type === "investment" ? "INV" : "REP");

    const order = await createGatewayOrder({
      amountSubunits: conversion.amountSubunits,
      currency: conversion.currency,
      receipt,
      notes: {
        type,
        dealId: String(deal._id),
        dealCode: deal.dealCode,
        userId: String(req.user._id),
        dealAmountUsd: String(conversion.dealAmount),
        ...(installmentNumber ? { installmentNumber: String(installmentNumber) } : {}),
      },
    });

    const transaction = await PaymentTransaction.create({
      user: req.user._id,
      role: req.user.role,
      type,
      provider: order.provider,
      status: "created",
      amount: conversion.amount,
      amountSubunits: order.amountSubunits,
      currency: order.currency,
      dealAmount: conversion.dealAmount,
      dealCurrency: conversion.dealCurrency,
      exchangeRate: conversion.exchangeRate,
      deal: deal._id,
      loanServicing: loanServicingId,
      repaymentItemId: type === "repayment" ? repaymentItemId : null,
      installmentNumber,
      receipt,
      razorpayOrderId: order.orderId,
      description,
      note,
      metadata: {
        dealCode: deal.dealCode,
        dealTitle: deal.title,
      },
    });

    await logPaymentAudit({
      eventType: "PAYMENT_ORDER_CREATED",
      transaction,
      actor: req.user,
      summary: `Created ${order.provider} order ${order.orderId} for ${description}`,
    });

    return res.status(201).json({
      success: true,
      message:
        order.provider === "razorpay"
          ? "Razorpay order created"
          : "Razorpay sandbox order created (demo mode)",
      order: {
        transactionId: transaction._id,
        orderId: order.orderId,
        receipt: transaction.receipt,
        provider: order.provider,
        isLive: order.provider === "razorpay",
        isSandbox: order.provider === "razorpay_sandbox",
        keyId: order.keyId,
        amount: transaction.amount,
        amountSubunits: transaction.amountSubunits,
        currency: transaction.currency,
        dealAmount: transaction.dealAmount,
        dealCurrency: transaction.dealCurrency,
        exchangeRate: transaction.exchangeRate,
        description: transaction.description,
        prefill: {
          name: req.user.name,
          email: req.user.email,
          contact: req.user.phone || "",
        },
        deal: {
          _id: deal._id,
          dealCode: deal.dealCode,
          title: deal.title,
        },
      },
    });
  } catch (error) {
    return next(error);
  }
};

// POST /api/payments/razorpay/verify
export const verifyRazorpayPayment = async (req, res, next) => {
  try {
    const parsed = verifyPaymentSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = formatZodErrors(parsed.error);
      return res.status(400).json({
        success: false,
        code: "VALIDATION_ERROR",
        message: Object.values(errors)[0] || "Invalid payment verification payload",
        errors,
      });
    }

    const {
      razorpay_order_id: orderId,
      razorpay_payment_id: inputPaymentId,
      razorpay_signature: inputSignature,
      method,
      sandboxConfirm,
    } = parsed.data;

    const tx = await PaymentTransaction.findOne({ razorpayOrderId: orderId }).select(
      "+razorpaySignature"
    );

    if (!tx) {
      return res.status(404).json({
        success: false,
        code: "TRANSACTION_NOT_FOUND",
        message: "Payment order not found",
      });
    }

    if (String(tx.user) !== String(req.user._id) && req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        code: "FORBIDDEN",
        message: "You are not authorized to verify this payment order",
      });
    }

    if (tx.status === "captured") {
      const existing = await PaymentTransaction.findById(tx._id)
        .populate("deal", "dealCode title fundedAmount targetAmount status")
        .populate("investment")
        .lean();
      return res.status(200).json({
        success: true,
        alreadyVerified: true,
        message: "Payment already verified",
        transaction: serializeTransaction(existing),
        deal: existing?.deal || null,
        investment: existing?.investment || null,
      });
    }

    let paymentId = inputPaymentId;
    let signature = inputSignature;

    if (tx.provider === "razorpay_sandbox" && sandboxConfirm && !inputSignature) {
      const creds = createSandboxPaymentCredentials(orderId);
      paymentId = creds.paymentId;
      signature = creds.signature;
    }

    const valid = verifyPaymentSignature({
      orderId,
      paymentId,
      signature,
      provider: tx.provider,
    });

    if (!valid) {
      await PaymentTransaction.findByIdAndUpdate(tx._id, {
        $set: {
          status: "failed",
          failureReason: "Invalid Razorpay signature verification",
        },
      });
      await logPaymentAudit({
        eventType: "PAYMENT_FAILED",
        transaction: tx,
        actor: req.user,
        summary: `Signature verification failed for order ${orderId}`,
      });
      return res.status(400).json({
        success: false,
        code: "INVALID_SIGNATURE",
        message: "Payment signature verification failed. Transaction was not credited.",
      });
    }

    const result = await settleCapturedTransaction(tx._id, {
      paymentId,
      signature,
      method: method || (tx.provider === "razorpay_sandbox" ? "sandbox_upi" : "razorpay"),
      actor: req.user,
    });

    return res.status(200).json({
      success: true,
      message: result.capacityConflict
        ? "Payment captured, but deal capacity changed — flagged for refund review."
        : tx.type === "investment"
          ? "Payment verified and investment recorded!"
          : "Payment verified and repayment installment updated!",
      ...result,
    });
  } catch (error) {
    return next(error);
  }
};

// POST /api/payments/razorpay/failure
export const recordPaymentFailure = async (req, res, next) => {
  try {
    const parsed = failPaymentSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = formatZodErrors(parsed.error);
      return res.status(400).json({
        success: false,
        code: "VALIDATION_ERROR",
        message: Object.values(errors)[0] || "Invalid failure report",
        errors,
      });
    }

    const { razorpay_order_id: orderId, reason } = parsed.data;
    const tx = await PaymentTransaction.findOne({ razorpayOrderId: orderId });
    if (!tx) {
      return res.status(404).json({
        success: false,
        code: "TRANSACTION_NOT_FOUND",
        message: "Payment order not found",
      });
    }

    if (String(tx.user) !== String(req.user._id) && req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        code: "FORBIDDEN",
        message: "Not authorized to update this order",
      });
    }

    if (tx.status === "captured" || tx.status === "refunded") {
      return res.status(409).json({
        success: false,
        code: "ALREADY_SETTLED",
        message: "A completed transaction cannot be marked failed",
      });
    }

    tx.status = "failed";
    tx.failureReason = reason;
    await tx.save();

    await logPaymentAudit({
      eventType: "PAYMENT_FAILED",
      transaction: tx,
      actor: req.user,
      summary: `Payment failed/cancelled for order ${orderId}: ${reason}`,
    });

    return res.status(200).json({
      success: true,
      message: "Payment failure recorded",
      transaction: serializeTransaction(tx),
    });
  } catch (error) {
    return next(error);
  }
};

// POST /api/payments/razorpay/webhook
export const handleRazorpayWebhook = async (req, res, next) => {
  try {
    const signature = req.headers["x-razorpay-signature"];
    if (!process.env.RAZORPAY_WEBHOOK_SECRET) {
      return res.status(503).json({
        success: false,
        code: "WEBHOOK_NOT_CONFIGURED",
        message: "RAZORPAY_WEBHOOK_SECRET is not configured",
      });
    }

    const rawBody = req.rawBody || JSON.stringify(req.body || {});
    if (!verifyWebhookSignature(rawBody, signature)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_WEBHOOK_SIGNATURE",
        message: "Invalid webhook signature",
      });
    }

    const event = req.body?.event;
    const paymentEntity = req.body?.payload?.payment?.entity;
    const refundEntity = req.body?.payload?.refund?.entity;

    if (event === "payment.captured" && paymentEntity?.order_id) {
      const tx = await PaymentTransaction.findOne({
        razorpayOrderId: paymentEntity.order_id,
      });
      if (tx) {
        await settleCapturedTransaction(tx._id, {
          paymentId: paymentEntity.id,
          signature: String(signature),
          method: paymentEntity.method || "razorpay",
          actor: { name: "Razorpay Webhook", role: "admin", email: "" },
        });
      }
    } else if (event === "payment.failed" && paymentEntity?.order_id) {
      await PaymentTransaction.findOneAndUpdate(
        {
          razorpayOrderId: paymentEntity.order_id,
          status: { $in: ["created", "authorized"] },
        },
        {
          $set: {
            status: "failed",
            razorpayPaymentId: paymentEntity.id || null,
            failureReason:
              paymentEntity.error_description || "Payment failed at Razorpay gateway",
          },
        }
      );
    } else if (event === "refund.processed" && refundEntity?.payment_id) {
      await PaymentTransaction.findOneAndUpdate(
        { razorpayPaymentId: refundEntity.payment_id },
        {
          $set: {
            status: "refunded",
            razorpayRefundId: refundEntity.id,
            refundedAt: new Date(),
          },
        }
      );
    }

    return res.status(200).json({ success: true, received: true });
  } catch (error) {
    return next(error);
  }
};

// GET /api/payments/my
export const getMyTransactions = async (req, res, next) => {
  try {
    const transactions = await PaymentTransaction.find({ user: req.user._id })
      .populate("deal", "dealCode title assetType status targetAPY")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    const summary = transactions.reduce(
      (acc, tx) => {
        if (tx.status === "captured") {
          acc.capturedCount += 1;
          acc.capturedVolumeUsd += Number(tx.dealAmount || 0);
        } else if (tx.status === "failed") {
          acc.failedCount += 1;
        } else if (tx.status === "refunded") {
          acc.refundedCount += 1;
        } else {
          acc.pendingCount += 1;
        }
        return acc;
      },
      {
        totalCount: transactions.length,
        capturedCount: 0,
        capturedVolumeUsd: 0,
        pendingCount: 0,
        failedCount: 0,
        refundedCount: 0,
      }
    );

    return res.status(200).json({
      success: true,
      transactions,
      summary,
      config: getPublicPaymentConfig(),
    });
  } catch (error) {
    return next(error);
  }
};

// GET /api/admin/transactions
export const getAdminTransactions = async (req, res, next) => {
  try {
    const parsed = adminTransactionsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      const errors = formatZodErrors(parsed.error);
      return res.status(400).json({
        success: false,
        code: "VALIDATION_ERROR",
        message: Object.values(errors)[0] || "Invalid query parameters",
        errors,
      });
    }

    const { type, status, q, page, limit } = parsed.data;
    const filter = {};
    if (type !== "all") filter.type = type;
    if (status !== "all") filter.status = status;
    if (q) {
      const regex = new RegExp(escapeRegex(q), "i");
      filter.$or = [
        { receipt: regex },
        { razorpayOrderId: regex },
        { razorpayPaymentId: regex },
        { description: regex },
        { "metadata.dealCode": regex },
      ];
    }

    const skip = (page - 1) * limit;
    const [transactions, total, allStats, investorsList, dealsList] = await Promise.all([
      PaymentTransaction.find(filter)
        .populate("user", "name email role")
        .populate("deal", "dealCode title status")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      PaymentTransaction.countDocuments(filter),
      PaymentTransaction.aggregate([
        {
          $group: {
            _id: { type: "$type", status: "$status" },
            count: { $sum: 1 },
            volumeUsd: { $sum: { $ifNull: ["$dealAmount", "$amount"] } },
          },
        },
      ]),
      User.find({ role: "investor" }, "name email").sort({ name: 1 }).lean(),
      Deal.find({}, "dealCode title status").sort({ createdAt: -1 }).lean(),
    ]);

    const summary = {
      totalCount: 0,
      capturedCount: 0,
      capturedVolumeUsd: 0,
      investmentInflowUsd: 0,
      repaymentInflowUsd: 0,
      payoutOutflowUsd: 0,
      failedCount: 0,
      refundedCount: 0,
      pendingCount: 0,
    };

    for (const row of allStats) {
      const rowType = row._id.type;
      const rowStatus = row._id.status;
      summary.totalCount += row.count;
      if (rowStatus === "captured") {
        summary.capturedCount += row.count;
        summary.capturedVolumeUsd += row.volumeUsd;
        if (rowType === "investment") summary.investmentInflowUsd += row.volumeUsd;
        if (rowType === "repayment") summary.repaymentInflowUsd += row.volumeUsd;
        if (rowType === "payout") summary.payoutOutflowUsd += row.volumeUsd;
      } else if (rowStatus === "failed") {
        summary.failedCount += row.count;
      } else if (rowStatus === "refunded") {
        summary.refundedCount += row.count;
      } else {
        summary.pendingCount += row.count;
      }
    }

    return res.status(200).json({
      success: true,
      transactions,
      total,
      page,
      limit,
      summary,
      config: getPublicPaymentConfig(),
      options: {
        investors: investorsList,
        deals: dealsList,
      },
    });
  } catch (error) {
    return next(error);
  }
};

// POST /api/admin/transactions/:id/refund
export const refundAdminTransaction = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_ID",
        message: "Invalid transaction ID",
      });
    }

    const parsed = adminRefundSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = formatZodErrors(parsed.error);
      return res.status(400).json({
        success: false,
        code: "VALIDATION_ERROR",
        message: Object.values(errors)[0] || "Invalid refund request",
        errors,
      });
    }

    const tx = await PaymentTransaction.findById(id);
    if (!tx) {
      return res.status(404).json({
        success: false,
        code: "TRANSACTION_NOT_FOUND",
        message: "Transaction not found",
      });
    }

    if (tx.status !== "captured") {
      return res.status(409).json({
        success: false,
        code: "NOT_REFUNDABLE",
        message: "Only captured transactions can be refunded",
      });
    }

    const refundResult = await issueGatewayRefund({
      paymentId: tx.razorpayPaymentId,
      amountSubunits: tx.amountSubunits,
      provider: tx.provider,
      notes: { reason: parsed.data.reason },
    });

    tx.status = "refunded";
    tx.razorpayRefundId = refundResult.refundId;
    tx.refundReason = parsed.data.reason;
    tx.refundedAt = new Date();
    tx.processedBy = req.user._id;
    await tx.save();

    if (tx.investment) {
      await Investment.findByIdAndUpdate(tx.investment, {
        $set: { status: "refunded" },
      });
      if (tx.deal && tx.dealAmount) {
        await Deal.findByIdAndUpdate(tx.deal, {
          $inc: { fundedAmount: -Math.abs(Number(tx.dealAmount)) },
        });
      }
    }

    await logPaymentAudit({
      eventType: "PAYMENT_REFUNDED",
      transaction: tx,
      actor: req.user,
      summary: `Refund ${refundResult.refundId} processed by admin: ${parsed.data.reason}`,
    });

    return res.status(200).json({
      success: true,
      message: "Transaction refunded",
      transaction: serializeTransaction(tx),
    });
  } catch (error) {
    return next(error);
  }
};

// POST /api/admin/payouts
export const createAdminPayout = async (req, res, next) => {
  try {
    const parsed = adminPayoutSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = formatZodErrors(parsed.error);
      return res.status(400).json({
        success: false,
        code: "VALIDATION_ERROR",
        message: Object.values(errors)[0] || "Invalid payout details",
        errors,
      });
    }

    const { investorId, dealId, amount, currency, method, note } = parsed.data;
    const [investor, deal] = await Promise.all([
      User.findById(investorId).lean(),
      Deal.findById(dealId).lean(),
    ]);

    if (!investor) {
      return res.status(404).json({
        success: false,
        code: "INVESTOR_NOT_FOUND",
        message: "Investor user not found",
      });
    }

    if (!deal) {
      return res.status(404).json({
        success: false,
        code: "DEAL_NOT_FOUND",
        message: "Deal not found",
      });
    }

    const conversion = convertAmountForCheckout(amount, currency);
    const config = getPublicPaymentConfig();
    const provider = config.isLive ? "razorpay" : "razorpay_sandbox";
    const receipt = generateReceipt("PAYOUT");
    const payoutRef = `pout_${provider === "razorpay" ? "live" : "sbx"}_${crypto
      .randomBytes(5)
      .toString("hex")}`;

    const transaction = await PaymentTransaction.create({
      user: investor._id,
      role: "investor",
      type: "payout",
      provider,
      status: "captured",
      amount: conversion.amount,
      amountSubunits: conversion.amountSubunits,
      currency: conversion.currency,
      dealAmount: conversion.dealAmount,
      dealCurrency: conversion.dealCurrency,
      exchangeRate: conversion.exchangeRate,
      deal: deal._id,
      receipt,
      razorpayOrderId: payoutRef,
      razorpayPaymentId: payoutRef,
      method,
      description: `Investor payout for ${deal.dealCode} — ${deal.title}`,
      note,
      verifiedAt: new Date(),
      capturedAt: new Date(),
      processedBy: req.user._id,
      metadata: {
        dealCode: deal.dealCode,
        dealTitle: deal.title,
        investorName: investor.name,
      },
    });

    await logPaymentAudit({
      eventType: "INVESTOR_PAYOUT_RECORDED",
      transaction,
      actor: req.user,
      summary: `Payout of $${conversion.dealAmount.toLocaleString()} (${conversion.currency} ${conversion.amount.toLocaleString()}) recorded for ${investor.name}`,
    });

    return res.status(201).json({
      success: true,
      message: "Investor payout recorded",
      transaction: serializeTransaction(transaction),
    });
  } catch (error) {
    return next(error);
  }
};
