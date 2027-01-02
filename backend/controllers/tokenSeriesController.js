import crypto from "crypto";
import AuditEvent from "../models/AuditEvent.js";
import Deal from "../models/Deal.js";
import TokenSeries from "../models/TokenSeries.js";
import {
  getBlockchainConfig,
  pauseSeriesContract,
  unpauseSeriesContract,
} from "../services/blockchainService.js";
import {
  createTokenSeriesSchema,
  formatZodErrors,
  isDealEligibleForTokenSeries,
  isValidObjectId,
  reconcileTokenSeriesValues,
  tokenSeriesActionSchema,
} from "../utils/validation.js";

const ACTIVE_OR_DRAFT_STATUSES = ["draft", "active", "paused"];

/**
 * Projects a safe, investor/public-facing simulation summary for confirmed or paused series.
 */
export function serializePublicTokenSeries(series) {
  if (!series || !["active", "paused"].includes(series.status)) {
    return null;
  }
  return {
    _id: series._id,
    deal: series.deal,
    dealCode: series.dealCode,
    dealVersion: series.dealVersion,
    seriesCode: series.seriesCode,
    seriesName: series.seriesName,
    symbol: series.symbol,
    totalIllustrativePrincipal: series.totalIllustrativePrincipal,
    unitCount: series.unitCount,
    unitDenomination: series.unitDenomination,
    currency: series.currency || "USD",
    status: series.status,
    isSimulation: true,
    isLiveOffer: false,
    simulationLabel: series.contractAddress
      ? `On-Chain ERC-3643 (${series.chainNetwork || "EVM"})`
      : "Simulation Only — Not a Live Offer",
    simulationDisclaimer:
      series.simulationDisclaimer ||
      "Simulation only — illustrative demo token series, not a live securities offer.",
    chainEnabled: Boolean(series.chainEnabled && series.contractAddress),
    chainNetwork: series.chainNetwork || "",
    chainId: series.chainId || null,
    contractAddress: series.contractAddress || "",
    deployTxHash: series.deployTxHash || "",
    deployedAt: series.deployedAt || null,
    totalMintedUnits: Number(series.totalMintedUnits || 0),
    totalBurnedUnits: Number(series.totalBurnedUnits || 0),
    explorerBaseUrl: series.explorerBaseUrl || "",
    confirmedAt: series.confirmedAt || null,
    pausedAt: series.pausedAt || null,
  };
}

async function generateUniqueSeriesCode(dealCode, dealVersion) {
  const existingCount = await TokenSeries.countDocuments({
    dealCode,
    dealVersion,
  });
  const base = `${dealCode}-V${dealVersion}-SIM${existingCount + 1}`;
  const exists = await TokenSeries.exists({ seriesCode: base });
  if (!exists) return base;
  return `${dealCode}-V${dealVersion}-SIM-${crypto.randomInt(1000, 9999)}`;
}

function buildDefaultSymbol(dealCode, dealVersion) {
  const cleaned = String(dealCode || "CRD")
    .replace(/[^A-Za-z0-9]/g, "")
    .toUpperCase()
    .slice(0, 12);
  return `${cleaned}V${dealVersion}SIM`.slice(0, 24);
}

async function recordAuditEvent({
  eventType,
  series,
  user,
  summary,
  metadata = {},
}) {
  return AuditEvent.create({
    eventType,
    entityType: "TokenSeries",
    entityId: series._id,
    deal: series.deal,
    tokenSeries: series._id,
    actor: user._id,
    actorRole: user.role || "admin",
    actorEmail: user.email || "",
    summary,
    metadata,
  });
}

export const getAdminDealTokenSeries = async (req, res, next) => {
  try {
    const { dealId } = req.params;
    if (!isValidObjectId(dealId)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_ID",
        message: "Invalid deal identifier",
      });
    }

    const deal = await Deal.findById(dealId)
      .populate("approvedBy", "name email")
      .lean();

    if (!deal) {
      return res.status(404).json({
        success: false,
        code: "DEAL_NOT_FOUND",
        message: "Deal not found",
      });
    }

    const dealVersion = Number(deal.version || 1);
    const eligibility = isDealEligibleForTokenSeries(deal);

    const [seriesHistory, auditEvents] = await Promise.all([
      TokenSeries.find({ deal: dealId })
        .populate("createdBy", "name email")
        .populate("confirmedBy", "name email")
        .populate("pausedBy", "name email")
        .populate("cancelledBy", "name email")
        .sort({ createdAt: -1 })
        .lean(),
      AuditEvent.find({ deal: dealId })
        .populate("actor", "name email role")
        .sort({ createdAt: -1 })
        .limit(100)
        .lean(),
    ]);

    const currentSeries =
      seriesHistory.find(
        (s) =>
          Number(s.dealVersion || 1) === dealVersion &&
          ACTIVE_OR_DRAFT_STATUSES.includes(s.status)
      ) || null;

    return res.status(200).json({
      success: true,
      deal: {
        _id: deal._id,
        dealCode: deal.dealCode,
        title: deal.title,
        status: deal.status,
        version: dealVersion,
        targetAmount: deal.targetAmount,
        fundedAmount: deal.fundedAmount,
        targetAPY: deal.targetAPY,
        approvedAt: deal.approvedAt || null,
        approvedBy: deal.approvedBy || null,
      },
      eligibility,
      currentSeries,
      seriesHistory,
      auditEvents,
    });
  } catch (error) {
    return next(error);
  }
};

export const createAdminTokenSeries = async (req, res, next) => {
  try {
    const { dealId } = req.params;
    if (!isValidObjectId(dealId)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_ID",
        message: "Invalid deal identifier",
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

    const eligibility = isDealEligibleForTokenSeries(deal);
    if (!eligibility.eligible) {
      return res.status(409).json({
        success: false,
        code: "DEAL_NOT_ELIGIBLE",
        message: eligibility.reason,
      });
    }

    const parsed = createTokenSeriesSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = formatZodErrors(parsed.error);
      return res.status(400).json({
        success: false,
        code: "VALIDATION_ERROR",
        message: Object.values(errors)[0] || "Invalid demo token series input",
        errors,
      });
    }

    const {
      totalIllustrativePrincipal,
      unitCount,
      unitDenomination,
      seriesName,
      symbol,
      notes,
    } = parsed.data;

    const dealReconcile = reconcileTokenSeriesValues({
      totalIllustrativePrincipal,
      unitCount,
      unitDenomination,
      dealTargetAmount: deal.targetAmount,
    });
    if (!dealReconcile.valid) {
      return res.status(400).json({
        success: false,
        code: "VALIDATION_ERROR",
        message: dealReconcile.message,
        errors: { [dealReconcile.field]: dealReconcile.message },
      });
    }

    const dealVersion = Number(deal.version || 1);

    const existingActive = await TokenSeries.findOne({
      deal: deal._id,
      dealVersion,
      status: { $in: ACTIVE_OR_DRAFT_STATUSES },
    }).lean();

    if (existingActive) {
      return res.status(409).json({
        success: false,
        code: "ACTIVE_SERIES_EXISTS",
        message: `An active or pending demo token series (${existingActive.seriesCode}, status: ${existingActive.status}) already exists for ${deal.dealCode} v${dealVersion}`,
      });
    }

    const seriesCode = await generateUniqueSeriesCode(deal.dealCode, dealVersion);
    const resolvedName =
      seriesName || `${deal.title} — Demo Token Series (v${dealVersion})`;
    const resolvedSymbol = symbol || buildDefaultSymbol(deal.dealCode, dealVersion);

    const tokenSeries = await TokenSeries.create({
      deal: deal._id,
      dealCode: deal.dealCode,
      dealVersion,
      seriesCode,
      seriesName: resolvedName,
      symbol: resolvedSymbol,
      totalIllustrativePrincipal,
      unitCount,
      unitDenomination,
      currency: "USD",
      status: "draft",
      isSimulation: true,
      isLiveOffer: false,
      notes,
      createdBy: req.user._id,
    });

    const auditEvent = await recordAuditEvent({
      eventType: "TOKEN_SERIES_CREATED",
      series: tokenSeries,
      user: req.user,
      summary: `Created demo token series ${tokenSeries.seriesCode} for ${deal.dealCode} (v${dealVersion})`,
      metadata: {
        dealCode: deal.dealCode,
        dealVersion,
        seriesCode: tokenSeries.seriesCode,
        symbol: tokenSeries.symbol,
        totalIllustrativePrincipal,
        unitCount,
        unitDenomination,
        status: tokenSeries.status,
        isSimulation: true,
        isLiveOffer: false,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Demo token series created in draft state for review",
      tokenSeries,
      auditEvent,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        code: "ACTIVE_SERIES_EXISTS",
        message: "An active or pending demo token series already exists for this deal version",
      });
    }
    return next(error);
  }
};

async function transitionSeriesStatus(
  req,
  res,
  next,
  { allowedFrom, targetStatus, eventType, successMessage, setExtraFields }
) {
  try {
    const { seriesId } = req.params;
    if (!isValidObjectId(seriesId)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_ID",
        message: "Invalid token series identifier",
      });
    }

    const parsedBody = tokenSeriesActionSchema.safeParse(req.body || {});
    if (!parsedBody.success) {
      const errors = formatZodErrors(parsedBody.error);
      return res.status(400).json({
        success: false,
        code: "VALIDATION_ERROR",
        message: Object.values(errors)[0] || "Invalid action payload",
        errors,
      });
    }

    const series = await TokenSeries.findById(seriesId);
    if (!series) {
      return res.status(404).json({
        success: false,
        code: "SERIES_NOT_FOUND",
        message: "Demo token series not found",
      });
    }

    if (series.status === "cancelled") {
      return res.status(409).json({
        success: false,
        code: "SERIES_ALREADY_CANCELLED",
        message: "Cancelled demo token series cannot be modified",
      });
    }

    if (!allowedFrom.includes(series.status)) {
      return res.status(409).json({
        success: false,
        code: "INVALID_SERIES_TRANSITION",
        message: `Cannot transition demo token series from "${series.status}" to "${targetStatus}"`,
      });
    }

    if (targetStatus === "active") {
      const deal = await Deal.findById(series.deal).lean();
      const eligibility = isDealEligibleForTokenSeries(deal);
      if (!eligibility.eligible) {
        return res.status(409).json({
          success: false,
          code: "DEAL_NOT_ELIGIBLE",
          message: eligibility.reason,
        });
      }
    }

    const previousStatus = series.status;
    const reason = parsedBody.data.reason || "";

    series.status = targetStatus;
    series.statusReason = reason;
    if (setExtraFields) {
      setExtraFields(series, req.user);
    }

    await series.save();

    // Sync pause / resume to on-chain ERC-3643 contract if deployed
    if (series.contractAddress && getBlockchainConfig().canWrite) {
      try {
        if (targetStatus === "paused") {
          await pauseSeriesContract(series.contractAddress);
        } else if (targetStatus === "active" && previousStatus === "paused") {
          await unpauseSeriesContract(series.contractAddress);
        }
      } catch (chainErr) {
        console.warn("On-chain pause/unpause sync skipped:", chainErr.message);
      }
    }

    const auditEvent = await recordAuditEvent({
      eventType,
      series,
      user: req.user,
      summary: `${successMessage} (${series.seriesCode})`,
      metadata: {
        dealCode: series.dealCode,
        dealVersion: series.dealVersion,
        seriesCode: series.seriesCode,
        previousStatus,
        newStatus: targetStatus,
        reason,
        isSimulation: true,
        isLiveOffer: false,
      },
    });

    return res.status(200).json({
      success: true,
      message: successMessage,
      tokenSeries: series,
      auditEvent,
    });
  } catch (error) {
    return next(error);
  }
}

export const confirmAdminTokenSeries = (req, res, next) =>
  transitionSeriesStatus(req, res, next, {
    allowedFrom: ["draft"],
    targetStatus: "active",
    eventType: "TOKEN_SERIES_CONFIRMED",
    successMessage: "Demo token series confirmed and visible as simulation",
    setExtraFields: (series, user) => {
      series.confirmedBy = user._id;
      series.confirmedAt = new Date();
    },
  });

export const pauseAdminTokenSeries = (req, res, next) =>
  transitionSeriesStatus(req, res, next, {
    allowedFrom: ["active"],
    targetStatus: "paused",
    eventType: "TOKEN_SERIES_PAUSED",
    successMessage: "Demo token series paused",
    setExtraFields: (series, user) => {
      series.pausedBy = user._id;
      series.pausedAt = new Date();
    },
  });

export const resumeAdminTokenSeries = (req, res, next) =>
  transitionSeriesStatus(req, res, next, {
    allowedFrom: ["paused"],
    targetStatus: "active",
    eventType: "TOKEN_SERIES_RESUMED",
    successMessage: "Demo token series resumed as active simulation",
  });

export const cancelAdminTokenSeries = (req, res, next) =>
  transitionSeriesStatus(req, res, next, {
    allowedFrom: ["draft", "active", "paused"],
    targetStatus: "cancelled",
    eventType: "TOKEN_SERIES_CANCELLED",
    successMessage: "Demo token series cancelled",
    setExtraFields: (series, user) => {
      series.cancelledBy = user._id;
      series.cancelledAt = new Date();
    },
  });

export const getAdminTokenSeriesEvents = async (req, res, next) => {
  try {
    const { seriesId } = req.params;
    if (!isValidObjectId(seriesId)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_ID",
        message: "Invalid token series identifier",
      });
    }

    const series = await TokenSeries.findById(seriesId).lean();
    if (!series) {
      return res.status(404).json({
        success: false,
        code: "SERIES_NOT_FOUND",
        message: "Demo token series not found",
      });
    }

    const events = await AuditEvent.find({ tokenSeries: seriesId })
      .populate("actor", "name email role")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      seriesCode: series.seriesCode,
      events,
    });
  } catch (error) {
    return next(error);
  }
};
