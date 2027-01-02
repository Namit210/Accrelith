import { z } from "zod";
import AuditEvent from "../models/AuditEvent.js";
import Deal from "../models/Deal.js";
import PaymentTransaction from "../models/PaymentTransaction.js";
import User from "../models/User.js";
import {
  anchorAuditRecord,
  getBlockchainConfig,
  hashPayload,
} from "../services/blockchainService.js";
import {
  decryptSecret,
  encryptSecret,
} from "../services/embeddedWalletService.js";
import {
  convertAmountForCheckout,
  createRazorpayXPayout,
  getRazorpayCurrency,
  isRazorpayXLiveConfigured,
} from "../services/razorpayService.js";
import { formatZodErrors, isValidObjectId } from "../utils/validation.js";

const payoutDetailsSchema = z
  .object({
    method: z.enum(["bank_transfer", "upi"]).default("bank_transfer"),
    accountHolderName: z.string().trim().min(2, "Account holder name is required").max(120),
    bankName: z.string().trim().max(120).optional().default(""),
    accountNumber: z.string().trim().max(30).optional().default(""),
    ifscCode: z.string().trim().max(20).optional().default(""),
    upiId: z.string().trim().max(120).optional().default(""),
  })
  .superRefine((val, ctx) => {
    if (val.method === "upi") {
      if (!val.upiId || !/^[\w.\-]{2,}@[\w]{2,}$/.test(val.upiId)) {
        ctx.addIssue({
          code: "custom",
          path: ["upiId"],
          message: "Enter a valid UPI ID (e.g. business@okaxis)",
        });
      }
    } else {
      if (!val.accountNumber || !/^\d{6,22}$/.test(val.accountNumber.replace(/\s+/g, ""))) {
        ctx.addIssue({
          code: "custom",
          path: ["accountNumber"],
          message: "Enter a valid bank account number (6–22 digits)",
        });
      }
      if (!val.ifscCode || !/^[A-Za-z0-9]{4,20}$/.test(val.ifscCode)) {
        ctx.addIssue({
          code: "custom",
          path: ["ifscCode"],
          message: "Enter a valid IFSC / routing code (e.g. HDFC0001234)",
        });
      }
    }
  });

function serializeSafePayoutDetails(details) {
  if (!details || !details.accountHolderName) return null;
  return {
    method: details.method || "bank_transfer",
    accountHolderName: details.accountHolderName,
    bankName: details.bankName || "",
    accountNumberMasked: details.accountNumberLast4
      ? `••••${details.accountNumberLast4}`
      : "",
    accountNumberLast4: details.accountNumberLast4 || "",
    ifscCode: details.ifscCode || "",
    upiId: details.upiId || "",
    updatedAt: details.updatedAt || null,
  };
}

// GET /api/borrower/payout-details
export const getBorrowerPayoutDetails = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select("payoutDetails").lean();
    return res.status(200).json({
      success: true,
      payoutDetails: serializeSafePayoutDetails(user?.payoutDetails),
      livePayoutsConfigured: isRazorpayXLiveConfigured(),
    });
  } catch (error) {
    return next(error);
  }
};

// PUT /api/borrower/payout-details
export const updateBorrowerPayoutDetails = async (req, res, next) => {
  try {
    const parsed = payoutDetailsSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = formatZodErrors(parsed.error);
      return res.status(400).json({
        success: false,
        code: "VALIDATION_ERROR",
        message: Object.values(errors)[0] || "Invalid payout details",
        errors,
      });
    }

    const d = parsed.data;
    const cleanAcct = d.accountNumber ? d.accountNumber.replace(/\s+/g, "") : "";

    const payload = {
      method: d.method,
      accountHolderName: d.accountHolderName,
      bankName: d.method === "bank_transfer" ? d.bankName : "",
      accountNumberLast4: d.method === "bank_transfer" ? cleanAcct.slice(-4) : "",
      encryptedAccountNumber:
        d.method === "bank_transfer" && cleanAcct ? encryptSecret(cleanAcct) : null,
      ifscCode: d.method === "bank_transfer" ? d.ifscCode.toUpperCase() : "",
      upiId: d.method === "upi" ? d.upiId.toLowerCase() : "",
      updatedAt: new Date(),
    };

    await User.findByIdAndUpdate(req.user._id, {
      $set: { payoutDetails: payload },
    });

    return res.status(200).json({
      success: true,
      message: "Payout account saved securely (encrypted at rest).",
      payoutDetails: serializeSafePayoutDetails(payload),
    });
  } catch (error) {
    return next(error);
  }
};

// GET /api/admin/disbursements
export const getAdminDisbursements = async (_req, res, next) => {
  try {
    const deals = await Deal.find({
      $or: [{ status: "funded" }, { disbursementStatus: "disbursed" }],
    })
      .populate("borrowerUser", "name email payoutDetails")
      .sort({ disbursementStatus: 1, updatedAt: -1 })
      .lean();

    const rows = deals.map((deal) => ({
      _id: deal._id,
      dealCode: deal.dealCode,
      title: deal.title,
      borrowerName: deal.borrowerName,
      borrowerUser: deal.borrowerUser
        ? {
            _id: deal.borrowerUser._id,
            name: deal.borrowerUser.name,
            email: deal.borrowerUser.email,
            payoutDetails: serializeSafePayoutDetails(deal.borrowerUser.payoutDetails),
          }
        : null,
      status: deal.status,
      targetAmount: deal.targetAmount,
      fundedAmount: deal.fundedAmount,
      disbursementStatus: deal.disbursementStatus || "not_disbursed",
      disbursedAmount: deal.disbursedAmount || 0,
      disbursedAt: deal.disbursedAt || null,
      disbursementRef: deal.disbursementRef || "",
      disbursementAnchorTxHash: deal.disbursementAnchorTxHash || "",
    }));

    return res.status(200).json({
      success: true,
      livePayoutsConfigured: isRazorpayXLiveConfigured(),
      disbursements: rows,
    });
  } catch (error) {
    return next(error);
  }
};

// POST /api/admin/disbursements/:dealId
export const disburseBorrowerFunds = async (req, res, next) => {
  try {
    const { dealId } = req.params;
    const { currency, note = "" } = req.body || {};

    if (!isValidObjectId(dealId)) {
      return res.status(400).json({ success: false, message: "Invalid deal identifier" });
    }

    const deal = await Deal.findById(dealId).lean();
    if (!deal) {
      return res.status(404).json({ success: false, message: "Deal not found" });
    }
    if (deal.status !== "funded") {
      return res.status(409).json({
        success: false,
        code: "DEAL_NOT_FUNDED",
        message: "Only fully funded deals can be disbursed to the borrower.",
      });
    }
    if (deal.disbursementStatus === "disbursed") {
      return res.status(409).json({
        success: false,
        code: "ALREADY_DISBURSED",
        message: `Funds for ${deal.dealCode} have already been disbursed (${deal.disbursementRef}).`,
      });
    }

    if (!deal.borrowerUser) {
      return res.status(409).json({
        success: false,
        code: "BORROWER_NOT_LINKED",
        message: "This deal is not linked to a registered borrower account.",
      });
    }

    const borrower = await User.findById(deal.borrowerUser)
      .select("+payoutDetails.encryptedAccountNumber")
      .lean();

    const pd = borrower?.payoutDetails;
    if (!pd || !pd.accountHolderName) {
      return res.status(409).json({
        success: false,
        code: "PAYOUT_DETAILS_MISSING",
        message:
          "Borrower has not added bank or UPI payout details yet. Ask them to save payout details in Borrower Dashboard.",
      });
    }

    let decryptedAccountNumber = "";
    if (pd.method === "bank_transfer" && pd.encryptedAccountNumber) {
      decryptedAccountNumber = decryptSecret(pd.encryptedAccountNumber);
    }

    const checkoutCurrency = currency || getRazorpayCurrency();
    const conversion = convertAmountForCheckout(deal.fundedAmount, checkoutCurrency);
    const receipt = `DISB-${deal.dealCode}-${Date.now().toString().slice(-6)}`;

    const payout = await createRazorpayXPayout({
      amountSubunits: conversion.amountSubunits,
      currency: conversion.currency,
      method: pd.method,
      accountHolderName: pd.accountHolderName,
      accountNumber: decryptedAccountNumber,
      ifscCode: pd.ifscCode,
      upiId: pd.upiId,
      referenceId: receipt,
      narration: `${deal.dealCode} disbursement`.slice(0, 30),
    });

    // Atomically lock disbursement status to prevent double-disbursement
    const updatedDeal = await Deal.findOneAndUpdate(
      { _id: deal._id, disbursementStatus: { $ne: "disbursed" } },
      {
        $set: {
          disbursementStatus: "disbursed",
          disbursedAmount: conversion.dealAmount,
          disbursedAt: new Date(),
          disbursedBy: req.user._id,
          disbursementRef: payout.payoutId,
        },
      },
      { returnDocument: "after" }
    );

    if (!updatedDeal) {
      return res.status(409).json({
        success: false,
        code: "ALREADY_DISBURSED",
        message: "Disbursement was already processed concurrently.",
      });
    }

    // Best-effort tamper-evident hash anchor on Polygon Amoy / configured EVM chain
    let anchorTxHash = "";
    if (getBlockchainConfig().canWrite) {
      try {
        const digest = hashPayload({
          type: "BORROWER_FUNDS_DISBURSED",
          dealCode: deal.dealCode,
          borrowerId: String(borrower._id),
          amountUsd: conversion.dealAmount,
          currency: conversion.currency,
          chargeAmount: conversion.amount,
          payoutId: payout.payoutId,
          method: pd.method,
          destinationMasked: pd.method === "upi" ? pd.upiId : `••••${pd.accountNumberLast4}`,
          receipt,
        });
        const anchorRes = await anchorAuditRecord({
          dealCode: deal.dealCode,
          eventType: "BORROWER_FUNDS_DISBURSED",
          contentHash: digest,
          metadataRef: `${receipt} | ${payout.payoutId}`,
        });
        anchorTxHash = anchorRes.txHash;
        await Deal.findByIdAndUpdate(deal._id, {
          $set: { disbursementAnchorTxHash: anchorTxHash },
        });
      } catch (anchorErr) {
        console.warn("Disbursement audit anchor skipped:", anchorErr.message);
      }
    }

    const tx = await PaymentTransaction.create({
      user: borrower._id,
      role: "borrower",
      type: "disbursement",
      provider: payout.provider,
      status: "captured",
      amount: conversion.amount,
      amountSubunits: conversion.amountSubunits,
      currency: conversion.currency,
      dealAmount: conversion.dealAmount,
      dealCurrency: "USD",
      exchangeRate: conversion.exchangeRate,
      deal: deal._id,
      receipt,
      razorpayOrderId: payout.payoutId,
      razorpayPaymentId: payout.payoutId,
      method: pd.method === "upi" ? "upi" : "netbanking",
      description: `Loan disbursement to ${pd.accountHolderName} (${pd.method === "upi" ? pd.upiId : `••••${pd.accountNumberLast4}`})`,
      note: String(note || "").slice(0, 200),
      processedBy: req.user._id,
      verifiedAt: new Date(),
    });

    await AuditEvent.create({
      eventType: "BORROWER_FUNDS_DISBURSED",
      entityType: "Deal",
      entityId: deal._id,
      deal: deal._id,
      actor: req.user._id,
      actorRole: "admin",
      actorEmail: req.user.email || "",
      actorName: req.user.name || "",
      summary: `Disbursed $${conversion.dealAmount.toLocaleString()} to ${borrower.name} via ${payout.provider} (${payout.payoutId})`,
      metadata: {
        receipt,
        payoutId: payout.payoutId,
        provider: payout.provider,
        method: pd.method,
        destinationMasked: pd.method === "upi" ? pd.upiId : `••••${pd.accountNumberLast4}`,
        anchorTxHash,
      },
    });

    return res.status(200).json({
      success: true,
      message: `Disbursed $${conversion.dealAmount.toLocaleString()} to ${borrower.name} (${payout.payoutId}).`,
      disbursement: {
        dealId: deal._id,
        dealCode: deal.dealCode,
        amountUsd: conversion.dealAmount,
        currency: conversion.currency,
        amount: conversion.amount,
        payoutId: payout.payoutId,
        provider: payout.provider,
        receipt,
        anchorTxHash,
        transactionId: tx._id,
      },
    });
  } catch (error) {
    return next(error);
  }
};
