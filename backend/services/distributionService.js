import crypto from "crypto";
import AuditEvent from "../models/AuditEvent.js";
import Deal from "../models/Deal.js";
import Investment from "../models/Investment.js";
import LoanServicing from "../models/LoanServicing.js";
import PaymentTransaction from "../models/PaymentTransaction.js";
import {
  convertAmountForCheckout,
  getPublicPaymentConfig,
  getUsdToInrRate,
} from "./razorpayService.js";

function toCents(amount) {
  return Math.round(Number(amount || 0) * 100);
}

function fromCents(cents) {
  return Number((cents / 100).toFixed(2));
}

export function getDefaultServicingFeePercent() {
  const configured = Number(process.env.PLATFORM_SERVICING_FEE_PERCENT ?? 1.5);
  return Number.isFinite(configured) && configured >= 0 && configured <= 25
    ? configured
    : 1.5;
}

/**
 * Pure, exact-cent pro-rata distribution calculator.
 * - Aggregates multiple investments by the same investor.
 * - Deducts the fixed platform servicing fee once in cents.
 * - Assigns any sub-cent rounding remainder to the largest investor so
 *   SUM(recipients.netShareUsd) === netDistributableUsd EXACTLY.
 */
export function calculateProRataDistribution({
  investments = [],
  grossAmountUsd = 0,
  feePercent = 1.5,
  currency = "INR",
  exchangeRate = getUsdToInrRate(),
}) {
  const safeGrossCents = Math.max(0, toCents(grossAmountUsd));
  const safeFeePercent = Math.min(25, Math.max(0, Number(feePercent) || 0));
  const platformFeeCents = Math.round((safeGrossCents * safeFeePercent) / 100);
  const netDistributableCents = Math.max(0, safeGrossCents - platformFeeCents);

  // Aggregate by investor
  const byInvestor = new Map();
  let totalInvestedCents = 0;

  for (const inv of investments) {
    if (!inv || !["confirmed", "simulated"].includes(inv.status)) continue;
    const investorObj = inv.investor && typeof inv.investor === "object" ? inv.investor : null;
    const investorId = String(investorObj?._id || inv.investor || "");
    if (!investorId) continue;

    const amountCents = Math.max(0, toCents(inv.amount));
    if (amountCents <= 0) continue;

    totalInvestedCents += amountCents;
    const current = byInvestor.get(investorId) || {
      investorId,
      name: investorObj?.name || "Investor",
      email: investorObj?.email || "",
      investedCents: 0,
      allocationCount: 0,
      fundingModes: new Set(),
    };
    current.investedCents += amountCents;
    current.allocationCount += 1;
    current.fundingModes.add(inv.status === "confirmed" ? "razorpay" : "simulated");
    byInvestor.set(investorId, current);
  }

  const investorList = Array.from(byInvestor.values()).sort(
    (a, b) => b.investedCents - a.investedCents
  );

  if (investorList.length === 0 || totalInvestedCents <= 0) {
    return {
      totalInvestedUsd: 0,
      grossAmountUsd: fromCents(safeGrossCents),
      feePercent: safeFeePercent,
      platformFeeUsd: fromCents(platformFeeCents),
      netDistributableUsd: fromCents(netDistributableCents),
      currency: String(currency || "INR").toUpperCase(),
      exchangeRate: currency === "INR" ? Number(exchangeRate) : 1,
      recipients: [],
    };
  }

  // First pass: floored shares in cents
  let allocatedGrossCents = 0;
  let allocatedFeeCents = 0;
  let allocatedNetCents = 0;

  const recipients = investorList.map((entry) => {
    const ratio = entry.investedCents / totalInvestedCents;
    const grossShareCents = Math.floor(safeGrossCents * ratio);
    const feeShareCents = Math.floor(platformFeeCents * ratio);
    const netShareCents = Math.floor(netDistributableCents * ratio);

    allocatedGrossCents += grossShareCents;
    allocatedFeeCents += feeShareCents;
    allocatedNetCents += netShareCents;

    return {
      investorId: entry.investorId,
      name: entry.name,
      email: entry.email,
      investedUsd: fromCents(entry.investedCents),
      allocationCount: entry.allocationCount,
      fundingModes: Array.from(entry.fundingModes),
      ownershipPercent: Number((ratio * 100).toFixed(4)),
      _grossCents: grossShareCents,
      _feeCents: feeShareCents,
      _netCents: netShareCents,
    };
  });

  // Assign rounding remainder cents to largest investor (index 0)
  const grossRemainder = safeGrossCents - allocatedGrossCents;
  const feeRemainder = platformFeeCents - allocatedFeeCents;
  const netRemainder = netDistributableCents - allocatedNetCents;

  recipients[0]._grossCents += grossRemainder;
  recipients[0]._feeCents += feeRemainder;
  recipients[0]._netCents += netRemainder;

  const finalCurrency = String(currency || "INR").toUpperCase();
  const effectiveRate = finalCurrency === "INR" ? Number(exchangeRate || getUsdToInrRate()) : 1;

  const serializedRecipients = recipients.map((r) => {
    const grossShareUsd = fromCents(r._grossCents);
    const feeShareUsd = fromCents(r._feeCents);
    const netShareUsd = fromCents(r._netCents);
    const converted = convertAmountForCheckout(netShareUsd, finalCurrency);

    return {
      investorId: r.investorId,
      name: r.name,
      email: r.email,
      investedUsd: r.investedUsd,
      allocationCount: r.allocationCount,
      fundingModes: r.fundingModes,
      ownershipPercent: r.ownershipPercent,
      grossShareUsd,
      feeShareUsd,
      netShareUsd,
      payoutAmount: converted.amount,
      payoutAmountSubunits: converted.amountSubunits,
      payoutCurrency: converted.currency,
      exchangeRate: converted.exchangeRate,
    };
  });

  return {
    totalInvestedUsd: fromCents(totalInvestedCents),
    grossAmountUsd: fromCents(safeGrossCents),
    feePercent: safeFeePercent,
    platformFeeUsd: fromCents(platformFeeCents),
    netDistributableUsd: fromCents(netDistributableCents),
    currency: finalCurrency,
    exchangeRate: effectiveRate,
    recipients: serializedRecipients,
  };
}

function getUndistributedAmount(item) {
  const received = Number(item.actualReceived || 0);
  const alreadyDistributed = Number(item.distributedAmount || 0);
  return Math.max(0, Number((received - alreadyDistributed).toFixed(2)));
}

export function getEligibleInstallments(profile, installmentIds = null) {
  const idSet = Array.isArray(installmentIds) && installmentIds.length > 0
    ? new Set(installmentIds.map(String))
    : null;

  return (profile.repaymentSchedule || [])
    .filter((item) => {
      if (idSet && !idSet.has(String(item._id))) return false;
      return getUndistributedAmount(item) > 0.009;
    })
    .sort((a, b) => Number(a.installmentNumber) - Number(b.installmentNumber));
}

export async function getDistributionPreview({
  dealId,
  installmentIds = null,
  feePercent = undefined,
  currency = "INR",
}) {
  const [deal, profile, investments] = await Promise.all([
    Deal.findById(dealId).lean(),
    LoanServicing.findOne({ deal: dealId }).lean(),
    Investment.find({
      deal: dealId,
      status: { $in: ["confirmed", "simulated"] },
    })
      .populate("investor", "name email")
      .lean(),
  ]);

  if (!deal) {
    const err = new Error("Deal not found");
    err.statusCode = 404;
    err.code = "DEAL_NOT_FOUND";
    throw err;
  }

  if (!profile) {
    const err = new Error("No loan servicing profile found for this deal");
    err.statusCode = 404;
    err.code = "SERVICING_NOT_FOUND";
    throw err;
  }

  const eligibleItems = getEligibleInstallments(profile, installmentIds);
  const grossAmountUsd = Number(
    eligibleItems.reduce((sum, item) => sum + getUndistributedAmount(item), 0).toFixed(2)
  );
  const resolvedFeePercent =
    feePercent !== undefined && feePercent !== null
      ? Number(feePercent)
      : Number(profile.servicingFeePercent ?? getDefaultServicingFeePercent());

  const calculation = calculateProRataDistribution({
    investments,
    grossAmountUsd,
    feePercent: resolvedFeePercent,
    currency,
    exchangeRate: getUsdToInrRate(),
  });

  return {
    deal: {
      _id: deal._id,
      dealCode: deal.dealCode,
      title: deal.title,
      status: deal.status,
    },
    loan: {
      _id: profile._id,
      loanId: profile.loanId,
      servicingFeePercent: Number(profile.servicingFeePercent ?? getDefaultServicingFeePercent()),
      autoDistributePayouts: Boolean(profile.autoDistributePayouts),
    },
    installments: eligibleItems.map((item) => ({
      _id: item._id,
      installmentNumber: item.installmentNumber,
      dueDate: item.dueDate,
      status: item.status,
      actualReceived: Number(item.actualReceived || 0),
      alreadyDistributed: Number(item.distributedAmount || 0),
      undistributedAmount: getUndistributedAmount(item),
    })),
    ...calculation,
  };
}

export async function executeRepaymentDistribution({
  dealId,
  installmentIds = null,
  feePercent = undefined,
  currency = "INR",
  note = "",
  actor = null,
  isAuto = false,
}) {
  const [deal, profile, investments] = await Promise.all([
    Deal.findById(dealId).lean(),
    LoanServicing.findOne({ deal: dealId }),
    Investment.find({
      deal: dealId,
      status: { $in: ["confirmed", "simulated"] },
    })
      .populate("investor", "name email")
      .lean(),
  ]);

  if (!deal) {
    const err = new Error("Deal not found");
    err.statusCode = 404;
    err.code = "DEAL_NOT_FOUND";
    throw err;
  }

  if (!profile) {
    const err = new Error("Loan servicing profile not found");
    err.statusCode = 404;
    err.code = "SERVICING_NOT_FOUND";
    throw err;
  }

  const eligibleItems = getEligibleInstallments(profile, installmentIds);
  if (eligibleItems.length === 0) {
    const err = new Error(
      "No undistributed repayment funds are available for the selected installments"
    );
    err.statusCode = 409;
    err.code = "NOTHING_TO_DISTRIBUTE";
    throw err;
  }

  const grossAmountUsd = Number(
    eligibleItems.reduce((sum, item) => sum + getUndistributedAmount(item), 0).toFixed(2)
  );
  const resolvedFeePercent =
    feePercent !== undefined && feePercent !== null
      ? Number(feePercent)
      : Number(profile.servicingFeePercent ?? getDefaultServicingFeePercent());

  const calculation = calculateProRataDistribution({
    investments,
    grossAmountUsd,
    feePercent: resolvedFeePercent,
    currency,
    exchangeRate: getUsdToInrRate(),
  });

  if (calculation.recipients.length === 0) {
    const err = new Error("No eligible investors found on this deal to distribute to");
    err.statusCode = 409;
    err.code = "NO_INVESTORS";
    throw err;
  }

  const batchId = `DIST-${Date.now().toString(36).toUpperCase()}-${crypto
    .randomBytes(2)
    .toString("hex")
    .toUpperCase()}`;
  const installmentNumbers = eligibleItems.map((i) => i.installmentNumber);
  const installmentObjectIds = eligibleItems.map((i) => i._id);
  const config = getPublicPaymentConfig();
  const provider = config.isLive ? "razorpay" : "razorpay_sandbox";
  const now = new Date();
  const actorName = actor?.name || (isAuto ? "Auto-Distribution Engine" : "Admin");
  const labelNums =
    installmentNumbers.length === 1
      ? `#${installmentNumbers[0]}`
      : `#${installmentNumbers.join(", #")}`;

  const createdTransactions = [];
  for (const recipient of calculation.recipients) {
    if (recipient.netShareUsd <= 0) continue;

    const receipt = `POUT-${batchId.slice(-8)}-${crypto
      .randomBytes(2)
      .toString("hex")
      .toUpperCase()}`;
    const payoutRef = `pout_${provider === "razorpay" ? "live" : "sbx"}_${crypto
      .randomBytes(5)
      .toString("hex")}`;

    const tx = await PaymentTransaction.create({
      user: recipient.investorId,
      role: "investor",
      type: "payout",
      provider,
      status: "captured",
      amount: recipient.payoutAmount,
      amountSubunits: recipient.payoutAmountSubunits,
      currency: recipient.payoutCurrency,
      dealAmount: recipient.netShareUsd,
      dealCurrency: "USD",
      exchangeRate: recipient.exchangeRate,
      deal: deal._id,
      loanServicing: profile._id,
      installmentNumber: installmentNumbers[0],
      repaymentItemIds: installmentObjectIds,
      distributionBatchId: batchId,
      grossShareAmount: recipient.grossShareUsd,
      platformFeePercent: calculation.feePercent,
      platformFeeAmount: recipient.feeShareUsd,
      ownershipPercent: recipient.ownershipPercent,
      receipt,
      razorpayOrderId: payoutRef,
      razorpayPaymentId: payoutRef,
      method: isAuto ? "auto_pro_rata_payout" : "razorpayx_pro_rata_payout",
      description: `Pro-rata payout for ${deal.dealCode} installment(s) ${labelNums}`,
      note:
        note ||
        `${recipient.ownershipPercent.toFixed(2)}% share after ${calculation.feePercent}% servicing fee`,
      verifiedAt: now,
      capturedAt: now,
      processedBy: actor?._id || null,
      metadata: {
        dealCode: deal.dealCode,
        dealTitle: deal.title,
        investorName: recipient.name,
        installmentNumbers,
        autoDistributed: Boolean(isAuto),
      },
    });
    createdTransactions.push(tx);
  }

  // Mark selected installments distributed so they can NEVER be double-paid
  let remainingFeeCents = toCents(calculation.platformFeeUsd);
  eligibleItems.forEach((item, idx) => {
    const subdoc = profile.repaymentSchedule.id(item._id);
    if (!subdoc) return;
    const chunkUsd = getUndistributedAmount(subdoc);
    const chunkFeeCents =
      idx === eligibleItems.length - 1
        ? remainingFeeCents
        : Math.round((toCents(chunkUsd) * calculation.feePercent) / 100);
    remainingFeeCents = Math.max(0, remainingFeeCents - chunkFeeCents);

    subdoc.distributedAmount = Number(
      (Number(subdoc.distributedAmount || 0) + chunkUsd).toFixed(2)
    );
    subdoc.platformFeeTotal = Number(
      (Number(subdoc.platformFeeTotal || 0) + fromCents(chunkFeeCents)).toFixed(2)
    );
    subdoc.distributionStatus =
      subdoc.distributedAmount + 0.01 >= Number(subdoc.expectedTotal || 0)
        ? "distributed"
        : "partial";
    subdoc.distributedAt = now;
    subdoc.distributedByName = actorName;
    subdoc.distributionBatchId = batchId;
  });

  profile.investorUpdates.unshift({
    eventType: "monitoring_completed",
    statusBadge: "on_track",
    title: `Repayment distributed — Installment(s) ${labelNums}`,
    summary: `$${calculation.netDistributableUsd.toLocaleString()} net distributed pro-rata across ${calculation.recipients.length} investor(s) from $${calculation.grossAmountUsd.toLocaleString()} collected (${calculation.feePercent}% servicing fee = $${calculation.platformFeeUsd.toLocaleString()}).`,
    actionsTaken: [
      `Batch ${batchId} settled (${isAuto ? "Auto-Distribute mode" : "Admin approved"}).`,
      `${createdTransactions.length} investor payout receipt(s) recorded.`,
    ],
    nextUpdate: "Next scheduled installment",
    published: true,
    publishedBy: actor?._id || null,
    publishedByName: actorName,
    publishedAt: now,
  });

  profile.lastMonitoredAt = now;
  profile.lastMonitoredByName = actorName;
  await profile.save();

  if (actor?._id) {
    await AuditEvent.create({
      eventType: "REPAYMENT_DISTRIBUTED",
      entityType: "LoanServicing",
      entityId: profile._id,
      deal: deal._id,
      actor: actor._id,
      actorRole: actor.role || "admin",
      actorEmail: actor.email || "",
      actorName,
      summary: `${isAuto ? "Auto-" : ""}Distributed $${calculation.netDistributableUsd.toLocaleString()} (gross $${calculation.grossAmountUsd.toLocaleString()}, fee $${calculation.platformFeeUsd.toLocaleString()}) to ${calculation.recipients.length} investor(s) for ${deal.dealCode} ${labelNums}`,
      metadata: {
        batchId,
        installmentNumbers,
        feePercent: calculation.feePercent,
        platformFeeUsd: calculation.platformFeeUsd,
        netDistributableUsd: calculation.netDistributableUsd,
        recipientsCount: calculation.recipients.length,
        isAuto: Boolean(isAuto),
      },
    });
  }

  return {
    batchId,
    installmentNumbers,
    ...calculation,
    payoutsCount: createdTransactions.length,
    transactions: createdTransactions,
  };
}
