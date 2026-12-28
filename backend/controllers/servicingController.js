import AuditEvent from "../models/AuditEvent.js";
import Deal from "../models/Deal.js";
import DealDocument from "../models/DealDocument.js";
import LoanServicing from "../models/LoanServicing.js";
import User from "../models/User.js";
import { escapeRegex, formatZodErrors, isValidObjectId } from "../utils/validation.js";
import {
  addMonths,
  collateralItemSchema,
  communicationSchema,
  covenantItemSchema,
  createAlertSchema,
  createServicingProfileSchema,
  deriveLoanIdFromDealCode,
  evaluateAndSyncAlerts,
  generateRepaymentSchedule,
  investorUpdateSchema,
  onChainAuditRefSchema,
  performanceReportSchema,
  recomputeLoanMetrics,
  reviewServicingDocumentSchema,
  servicingDocumentSchema,
  servicingQuerySchema,
  updateAlertSchema,
  updateLoanStatusSchema,
  updateRepaymentItemSchema,
} from "../utils/servicingValidation.js";

function actorSnapshot(user) {
  return {
    id: user._id,
    name: user.name || "Servicing Officer",
    email: user.email || "",
    role: user.role || "admin",
  };
}

async function logServicingEvent({
  eventType,
  entityType = "LoanServicing",
  entityId,
  dealId,
  actor,
  summary,
  metadata = {},
}) {
  return AuditEvent.create({
    eventType,
    entityType,
    entityId,
    deal: dealId,
    tokenSeries: null,
    actor: actor.id,
    actorRole: actor.role,
    actorEmail: actor.email,
    actorName: actor.name,
    summary: String(summary).slice(0, 300),
    metadata,
  });
}

function sendValidationError(res, zodError, fallbackMessage = "Validation failed") {
  const errors = formatZodErrors(zodError);
  return res.status(400).json({
    success: false,
    code: "VALIDATION_ERROR",
    message: Object.values(errors)[0] || fallbackMessage,
    errors,
  });
}

function defaultAssetTypeForDeal(assetType) {
  if (assetType === "residential" || assetType === "multifamily") {
    return "residential_property";
  }
  if (assetType === "commercial" || assetType === "industrial") {
    return "commercial_property";
  }
  return "business_asset";
}

function buildDefaultCovenants(startDate) {
  return [
    {
      name: "Insurance validity",
      category: "insurance",
      threshold: "Active policy",
      currentValue: "Policy on file",
      dueDate: addMonths(startDate, 12),
      status: "compliant",
      notes: "Maintain active hazard and liability insurance on secured collateral.",
      lastCheckedByName: "System baseline",
      lastCheckedAt: new Date(),
    },
    {
      name: "Quarterly financial report",
      category: "reporting",
      threshold: "Quarterly submission",
      currentValue: "Pending first quarter",
      dueDate: addMonths(startDate, 3),
      status: "pending",
      notes: "Submit quarterly income statement, balance sheet, and occupancy summary.",
      lastCheckedByName: "System baseline",
      lastCheckedAt: new Date(),
    },
    {
      name: "Minimum DSCR",
      category: "financial",
      threshold: ">= 1.25x",
      currentValue: "Baseline pending review",
      dueDate: addMonths(startDate, 3),
      status: "compliant",
      notes: "Maintain minimum debt-service coverage ratio per loan agreement.",
      lastCheckedByName: "System baseline",
      lastCheckedAt: new Date(),
    },
    {
      name: "Collateral inspection",
      category: "collateral",
      threshold: "Semi-annual review",
      currentValue: "Scheduled",
      dueDate: addMonths(startDate, 6),
      status: "due",
      notes: "Inspect physical condition and verify absence of unapproved liens.",
      lastCheckedByName: "System baseline",
      lastCheckedAt: new Date(),
    },
  ];
}

async function generateUniqueLoanId(preferred, dealCode) {
  const base = preferred || deriveLoanIdFromDealCode(dealCode);
  const exists = await LoanServicing.exists({ loanId: base });
  if (!exists) return base;

  for (let i = 2; i < 50; i += 1) {
    const candidate = `${base}-${i}`;
    const taken = await LoanServicing.exists({ loanId: candidate });
    if (!taken) return candidate;
  }
  return `ACC-${Date.now().toString().slice(-6)}`;
}

export async function autoEnrollFundedDeal(deal, actor = null) {
  if (!deal || deal.status !== "funded") return null;
  const existing = await LoanServicing.findOne({ deal: deal._id });
  if (existing) return existing;

  const fallbackActor =
    actor && actor._id
      ? {
          id: actor._id,
          name: actor.name || "System Auto-Enrollment",
          email: actor.email || "",
          role: actor.role || "admin",
        }
      : {
          id: deal.approvedBy || deal.borrowerUser || deal._id,
          name: "System Auto-Enrollment",
          email: "",
          role: "admin",
        };

  try {
    return await createProfileForDeal(deal, fallbackActor, {
      startDate: new Date(),
      summaryNotes: "Automatically enrolled in Loan Servicing upon reaching 100% funded.",
    });
  } catch (err) {
    if (err.code === 11000) {
      return LoanServicing.findOne({ deal: deal._id });
    }
    throw err;
  }
}

async function createProfileForDeal(deal, actor, overrides = {}) {
  const principalAmount = Number(deal.fundedAmount > 0 ? deal.fundedAmount : deal.targetAmount);
  const startDate = overrides.startDate ? new Date(overrides.startDate) : new Date(deal.approvedAt || deal.createdAt || Date.now());
  const durationMonths = Math.max(1, Number(deal.durationMonths || 12));
  const maturityDate = addMonths(startDate, durationMonths);
  const repaymentStructure = overrides.repaymentStructure || "interest_only_bullet";
  const loanId = await generateUniqueLoanId(overrides.loanId, deal.dealCode);

  const schedule = generateRepaymentSchedule({
    principalAmount,
    interestRate: Number(deal.targetAPY || 0),
    durationMonths,
    startDate,
    structure: repaymentStructure,
  });

  const estimatedCollateralValue =
    deal.LTV > 0 ? Math.round((principalAmount / (deal.LTV / 100)) / 100) * 100 : principalAmount;

  const profile = new LoanServicing({
    loanId,
    deal: deal._id,
    borrowerName: deal.borrowerName,
    dealName: deal.title,
    principalAmount,
    outstandingAmount: principalAmount,
    interestRate: Number(deal.targetAPY || 0),
    durationMonths,
    repaymentStructure,
    startDate,
    maturityDate,
    loanStatus: "active",
    summaryNotes: overrides.summaryNotes || "Loan servicing profile initialized after funding.",
    assignedOfficer: actor.id,
    assignedOfficerName: actor.name,
    assignedOfficerEmail: actor.email,
    repaymentSchedule: schedule,
    collaterals: [
      {
        assetName: deal.title,
        assetType: defaultAssetTypeForDeal(deal.assetType),
        description: deal.location ? `Collateral located at ${deal.location}` : "",
        latestValuation: estimatedCollateralValue,
        previousValuation: estimatedCollateralValue,
        valuationDate: startDate,
        insuranceProvider: "",
        insuranceStatus: "valid",
        insuranceExpiryDate: addMonths(startDate, 12),
        conditionStatus: "good",
        lastInspectionDate: startDate,
        lienStatus: "perfected",
        ownershipNotes: `Secured by ${deal.borrowerName}`,
        updatedByName: actor.name,
        updatedAt: new Date(),
      },
    ],
    covenants: buildDefaultCovenants(startDate),
    investorUpdates: [
      {
        eventType: "monitoring_completed",
        statusBadge: "on_track",
        title: "Loan servicing initiated",
        summary: `Loan ${loanId} has transitioned into active post-funding servicing. Repayment schedule, collateral baseline, and covenant tracking are now live.`,
        actionsTaken: [
          "Repayment monitoring schedule established.",
          "Collateral and insurance baseline logged.",
          "Ongoing covenant tracking activated.",
        ],
        nextUpdate: "After first scheduled reporting period",
        published: true,
        publishedBy: actor.id,
        publishedByName: actor.name,
        publishedAt: new Date(),
      },
    ],
    lastMonitoredAt: new Date(),
    lastMonitoredByName: actor.name,
  });

  recomputeLoanMetrics(profile);
  evaluateAndSyncAlerts(profile);
  await profile.save();

  await logServicingEvent({
    eventType: "LOAN_SERVICING_CREATED",
    entityId: profile._id,
    dealId: deal._id,
    actor,
    summary: `Servicing profile ${profile.loanId} created for funded deal ${deal.dealCode}`,
    metadata: {
      loanId: profile.loanId,
      principalAmount: profile.principalAmount,
      repaymentStructure: profile.repaymentStructure,
    },
  });

  return profile;
}

async function ensureProfileByDealId(dealId, actor) {
  if (!isValidObjectId(dealId)) {
    const err = new Error("Invalid deal identifier");
    err.statusCode = 400;
    err.code = "INVALID_ID";
    throw err;
  }

  let profile = await LoanServicing.findOne({ deal: dealId });
  if (profile) return { profile, deal: await Deal.findById(dealId).lean(), created: false };

  const deal = await Deal.findById(dealId).lean();
  if (!deal) {
    const err = new Error("Deal not found");
    err.statusCode = 404;
    err.code = "DEAL_NOT_FOUND";
    throw err;
  }

  if (!["funded", "closed"].includes(deal.status)) {
    const err = new Error(
      `Only funded loans can enter active loan servicing (current status: ${deal.status})`
    );
    err.statusCode = 409;
    err.code = "DEAL_NOT_FUNDED";
    throw err;
  }

  profile = await createProfileForDeal(deal, actor);
  return { profile, deal, created: true };
}

function summarizeLoanRow(profile) {
  const alerts = profile.alerts || [];
  const openAlerts = alerts.filter((a) => !["resolved", "dismissed"].includes(a.status));
  const criticalAlerts = openAlerts.filter((a) => a.severity === "critical").length;
  const violatedCovenants = (profile.covenants || []).filter((c) => c.status === "violated").length;
  const overdueInstallments = (profile.repaymentSchedule || []).filter(
    (item) => item.status === "overdue"
  ).length;

  return {
    _id: profile._id,
    loanId: profile.loanId,
    dealId: profile.deal,
    borrowerName: profile.borrowerName,
    dealName: profile.dealName,
    principalAmount: profile.principalAmount,
    outstandingAmount: profile.outstandingAmount,
    interestRate: profile.interestRate,
    durationMonths: profile.durationMonths,
    nextPaymentDate: profile.nextPaymentDate,
    loanStatus: profile.loanStatus,
    repaymentStructure: profile.repaymentStructure,
    assignedOfficerName: profile.assignedOfficerName || "",
    openAlertsCount: openAlerts.length,
    criticalAlertsCount: criticalAlerts,
    violatedCovenantsCount: violatedCovenants,
    overdueInstallmentsCount: overdueInstallments,
    lastMonitoredAt: profile.lastMonitoredAt,
    updatedAt: profile.updatedAt,
  };
}

function serializeDocumentForServicing(doc) {
  return {
    _id: doc._id,
    deal: doc.deal,
    title: doc.title,
    category: doc.category,
    description: doc.description || "",
    fileName: doc.fileName,
    fileType: doc.fileType || "PDF",
    fileSize: Number(doc.fileSize || 0),
    visibility: doc.visibility,
    isPublished: Boolean(doc.isPublished),
    version: Number(doc.version || 1),
    verificationStatus: doc.verificationStatus || "pending_review",
    adminComments: doc.adminComments || "",
    submittedByName: doc.submittedByName || "",
    submittedByRole: doc.submittedByRole || "",
    servicingStage: Boolean(doc.servicingStage),
    documentHash: doc.documentHash || "",
    reviewedByName: doc.reviewedByName || "",
    reviewedByEmail: doc.reviewedByEmail || "",
    reviewedAt: doc.reviewedAt || null,
    uploadDate: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

async function resolveOfficer(officerId) {
  if (!officerId) return { id: null, name: "", email: "" };
  if (!isValidObjectId(officerId)) return null;
  const user = await User.findById(officerId, "name email role").lean();
  if (!user || user.role !== "admin") return null;
  return { id: user._id, name: user.name, email: user.email };
}

function appendInvestorUpdate(profile, actor, payload) {
  profile.investorUpdates.unshift({
    eventType: payload.eventType || "general_update",
    statusBadge: payload.statusBadge || "update",
    title: payload.title,
    summary: payload.summary,
    actionsTaken: Array.isArray(payload.actionsTaken) ? payload.actionsTaken : [],
    nextUpdate: payload.nextUpdate || "",
    published: payload.published !== false,
    publishedBy: actor.id,
    publishedByName: actor.name,
    publishedAt: new Date(),
  });
}

// ===========================
// A — LOAN OVERVIEW (LIST)
// ===========================

export const getAdminServicingLoans = async (req, res, next) => {
  try {
    const parsed = servicingQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return sendValidationError(res, parsed.error, "Invalid servicing query");
    }

    const { status, q } = parsed.data;
    const actor = actorSnapshot(req.user);

    // Ensure every funded deal automatically has a LoanServicing profile
    const fundedDeals = await Deal.find({ status: "funded" }).lean();
    if (fundedDeals.length > 0) {
      const existingProfiles = await LoanServicing.find(
        { deal: { $in: fundedDeals.map((d) => d._id) } },
        "deal"
      ).lean();
      const enrolledDealIds = new Set(existingProfiles.map((p) => String(p.deal)));

      for (const deal of fundedDeals) {
        if (!enrolledDealIds.has(String(deal._id))) {
          await createProfileForDeal(deal, actor);
        }
      }
    }

    const allProfiles = await LoanServicing.find().sort({ updatedAt: -1 }).lean();

    const counts = {
      all: allProfiles.length,
      active: 0,
      attention_required: 0,
      delinquent: 0,
      restructured: 0,
      matured: 0,
      closed: 0,
    };

    let totalPrincipal = 0;
    let totalOutstanding = 0;
    let totalOpenAlerts = 0;
    let totalViolatedCovenants = 0;

    for (const p of allProfiles) {
      if (counts[p.loanStatus] !== undefined) counts[p.loanStatus] += 1;
      totalPrincipal += Number(p.principalAmount || 0);
      totalOutstanding += Number(p.outstandingAmount || 0);
      totalOpenAlerts += (p.alerts || []).filter(
        (a) => !["resolved", "dismissed"].includes(a.status)
      ).length;
      totalViolatedCovenants += (p.covenants || []).filter(
        (c) => c.status === "violated"
      ).length;
    }

    const queryRegex = q ? new RegExp(escapeRegex(q), "i") : null;
    const filtered = allProfiles
      .filter((p) => {
        if (status !== "all" && p.loanStatus !== status) return false;
        if (!queryRegex) return true;
        return [p.loanId, p.borrowerName, p.dealName, p.assignedOfficerName].some((val) =>
          queryRegex.test(String(val || ""))
        );
      })
      .map(summarizeLoanRow);

    return res.status(200).json({
      success: true,
      loans: filtered,
      counts,
      summary: {
        totalLoans: allProfiles.length,
        totalPrincipal: Math.round(totalPrincipal * 100) / 100,
        totalOutstanding: Math.round(totalOutstanding * 100) / 100,
        totalOpenAlerts,
        totalViolatedCovenants,
      },
      architectureBoundary: {
        loanServicing:
          "Monitoring the ongoing health, covenants, collateral, documents, alerts, and borrower communications of funded loans.",
        repaymentManagement:
          "Recording, reconciling, and processing actual payment collections and investor distributions.",
        defaultAndRecovery:
          "Handling contractual defaults, restructuring, enforcement, and recovery.",
      },
    });
  } catch (error) {
    return next(error);
  }
};

// ===========================
// FULL SERVICING PROFILE
// ===========================

export const getAdminServicingLoanDetail = async (req, res, next) => {
  try {
    const { dealId } = req.params;
    const actor = actorSnapshot(req.user);

    const { profile, deal } = await ensureProfileByDealId(dealId, actor);

    const newAlerts = evaluateAndSyncAlerts(profile);
    if (newAlerts.length > 0) {
      await profile.save();
      for (const title of newAlerts) {
        await logServicingEvent({
          eventType: "SERVICING_ALERT_CREATED",
          entityId: profile._id,
          dealId: deal._id,
          actor,
          summary: `Automated alert triggered: ${title}`,
          metadata: { autoGenerated: true, loanId: profile.loanId },
        });
      }
    }

    const [docs, activityLog, officers] = await Promise.all([
      DealDocument.find({ deal: deal._id }).sort({ createdAt: -1 }).lean(),
      AuditEvent.find({
        deal: deal._id,
        entityType: { $in: ["LoanServicing", "DealDocument"] },
      })
        .sort({ createdAt: -1 })
        .limit(100)
        .lean(),
      User.find({ role: "admin" }, "name email").sort({ name: 1 }).lean(),
    ]);

    return res.status(200).json({
      success: true,
      loan: profile,
      deal: {
        _id: deal._id,
        dealCode: deal.dealCode,
        title: deal.title,
        borrowerName: deal.borrowerName,
        assetType: deal.assetType,
        location: deal.location,
        status: deal.status,
        targetAPY: deal.targetAPY,
        durationMonths: deal.durationMonths,
        targetAmount: deal.targetAmount,
        fundedAmount: deal.fundedAmount,
        LTV: deal.LTV,
      },
      documents: docs.map(serializeDocumentForServicing),
      activityLog,
      officers,
    });
  } catch (error) {
    return next(error);
  }
};

export const initializeAdminServicingProfile = async (req, res, next) => {
  try {
    const { dealId } = req.params;
    if (!isValidObjectId(dealId)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_ID",
        message: "Invalid deal identifier",
      });
    }

    const parsed = createServicingProfileSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return sendValidationError(res, parsed.error, "Invalid servicing profile configuration");
    }

    const deal = await Deal.findById(dealId).lean();
    if (!deal) {
      return res.status(404).json({
        success: false,
        code: "DEAL_NOT_FOUND",
        message: "Deal not found",
      });
    }

    if (!["funded", "closed"].includes(deal.status)) {
      return res.status(409).json({
        success: false,
        code: "DEAL_NOT_FUNDED",
        message: "Only funded or closed deals can be initialized for loan servicing",
      });
    }

    const existing = await LoanServicing.findOne({ deal: dealId });
    if (existing) {
      return res.status(409).json({
        success: false,
        code: "ALREADY_EXISTS",
        message: `Servicing profile ${existing.loanId} already exists for this deal`,
        loan: existing,
      });
    }

    const profile = await createProfileForDeal(deal, actorSnapshot(req.user), parsed.data);
    return res.status(201).json({
      success: true,
      message: `Servicing profile ${profile.loanId} initialized`,
      loan: profile,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        code: "DUPLICATE_LOAN_ID",
        message: "A servicing profile with this Loan ID already exists",
      });
    }
    return next(error);
  }
};

export const updateAdminServicingStatus = async (req, res, next) => {
  try {
    const { dealId } = req.params;
    const parsed = updateLoanStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendValidationError(res, parsed.error, "Invalid loan status update");
    }

    const actor = actorSnapshot(req.user);
    const { profile, deal } = await ensureProfileByDealId(dealId, actor);
    const previousStatus = profile.loanStatus;

    profile.loanStatus = parsed.data.loanStatus;
    if (parsed.data.summaryNotes !== undefined) {
      profile.summaryNotes = parsed.data.summaryNotes;
    }

    if (parsed.data.assignedOfficerId !== undefined) {
      const officer = await resolveOfficer(parsed.data.assignedOfficerId);
      if (parsed.data.assignedOfficerId && !officer) {
        return res.status(400).json({
          success: false,
          code: "INVALID_OFFICER",
          message: "Assigned officer must be a valid administrator account",
        });
      }
      profile.assignedOfficer = officer ? officer.id : null;
      profile.assignedOfficerName = officer ? officer.name : "";
      profile.assignedOfficerEmail = officer ? officer.email : "";
    }

    profile.lastMonitoredAt = new Date();
    profile.lastMonitoredByName = actor.name;

    if (parsed.data.publishInvestorUpdate) {
      const badgeMap = {
        active: "on_track",
        attention_required: "attention_required",
        delinquent: "critical",
        restructured: "recovery",
        matured: "update",
        closed: "on_track",
      };
      appendInvestorUpdate(profile, actor, {
        eventType:
          parsed.data.loanStatus === "restructured"
            ? "recovery_initiated"
            : "monitoring_completed",
        statusBadge: badgeMap[parsed.data.loanStatus] || "update",
        title: `Loan status updated: ${parsed.data.loanStatus.replace(/_/g, " ")}`,
        summary:
          parsed.data.investorSummary ||
          `The servicing team updated the monitoring status of ${profile.dealName} (${profile.loanId}) to ${parsed.data.loanStatus.replace(/_/g, " ")}.`,
        actionsTaken: ["Servicing review completed.", "Loan monitoring status updated."],
        nextUpdate: "Following next scheduled review",
      });
    }

    await profile.save();

    await logServicingEvent({
      eventType: "LOAN_SERVICING_STATUS_CHANGED",
      entityId: profile._id,
      dealId: deal._id,
      actor,
      summary: `Loan ${profile.loanId} status changed from ${previousStatus} to ${profile.loanStatus}`,
      metadata: {
        previousStatus,
        newStatus: profile.loanStatus,
        loanId: profile.loanId,
      },
    });

    return res.status(200).json({
      success: true,
      message: `Loan status updated to ${profile.loanStatus.replace(/_/g, " ")}`,
      loan: profile,
    });
  } catch (error) {
    return next(error);
  }
};

// ===========================
// B — REPAYMENT SCHEDULE MONITORING
// ===========================

export const updateAdminRepaymentItem = async (req, res, next) => {
  try {
    const { dealId, itemId } = req.params;
    const parsed = updateRepaymentItemSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendValidationError(res, parsed.error, "Invalid repayment update");
    }

    const actor = actorSnapshot(req.user);
    const { profile, deal } = await ensureProfileByDealId(dealId, actor);

    const item = profile.repaymentSchedule.id(itemId);
    if (!item) {
      return res.status(404).json({
        success: false,
        code: "INSTALLMENT_NOT_FOUND",
        message: "Repayment schedule installment not found",
      });
    }

    const previousStatus = item.status;
    item.status = parsed.data.status;
    if (parsed.data.actualReceived !== undefined) {
      item.actualReceived = parsed.data.actualReceived;
    } else if (parsed.data.status === "paid" && Number(item.actualReceived || 0) === 0) {
      item.actualReceived = item.expectedTotal;
    }

    if (parsed.data.paymentDate !== undefined) {
      item.paymentDate = parsed.data.paymentDate;
    } else if (
      ["paid", "partially_paid"].includes(parsed.data.status) &&
      !item.paymentDate
    ) {
      item.paymentDate = new Date();
    }

    item.verificationNote = parsed.data.verificationNote;
    item.referenceCode = parsed.data.referenceCode;
    item.onChainRef = parsed.data.onChainRef;
    item.verifiedBy = actor.id;
    item.verifiedByName = actor.name;
    item.verifiedAt = new Date();

    recomputeLoanMetrics(profile);
    profile.lastMonitoredAt = new Date();
    profile.lastMonitoredByName = actor.name;

    // Auto-resolve overdue/approaching alert for this installment when paid
    if (item.status === "paid") {
      for (const alert of profile.alerts) {
        if (
          !["resolved", "dismissed"].includes(alert.status) &&
          (alert.dedupeKey === `payment_overdue:${item.installmentNumber}` ||
            alert.dedupeKey === `payment_approaching:${item.installmentNumber}`)
        ) {
          alert.status = "resolved";
          alert.resolvedAt = new Date();
          alert.resolvedByName = actor.name;
          alert.resolutionNotes = `Resolved automatically after installment #${item.installmentNumber} verified as paid.`;
        }
      }
    }

    evaluateAndSyncAlerts(profile);

    if (parsed.data.onChainRef) {
      profile.onChainAuditRefs.unshift({
        label: `Installment #${item.installmentNumber} settlement ref`,
        eventType: "payment_verification_ref",
        network: "Demo Registry (Illustrative)",
        txHash: parsed.data.onChainRef,
        note: `Off-chain payment status: ${item.status} ($${item.actualReceived})`,
        recordedByName: actor.name,
        recordedAt: new Date(),
      });
    }

    if (parsed.data.publishToInvestors) {
      const isIssue = ["overdue", "partially_paid", "disputed"].includes(item.status);
      appendInvestorUpdate(profile, actor, {
        eventType: isIssue ? "repayment_issue" : "monitoring_completed",
        statusBadge:
          item.status === "overdue"
            ? "critical"
            : isIssue
              ? "attention_required"
              : "on_track",
        title: `Installment #${item.installmentNumber}: ${item.status.replace(/_/g, " ")}`,
        summary: isIssue
          ? `Installment #${item.installmentNumber} is marked ${item.status.replace(/_/g, " ")}. Actual verified amount: $${Number(item.actualReceived).toLocaleString()} of $${Number(item.expectedTotal).toLocaleString()} expected.`
          : `Installment #${item.installmentNumber} ($${Number(item.actualReceived).toLocaleString()}) has been verified by the servicing team. Remaining principal: $${Number(profile.outstandingAmount).toLocaleString()}.`,
        actionsTaken: [
          `Installment #${item.installmentNumber} reviewed (${previousStatus} → ${item.status}).`,
          ...(item.referenceCode ? [`Reference code logged: ${item.referenceCode}.`] : []),
        ],
        nextUpdate: profile.nextPaymentDate
          ? "At next scheduled installment"
          : "Upon maturity close-out",
      });
    }

    await profile.save();

    await logServicingEvent({
      eventType: "REPAYMENT_ITEM_VERIFIED",
      entityId: profile._id,
      dealId: deal._id,
      actor,
      summary: `Installment #${item.installmentNumber} marked ${item.status} ($${Number(item.actualReceived).toLocaleString()} received)`,
      metadata: {
        installmentNumber: item.installmentNumber,
        previousStatus,
        status: item.status,
        actualReceived: item.actualReceived,
        expectedTotal: item.expectedTotal,
        referenceCode: item.referenceCode,
      },
    });

    return res.status(200).json({
      success: true,
      message: `Installment #${item.installmentNumber} updated to ${item.status.replace(/_/g, " ")}`,
      loan: profile,
    });
  } catch (error) {
    return next(error);
  }
};

// ===========================
// C — BORROWER PERFORMANCE MONITORING
// ===========================

export const addAdminPerformanceReport = async (req, res, next) => {
  try {
    const { dealId } = req.params;
    const parsed = performanceReportSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendValidationError(res, parsed.error, "Invalid performance report");
    }

    const actor = actorSnapshot(req.user);
    const { profile, deal } = await ensureProfileByDealId(dealId, actor);

    const validDocIds = (parsed.data.supportingDocumentIds || []).filter((id) =>
      isValidObjectId(id)
    );

    profile.performanceReports.unshift({
      reportingPeriod: parsed.data.reportingPeriod,
      status: parsed.data.status,
      projectProgress: parsed.data.projectProgress,
      revenueSummary: parsed.data.revenueSummary,
      cashFlowStatus: parsed.data.cashFlowStatus,
      financialObligationsStatus: parsed.data.financialObligationsStatus,
      observation: parsed.data.observation,
      issuesIdentified: parsed.data.issuesIdentified,
      supportingDocumentIds: validDocIds,
      recordedBy: actor.id,
      recordedByName: actor.name,
      recordedByEmail: actor.email,
      recordedAt: new Date(),
      publishedToInvestors: Boolean(parsed.data.publishToInvestors),
    });

    if (
      (parsed.data.status === "requires_attention" || parsed.data.status === "critical") &&
      profile.loanStatus === "active"
    ) {
      profile.loanStatus = "attention_required";
    }

    evaluateAndSyncAlerts(profile);

    if (parsed.data.publishToInvestors) {
      const badgeMap = {
        on_track: "on_track",
        watch: "update",
        requires_attention: "attention_required",
        critical: "critical",
      };
      appendInvestorUpdate(profile, actor, {
        eventType: "monitoring_completed",
        statusBadge: badgeMap[parsed.data.status] || "update",
        title: `Borrower performance update (${parsed.data.reportingPeriod})`,
        summary: parsed.data.observation,
        actionsTaken: [
          "Financial performance reviewed.",
          ...(parsed.data.issuesIdentified
            ? ["Identified concerns logged for ongoing monitoring."]
            : ["Performance metrics recorded against expectations."]),
        ],
        nextUpdate: parsed.data.investorNextUpdate || "Next reporting cycle",
      });
    }

    profile.lastMonitoredAt = new Date();
    profile.lastMonitoredByName = actor.name;
    await profile.save();

    await logServicingEvent({
      eventType: "PERFORMANCE_REPORT_ADDED",
      entityId: profile._id,
      dealId: deal._id,
      actor,
      summary: `Borrower performance report recorded for ${parsed.data.reportingPeriod} (${parsed.data.status.replace(/_/g, " ")})`,
      metadata: {
        reportingPeriod: parsed.data.reportingPeriod,
        status: parsed.data.status,
        publishedToInvestors: Boolean(parsed.data.publishToInvestors),
      },
    });

    return res.status(201).json({
      success: true,
      message: "Borrower performance observation saved",
      loan: profile,
    });
  } catch (error) {
    return next(error);
  }
};

// ===========================
// D — COLLATERAL & COVENANT MONITORING
// ===========================

export const addAdminCollateral = async (req, res, next) => {
  try {
    const { dealId } = req.params;
    const parsed = collateralItemSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendValidationError(res, parsed.error, "Invalid collateral record");
    }

    const actor = actorSnapshot(req.user);
    const { profile, deal } = await ensureProfileByDealId(dealId, actor);

    profile.collaterals.push({
      assetName: parsed.data.assetName,
      assetType: parsed.data.assetType,
      description: parsed.data.description,
      latestValuation: parsed.data.latestValuation,
      previousValuation:
        parsed.data.previousValuation !== undefined
          ? parsed.data.previousValuation
          : parsed.data.latestValuation,
      valuationDate: parsed.data.valuationDate || new Date(),
      insuranceProvider: parsed.data.insuranceProvider,
      insuranceStatus: parsed.data.insuranceStatus,
      insuranceExpiryDate: parsed.data.insuranceExpiryDate || null,
      conditionStatus: parsed.data.conditionStatus,
      lastInspectionDate: parsed.data.lastInspectionDate || null,
      lienStatus: parsed.data.lienStatus,
      ownershipNotes: parsed.data.ownershipNotes,
      valueChangeNotes: parsed.data.valueChangeNotes,
      updatedByName: actor.name,
      updatedAt: new Date(),
    });

    evaluateAndSyncAlerts(profile);

    if (parsed.data.publishToInvestors) {
      appendInvestorUpdate(profile, actor, {
        eventType: "collateral_updated",
        statusBadge:
          parsed.data.insuranceStatus === "expired" ||
          parsed.data.conditionStatus === "impaired"
            ? "attention_required"
            : "update",
        title: `Collateral added: ${parsed.data.assetName}`,
        summary: `Updated collateral record for ${parsed.data.assetName} (valuation: $${Number(parsed.data.latestValuation).toLocaleString()}, insurance: ${parsed.data.insuranceStatus.replace(/_/g, " ")}).`,
        actionsTaken: ["Collateral asset logged in servicing profile."],
        nextUpdate: "Upon next valuation or inspection",
      });
    }

    await profile.save();

    await logServicingEvent({
      eventType: "COLLATERAL_UPDATED",
      entityId: profile._id,
      dealId: deal._id,
      actor,
      summary: `Collateral added: ${parsed.data.assetName}`,
      metadata: {
        assetName: parsed.data.assetName,
        latestValuation: parsed.data.latestValuation,
        insuranceStatus: parsed.data.insuranceStatus,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Collateral record added",
      loan: profile,
    });
  } catch (error) {
    return next(error);
  }
};

export const updateAdminCollateral = async (req, res, next) => {
  try {
    const { dealId, itemId } = req.params;
    const parsed = collateralItemSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendValidationError(res, parsed.error, "Invalid collateral update");
    }

    const actor = actorSnapshot(req.user);
    const { profile, deal } = await ensureProfileByDealId(dealId, actor);

    const col = profile.collaterals.id(itemId);
    if (!col) {
      return res.status(404).json({
        success: false,
        code: "COLLATERAL_NOT_FOUND",
        message: "Collateral record not found",
      });
    }

    const prevValuation =
      parsed.data.previousValuation !== undefined
        ? parsed.data.previousValuation
        : col.latestValuation;

    col.assetName = parsed.data.assetName;
    col.assetType = parsed.data.assetType;
    col.description = parsed.data.description;
    col.previousValuation = prevValuation;
    col.latestValuation = parsed.data.latestValuation;
    col.valuationDate = parsed.data.valuationDate ?? col.valuationDate;
    col.insuranceProvider = parsed.data.insuranceProvider;
    col.insuranceStatus = parsed.data.insuranceStatus;
    col.insuranceExpiryDate = parsed.data.insuranceExpiryDate ?? col.insuranceExpiryDate;
    col.conditionStatus = parsed.data.conditionStatus;
    col.lastInspectionDate = parsed.data.lastInspectionDate ?? col.lastInspectionDate;
    col.lienStatus = parsed.data.lienStatus;
    col.ownershipNotes = parsed.data.ownershipNotes;
    col.valueChangeNotes = parsed.data.valueChangeNotes;
    col.updatedByName = actor.name;
    col.updatedAt = new Date();

    evaluateAndSyncAlerts(profile);

    if (parsed.data.publishToInvestors) {
      const hasIssue =
        col.insuranceStatus !== "valid" ||
        col.conditionStatus === "impaired" ||
        col.lienStatus === "issue_identified";
      appendInvestorUpdate(profile, actor, {
        eventType: "collateral_updated",
        statusBadge: hasIssue ? "attention_required" : "update",
        title: `Collateral updated: ${col.assetName}`,
        summary: `Latest valuation: $${Number(col.latestValuation).toLocaleString()} (insurance: ${col.insuranceStatus.replace(/_/g, " ")}, condition: ${col.conditionStatus.replace(/_/g, " ")}).`,
        actionsTaken: ["Collateral monitoring record updated."],
        nextUpdate: "Upon next valuation or inspection",
      });
    }

    await profile.save();

    await logServicingEvent({
      eventType: "COLLATERAL_UPDATED",
      entityId: profile._id,
      dealId: deal._id,
      actor,
      summary: `Collateral updated: ${col.assetName} (valuation $${Number(col.latestValuation).toLocaleString()}, insurance ${col.insuranceStatus})`,
      metadata: {
        assetName: col.assetName,
        previousValuation: prevValuation,
        latestValuation: col.latestValuation,
        insuranceStatus: col.insuranceStatus,
        conditionStatus: col.conditionStatus,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Collateral monitoring record updated",
      loan: profile,
    });
  } catch (error) {
    return next(error);
  }
};

export const addAdminCovenant = async (req, res, next) => {
  try {
    const { dealId } = req.params;
    const parsed = covenantItemSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendValidationError(res, parsed.error, "Invalid covenant record");
    }

    const actor = actorSnapshot(req.user);
    const { profile, deal } = await ensureProfileByDealId(dealId, actor);

    profile.covenants.push({
      name: parsed.data.name,
      category: parsed.data.category,
      threshold: parsed.data.threshold,
      currentValue: parsed.data.currentValue,
      dueDate: parsed.data.dueDate || null,
      status: parsed.data.status,
      notes: parsed.data.notes,
      lastCheckedByName: actor.name,
      lastCheckedAt: new Date(),
    });

    // Note: covenant violation flags for review; does NOT automatically default the loan
    evaluateAndSyncAlerts(profile);

    if (parsed.data.publishToInvestors && parsed.data.status === "violated") {
      appendInvestorUpdate(profile, actor, {
        eventType: "covenant_issue",
        statusBadge: "attention_required",
        title: `Covenant under review: ${parsed.data.name}`,
        summary: `The servicing team flagged a covenant breach on "${parsed.data.name}" for contractual review. This does not automatically constitute a default.`,
        actionsTaken: ["Covenant violation flagged for servicing review."],
        nextUpdate: "After borrower clarification and agreement review",
      });
    }

    await profile.save();

    await logServicingEvent({
      eventType: "COVENANT_UPDATED",
      entityId: profile._id,
      dealId: deal._id,
      actor,
      summary: `Covenant added: ${parsed.data.name} (${parsed.data.status})`,
      metadata: { name: parsed.data.name, status: parsed.data.status },
    });

    return res.status(201).json({
      success: true,
      message: "Covenant added",
      loan: profile,
    });
  } catch (error) {
    return next(error);
  }
};

export const updateAdminCovenant = async (req, res, next) => {
  try {
    const { dealId, itemId } = req.params;
    const parsed = covenantItemSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendValidationError(res, parsed.error, "Invalid covenant update");
    }

    const actor = actorSnapshot(req.user);
    const { profile, deal } = await ensureProfileByDealId(dealId, actor);

    const cov = profile.covenants.id(itemId);
    if (!cov) {
      return res.status(404).json({
        success: false,
        code: "COVENANT_NOT_FOUND",
        message: "Covenant not found",
      });
    }

    const previousStatus = cov.status;
    cov.name = parsed.data.name;
    cov.category = parsed.data.category;
    cov.threshold = parsed.data.threshold;
    cov.currentValue = parsed.data.currentValue;
    cov.dueDate = parsed.data.dueDate !== undefined ? parsed.data.dueDate : cov.dueDate;
    cov.status = parsed.data.status;
    cov.notes = parsed.data.notes;
    cov.lastCheckedByName = actor.name;
    cov.lastCheckedAt = new Date();

    if (cov.status === "compliant") {
      for (const alert of profile.alerts) {
        if (
          !["resolved", "dismissed"].includes(alert.status) &&
          (alert.dedupeKey === `covenant_breach:${cov.name.toLowerCase()}` ||
            alert.dedupeKey === `missing_report:${cov.name.toLowerCase()}`)
        ) {
          alert.status = "resolved";
          alert.resolvedAt = new Date();
          alert.resolvedByName = actor.name;
          alert.resolutionNotes = `Resolved after covenant "${cov.name}" returned to compliant.`;
        }
      }
    }

    evaluateAndSyncAlerts(profile);

    if (parsed.data.publishToInvestors && cov.status === "violated") {
      appendInvestorUpdate(profile, actor, {
        eventType: "covenant_issue",
        statusBadge: "attention_required",
        title: `Covenant issue identified: ${cov.name}`,
        summary: `Covenant "${cov.name}" has been flagged for review (${cov.currentValue || "threshold not met"}). Consequences are governed by the loan agreement; the loan is not automatically in default.`,
        actionsTaken: ["Covenant review initiated by servicing team."],
        nextUpdate: "After contractual assessment",
      });
    }

    await profile.save();

    await logServicingEvent({
      eventType: "COVENANT_UPDATED",
      entityId: profile._id,
      dealId: deal._id,
      actor,
      summary: `Covenant "${cov.name}" updated (${previousStatus} → ${cov.status})`,
      metadata: {
        name: cov.name,
        previousStatus,
        status: cov.status,
        currentValue: cov.currentValue,
      },
    });

    return res.status(200).json({
      success: true,
      message: `Covenant updated to ${cov.status}`,
      loan: profile,
    });
  } catch (error) {
    return next(error);
  }
};

// ===========================
// E — FINANCIAL DOCUMENTS & REPORTS
// ===========================

export const addAdminServicingDocument = async (req, res, next) => {
  try {
    const { dealId } = req.params;
    const parsed = servicingDocumentSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendValidationError(res, parsed.error, "Invalid servicing document metadata");
    }

    const actor = actorSnapshot(req.user);
    const { profile, deal } = await ensureProfileByDealId(dealId, actor);

    const doc = await DealDocument.create({
      deal: deal._id,
      title: parsed.data.title,
      category: parsed.data.category,
      description: parsed.data.description,
      fileName: parsed.data.fileName,
      fileType: parsed.data.fileType,
      fileSize: parsed.data.fileSize,
      visibility: parsed.data.visibility,
      isPublished: parsed.data.isPublished,
      uploadedBy: actor.id,
      submittedByName: parsed.data.submittedByName || actor.name,
      submittedByRole: parsed.data.submittedByRole || "servicing_officer",
      servicingStage: true,
      documentHash: parsed.data.documentHash || "",
      verificationStatus: "pending_review",
    });

    await logServicingEvent({
      eventType: "SERVICING_DOCUMENT_UPLOADED",
      entityType: "DealDocument",
      entityId: doc._id,
      dealId: deal._id,
      actor,
      summary: `${doc.title} uploaded (${doc.category.replace(/_/g, " ")})`,
      metadata: {
        loanId: profile.loanId,
        category: doc.category,
        submittedByName: doc.submittedByName,
      },
    });

    if (doc.documentHash) {
      profile.onChainAuditRefs.unshift({
        label: `Document hash: ${doc.title}`,
        eventType: "document_hash",
        network: "Demo Registry (Illustrative)",
        txHash: doc.documentHash,
        note: `Category: ${doc.category}, File: ${doc.fileName}`,
        recordedByName: actor.name,
        recordedAt: new Date(),
      });
      await profile.save();
    }

    return res.status(201).json({
      success: true,
      message: "Servicing document metadata uploaded",
      document: serializeDocumentForServicing(doc),
    });
  } catch (error) {
    return next(error);
  }
};

export const reviewAdminServicingDocument = async (req, res, next) => {
  try {
    const { docId } = req.params;
    if (!isValidObjectId(docId)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_ID",
        message: "Invalid document identifier",
      });
    }

    const parsed = reviewServicingDocumentSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendValidationError(res, parsed.error, "Invalid document review update");
    }

    const actor = actorSnapshot(req.user);
    const doc = await DealDocument.findById(docId);
    if (!doc) {
      return res.status(404).json({
        success: false,
        code: "DOCUMENT_NOT_FOUND",
        message: "Document not found",
      });
    }

    doc.verificationStatus = parsed.data.verificationStatus;
    doc.adminComments = parsed.data.adminComments;
    if (parsed.data.isPublished !== undefined) doc.isPublished = parsed.data.isPublished;
    if (parsed.data.visibility !== undefined) doc.visibility = parsed.data.visibility;
    doc.reviewedBy = actor.id;
    doc.reviewedByName = actor.name;
    doc.reviewedByEmail = actor.email;
    doc.reviewedAt = new Date();
    await doc.save();

    await logServicingEvent({
      eventType: "SERVICING_DOCUMENT_REVIEWED",
      entityType: "DealDocument",
      entityId: doc._id,
      dealId: doc.deal,
      actor,
      summary: `${doc.title} reviewed — ${doc.verificationStatus.replace(/_/g, " ")}`,
      metadata: {
        verificationStatus: doc.verificationStatus,
        category: doc.category,
      },
    });

    if (parsed.data.publishToInvestors) {
      const profile = await LoanServicing.findOne({ deal: doc.deal });
      if (profile) {
        appendInvestorUpdate(profile, actor, {
          eventType: "report_available",
          statusBadge: doc.verificationStatus === "verified" ? "on_track" : "update",
          title: `Report reviewed: ${doc.title}`,
          summary: `The servicing team reviewed "${doc.title}" (${doc.category.replace(/_/g, " ")}). Status: ${doc.verificationStatus.replace(/_/g, " ")}.`,
          actionsTaken: ["Supporting document reviewed by servicing officer."],
          nextUpdate: "Next scheduled servicing review",
        });
        await profile.save();
      }
    }

    return res.status(200).json({
      success: true,
      message: "Servicing document review saved",
      document: serializeDocumentForServicing(doc),
    });
  } catch (error) {
    return next(error);
  }
};

// ===========================
// F — ALERTS & RISK MONITORING
// ===========================

export const createAdminServicingAlert = async (req, res, next) => {
  try {
    const { dealId } = req.params;
    const parsed = createAlertSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendValidationError(res, parsed.error, "Invalid alert input");
    }

    const actor = actorSnapshot(req.user);
    const { profile, deal } = await ensureProfileByDealId(dealId, actor);

    const officer = parsed.data.assignedToId
      ? await resolveOfficer(parsed.data.assignedToId)
      : null;

    if (parsed.data.assignedToId && !officer) {
      return res.status(400).json({
        success: false,
        code: "INVALID_OFFICER",
        message: "Assigned officer must be a valid administrator",
      });
    }

    profile.alerts.unshift({
      type: parsed.data.type,
      severity: parsed.data.severity,
      title: parsed.data.title,
      trigger: parsed.data.trigger,
      status: officer ? "assigned" : "open",
      assignedTo: officer ? officer.id : null,
      assignedToName: officer ? officer.name : "",
      autoGenerated: false,
      createdAt: new Date(),
    });

    await profile.save();

    await logServicingEvent({
      eventType: "SERVICING_ALERT_CREATED",
      entityId: profile._id,
      dealId: deal._id,
      actor,
      summary: `Alert created: ${parsed.data.title} (${parsed.data.severity})`,
      metadata: {
        type: parsed.data.type,
        severity: parsed.data.severity,
        assignedToName: officer ? officer.name : "",
      },
    });

    return res.status(201).json({
      success: true,
      message: "Alert created",
      loan: profile,
    });
  } catch (error) {
    return next(error);
  }
};

export const updateAdminServicingAlert = async (req, res, next) => {
  try {
    const { dealId, alertId } = req.params;
    const parsed = updateAlertSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendValidationError(res, parsed.error, "Invalid alert update");
    }

    const actor = actorSnapshot(req.user);
    const { profile, deal } = await ensureProfileByDealId(dealId, actor);

    const alert = profile.alerts.id(alertId);
    if (!alert) {
      return res.status(404).json({
        success: false,
        code: "ALERT_NOT_FOUND",
        message: "Alert not found",
      });
    }

    if (parsed.data.assignedToId !== undefined) {
      const officer = await resolveOfficer(parsed.data.assignedToId);
      if (parsed.data.assignedToId && !officer) {
        return res.status(400).json({
          success: false,
          code: "INVALID_OFFICER",
          message: "Assigned officer must be a valid administrator",
        });
      }
      alert.assignedTo = officer ? officer.id : null;
      alert.assignedToName = officer ? officer.name : "";
      if (officer && alert.status === "open") alert.status = "assigned";
    }

    if (parsed.data.severity) alert.severity = parsed.data.severity;
    if (parsed.data.status) {
      alert.status = parsed.data.status;
      if (parsed.data.status === "resolved" || parsed.data.status === "dismissed") {
        alert.resolvedAt = new Date();
        alert.resolvedByName = actor.name;
      } else {
        alert.resolvedAt = null;
        alert.resolvedByName = "";
      }
    }
    if (parsed.data.resolutionNotes !== undefined) {
      alert.resolutionNotes = parsed.data.resolutionNotes;
    }

    await profile.save();

    await logServicingEvent({
      eventType: "SERVICING_ALERT_UPDATED",
      entityId: profile._id,
      dealId: deal._id,
      actor,
      summary: `Alert "${alert.title}" updated to ${alert.status}${alert.assignedToName ? ` (assigned: ${alert.assignedToName})` : ""}`,
      metadata: {
        status: alert.status,
        severity: alert.severity,
        assignedToName: alert.assignedToName,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Alert updated",
      loan: profile,
    });
  } catch (error) {
    return next(error);
  }
};

// ===========================
// G — BORROWER COMMUNICATION
// ===========================

export const addAdminCommunication = async (req, res, next) => {
  try {
    const { dealId } = req.params;
    const parsed = communicationSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendValidationError(res, parsed.error, "Invalid communication entry");
    }

    const actor = actorSnapshot(req.user);
    const { profile, deal } = await ensureProfileByDealId(dealId, actor);

    profile.communications.unshift({
      direction: parsed.data.direction,
      channel: parsed.data.channel,
      category: parsed.data.category,
      subject: parsed.data.subject,
      message: parsed.data.message,
      participants: parsed.data.participants || profile.borrowerName,
      status: parsed.data.status,
      visibleToBorrower: parsed.data.visibleToBorrower,
      loggedBy: actor.id,
      loggedByName: actor.name,
      loggedByEmail: actor.email,
      loggedAt: new Date(),
    });

    if (parsed.data.publishToInvestors) {
      const eventTypeMap = {
        repayment_reminder: "repayment_issue",
        repayment_difficulty: "repayment_issue",
        covenant_notice: "covenant_issue",
        collateral_update: "collateral_updated",
      };
      appendInvestorUpdate(profile, actor, {
        eventType: eventTypeMap[parsed.data.category] || "general_update",
        statusBadge:
          parsed.data.category === "repayment_difficulty" ||
          parsed.data.category === "covenant_notice"
            ? "attention_required"
            : "update",
        title: `Borrower contacted: ${parsed.data.subject}`,
        summary: `The servicing team contacted ${profile.borrowerName} regarding "${parsed.data.subject}".`,
        actionsTaken: ["Borrower contacted for clarification / follow-up."],
        nextUpdate: "After borrower response",
      });
    }

    await profile.save();

    await logServicingEvent({
      eventType: "BORROWER_COMMUNICATION_LOGGED",
      entityId: profile._id,
      dealId: deal._id,
      actor,
      summary: `${parsed.data.category.replace(/_/g, " ")} logged: ${parsed.data.subject}`,
      metadata: {
        direction: parsed.data.direction,
        channel: parsed.data.channel,
        category: parsed.data.category,
        visibleToBorrower: parsed.data.visibleToBorrower,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Communication saved to loan servicing record",
      loan: profile,
    });
  } catch (error) {
    return next(error);
  }
};

// ===========================
// INVESTOR-FACING UPDATES & BLOCKCHAIN REFS
// ===========================

export const publishInvestorServicingUpdate = async (req, res, next) => {
  try {
    const { dealId } = req.params;
    const parsed = investorUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendValidationError(res, parsed.error, "Invalid investor update");
    }

    const actor = actorSnapshot(req.user);
    const { profile, deal } = await ensureProfileByDealId(dealId, actor);

    appendInvestorUpdate(profile, actor, parsed.data);
    await profile.save();

    await logServicingEvent({
      eventType: "INVESTOR_UPDATE_PUBLISHED",
      entityId: profile._id,
      dealId: deal._id,
      actor,
      summary: `Investor update published: ${parsed.data.title}`,
      metadata: {
        eventType: parsed.data.eventType,
        statusBadge: parsed.data.statusBadge,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Investor-facing servicing update published",
      loan: profile,
    });
  } catch (error) {
    return next(error);
  }
};

export const addOnChainAuditRef = async (req, res, next) => {
  try {
    const { dealId } = req.params;
    const parsed = onChainAuditRefSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendValidationError(res, parsed.error, "Invalid audit reference");
    }

    const actor = actorSnapshot(req.user);
    const { profile, deal } = await ensureProfileByDealId(dealId, actor);

    profile.onChainAuditRefs.unshift({
      label: parsed.data.label,
      eventType: parsed.data.eventType,
      network: parsed.data.network,
      txHash: parsed.data.txHash,
      note: parsed.data.note,
      recordedByName: actor.name,
      recordedAt: new Date(),
    });
    await profile.save();

    await logServicingEvent({
      eventType: "BLOCKCHAIN_AUDIT_REF_ADDED",
      entityId: profile._id,
      dealId: deal._id,
      actor,
      summary: `On-chain audit reference recorded: ${parsed.data.label}`,
      metadata: {
        eventType: parsed.data.eventType,
        network: parsed.data.network,
        txHash: parsed.data.txHash,
      },
    });

    return res.status(201).json({
      success: true,
      message: "On-chain audit reference recorded",
      loan: profile,
    });
  } catch (error) {
    return next(error);
  }
};
