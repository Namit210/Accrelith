import crypto from "crypto";
import AuditEvent from "../models/AuditEvent.js";
import Deal from "../models/Deal.js";
import DealDocument from "../models/DealDocument.js";
import DealVerification from "../models/DealVerification.js";
import Investment from "../models/Investment.js";
import TokenSeries from "../models/TokenSeries.js";
import User from "../models/User.js";
import { serializePublicTokenSeries } from "./tokenSeriesController.js";
import { resolveVerificationStatus } from "../utils/verificationValidation.js";
import {
  adminDealStatusSchema,
  computeSimulatedUnits,
  createDealSchema,
  createDocumentSchema,
  formatZodErrors,
  investSchema,
  isValidObjectId,
  updateDocumentSchema,
} from "../utils/validation.js";

function generateDealCode() {
  const randomSuffix = crypto.randomInt(1000, 9999);
  return `CRD-${randomSuffix}`;
}

async function generateUniqueDealCode(preferredCode) {
  if (preferredCode) {
    const exists = await Deal.exists({ dealCode: preferredCode });
    return exists ? null : preferredCode;
  }

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const candidate = generateDealCode();
    const exists = await Deal.exists({ dealCode: candidate });
    if (!exists) return candidate;
  }

  return `CRD-${Date.now().toString().slice(-6)}`;
}

// ===========================
// INVESTOR PORTAL & SIMULATED INVESTING
// ===========================

export const getInvestorOverview = async (req, res, next) => {
  try {
    const [openDealsCount, positions] = await Promise.all([
      Deal.countDocuments({ status: "open" }),
      Investment.find({ investor: req.user._id })
        .populate(
          "deal",
          "dealCode title borrowerName assetType location targetAPY durationMonths targetAmount fundedAmount status version"
        )
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const uniqueDealIds = Array.from(
      new Set(
        positions
          .map((p) => (p.deal?._id ? String(p.deal._id) : null))
          .filter(Boolean)
      )
    );

    const visibleSeries = uniqueDealIds.length
      ? await TokenSeries.find({
          deal: { $in: uniqueDealIds },
          status: { $in: ["active", "paused"] },
        }).lean()
      : [];

    const seriesByDealAndVersion = new Map(
      visibleSeries.map((s) => [`${s.deal}:${Number(s.dealVersion || 1)}`, s])
    );

    const holdingsMap = new Map();

    const enrichedPositions = positions.map((pos) => {
      const dealObj = pos.deal;
      const dealKey = dealObj?._id
        ? `${dealObj._id}:${Number(dealObj.version || 1)}`
        : null;
      const rawSeries = dealKey ? seriesByDealAndVersion.get(dealKey) : null;
      const publicSeries = serializePublicTokenSeries(rawSeries);
      const simulatedUnits = publicSeries
        ? computeSimulatedUnits(pos.amount, publicSeries.unitDenomination)
        : null;

      if (dealObj?._id && publicSeries) {
        const holdingKey = String(publicSeries._id);
        const existing = holdingsMap.get(holdingKey) || {
          deal: {
            _id: dealObj._id,
            dealCode: dealObj.dealCode,
            title: dealObj.title,
            assetType: dealObj.assetType,
            targetAPY: dealObj.targetAPY,
            status: dealObj.status,
          },
          tokenSeries: publicSeries,
          totalAllocatedAmount: 0,
          unitBalance: 0,
          ownershipPercent: 0,
          allocationCount: 0,
        };
        existing.totalAllocatedAmount += Number(pos.amount || 0);
        existing.allocationCount += 1;
        existing.unitBalance = computeSimulatedUnits(
          existing.totalAllocatedAmount,
          publicSeries.unitDenomination
        );
        existing.ownershipPercent =
          publicSeries.unitCount > 0
            ? Number(((existing.unitBalance / publicSeries.unitCount) * 100).toFixed(2))
            : 0;
        holdingsMap.set(holdingKey, existing);
      }

      return {
        ...pos,
        simulatedUnits,
        tokenSeries: publicSeries,
      };
    });

    const tokenHoldings = Array.from(holdingsMap.values());
    const totalSimulatedUnits = Number(
      tokenHoldings
        .filter((h) => h.tokenSeries.status === "active")
        .reduce((sum, h) => sum + Number(h.unitBalance || 0), 0)
        .toFixed(6)
    );
    const activeSimulatedSeriesCount = tokenHoldings.filter(
      (h) => h.tokenSeries.status === "active"
    ).length;

    const totalAllocated = enrichedPositions.reduce(
      (sum, pos) => sum + Number(pos.amount || 0),
      0
    );

    return res.status(200).json({
      success: true,
      role: "investor",
      positions: enrichedPositions,
      tokenHoldings,
      summary: {
        activePositions: uniqueDealIds.length,
        totalInvestments: enrichedPositions.length,
        totalAllocated,
        totalSimulatedUnits,
        activeSimulatedSeriesCount,
        openMarketplaceDeals: openDealsCount,
      },
      isSimulated: true,
      isPreview: true,
      notice:
        "All allocations and demo token unit balances shown here are simulated demonstration records only. No real funds, securities, or payouts are processed.",
    });
  } catch (error) {
    return next(error);
  }
};

export const createSimulatedInvestment = async (req, res, next) => {
  try {
    const parsed = investSchema.safeParse(req.body);

    if (!parsed.success) {
      const errors = formatZodErrors(parsed.error);
      return res.status(400).json({
        success: false,
        code: "VALIDATION_ERROR",
        message: Object.values(errors)[0] || "Invalid simulated investment input",
        errors,
      });
    }

    const { dealId, amount, note } = parsed.data;

    const existingDeal = await Deal.findById(dealId).lean();
    if (!existingDeal) {
      return res.status(404).json({
        success: false,
        code: "DEAL_NOT_FOUND",
        message: "Deal not found",
      });
    }

    if (existingDeal.status !== "open") {
      return res.status(409).json({
        success: false,
        code: "DEAL_NOT_OPEN",
        message: "Only open deals can accept simulated allocations",
      });
    }

    if (amount < existingDeal.minimumInvestment) {
      return res.status(400).json({
        success: false,
        code: "BELOW_MINIMUM",
        message: `Minimum simulated allocation for this deal is $${existingDeal.minimumInvestment.toLocaleString()}`,
      });
    }

    const remainingTarget = existingDeal.targetAmount - existingDeal.fundedAmount;
    if (amount > remainingTarget) {
      return res.status(400).json({
        success: false,
        code: "EXCEEDS_TARGET",
        message:
          remainingTarget <= 0
            ? "This deal has already reached its target funding amount"
            : `Amount exceeds remaining target capacity ($${remainingTarget.toLocaleString()})`,
      });
    }

    // Atomic conditional update to prevent race-condition overfunding
    let updatedDeal = await Deal.findOneAndUpdate(
      {
        _id: dealId,
        status: "open",
        minimumInvestment: { $lte: amount },
        $expr: {
          $lte: [{ $add: ["$fundedAmount", amount] }, "$targetAmount"],
        },
      },
      { $inc: { fundedAmount: amount } },
      { returnDocument: "after" }
    );

    if (!updatedDeal) {
      return res.status(409).json({
        success: false,
        code: "ALLOCATION_CONFLICT",
        message: "Deal allocation could not be applied; remaining capacity may have changed",
      });
    }

    if (updatedDeal.fundedAmount >= updatedDeal.targetAmount) {
      updatedDeal = await Deal.findByIdAndUpdate(
        dealId,
        { $set: { status: "funded" } },
        { returnDocument: "after" }
      );
    }

    const activeSeries = await TokenSeries.findOne({
      deal: dealId,
      dealVersion: Number(existingDeal.version || 1),
      status: "active",
    }).lean();

    const simulatedUnits = activeSeries
      ? computeSimulatedUnits(amount, activeSeries.unitDenomination)
      : null;

    const investment = await Investment.create({
      investor: req.user._id,
      deal: dealId,
      amount,
      status: "simulated",
      note,
      tokenSeries: activeSeries ? activeSeries._id : null,
      simulatedUnits,
    });

    return res.status(201).json({
      success: true,
      message: "Simulated demo allocation recorded",
      isSimulated: true,
      investment,
      simulatedUnits,
      tokenSeries: serializePublicTokenSeries(activeSeries),
      deal: {
        _id: updatedDeal._id,
        dealCode: updatedDeal.dealCode,
        title: updatedDeal.title,
        fundedAmount: updatedDeal.fundedAmount,
        targetAmount: updatedDeal.targetAmount,
        status: updatedDeal.status,
      },
    });
  } catch (error) {
    return next(error);
  }
};

// ===========================
// BORROWER PORTAL & DEAL POSTING
// ===========================

export const getBorrowerOverview = async (req, res, next) => {
  try {
    const deals = await Deal.find({ borrowerUser: req.user._id })
      .sort({ createdAt: -1 })
      .lean();

    const pendingDeals = deals.filter((d) =>
      ["draft", "pending_review"].includes(d.status)
    ).length;
    const openDeals = deals.filter((d) => d.status === "open").length;
    const totalRaised = deals.reduce((sum, d) => sum + Number(d.fundedAmount || 0), 0);

    return res.status(200).json({
      success: true,
      role: "borrower",
      deals,
      summary: {
        associatedFacilities: deals.length,
        pendingDeals,
        openDeals,
        totalRaised,
      },
      isPreview: true,
      notice:
        "Deals submitted by borrowers enter Pending Review until an Administrator approves and publishes them to the Marketplace.",
    });
  } catch (error) {
    return next(error);
  }
};

export const createBorrowerDeal = async (req, res, next) => {
  try {
    const parsed = createDealSchema.safeParse(req.body);

    if (!parsed.success) {
      const errors = formatZodErrors(parsed.error);
      return res.status(400).json({
        success: false,
        code: "VALIDATION_ERROR",
        message: Object.values(errors)[0] || "Invalid deal submission",
        errors,
      });
    }

    const data = parsed.data;
    const dealCode = await generateUniqueDealCode(data.dealCode);

    if (!dealCode) {
      return res.status(409).json({
        success: false,
        code: "DUPLICATE_DEAL_CODE",
        message: "A deal with this deal code already exists",
      });
    }

    const deal = await Deal.create({
      dealCode,
      title: data.title,
      borrowerName: data.borrowerName || req.user.name,
      assetType: data.assetType,
      location: data.location,
      description: data.description,
      targetAPY: data.targetAPY,
      durationMonths: data.durationMonths,
      minimumInvestment: data.minimumInvestment,
      targetAmount: data.targetAmount,
      fundedAmount: 0,
      LTV: data.LTV,
      status: "pending_review",
      borrowerUser: req.user._id,
    });

    return res.status(201).json({
      success: true,
      message: "Deal submitted for admin review",
      deal,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        code: "DUPLICATE_DEAL_CODE",
        message: "A deal with this deal code already exists",
      });
    }
    return next(error);
  }
};

export const createBorrowerDealDocument = async (req, res, next) => {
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

    if (!deal.borrowerUser || String(deal.borrowerUser) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        code: "FORBIDDEN",
        message: "You can only add document metadata to deals you submitted",
      });
    }

    const parsed = createDocumentSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = formatZodErrors(parsed.error);
      return res.status(400).json({
        success: false,
        code: "VALIDATION_ERROR",
        message: Object.values(errors)[0] || "Invalid document metadata",
        errors,
      });
    }

    const doc = await DealDocument.create({
      deal: deal._id,
      title: parsed.data.title,
      category: parsed.data.category,
      description: parsed.data.description,
      fileName: parsed.data.fileName,
      fileType: parsed.data.fileType,
      fileSize: parsed.data.fileSize,
      visibility: parsed.data.visibility === "admin" ? "investors" : parsed.data.visibility,
      isPublished: parsed.data.isPublished,
      uploadedBy: req.user._id,
    });

    return res.status(201).json({
      success: true,
      message: "Placeholder document metadata added",
      document: {
        _id: doc._id,
        deal: doc.deal,
        title: doc.title,
        category: doc.category,
        description: doc.description,
        fileName: doc.fileName,
        fileType: doc.fileType,
        fileSize: doc.fileSize,
        visibility: doc.visibility,
        isPublished: doc.isPublished,
        isPlaceholder: true,
      },
    });
  } catch (error) {
    return next(error);
  }
};

// ===========================
// ADMIN PORTAL & MANAGEMENT
// ===========================

export const getAdminOverview = async (req, res, next) => {
  try {
    const [
      statusCounts,
      publishedDocsCount,
      users,
      deals,
      investmentStats,
      currentTokenSeries,
      verifications,
    ] = await Promise.all([
      Deal.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      DealDocument.countDocuments({ isPublished: true }),
      User.find({}, "name email role createdAt")
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      Deal.find()
        .populate("borrowerUser", "name email")
        .sort({ createdAt: -1 })
        .lean(),
      Investment.aggregate([
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            totalVolume: { $sum: "$amount" },
          },
        },
      ]),
      TokenSeries.find({ status: { $in: ["draft", "active", "paused"] } }).lean(),
      DealVerification.find({}, "deal status").lean(),
    ]);

    const verificationByDeal = new Map(
      verifications.map((v) => [String(v.deal), v])
    );

    const verificationCounts = {
      pending_verification: 0,
      in_review: 0,
      more_info_required: 0,
      approved: 0,
      rejected: 0,
    };

    const seriesByDealAndVersion = new Map(
      currentTokenSeries.map((s) => [`${s.deal}:${Number(s.dealVersion || 1)}`, s])
    );

    const enrichedDeals = deals.map((deal) => {
      const verification = verificationByDeal.get(String(deal._id)) || null;
      const effectiveVerificationStatus = resolveVerificationStatus(deal, verification);
      if (verificationCounts[effectiveVerificationStatus] !== undefined) {
        verificationCounts[effectiveVerificationStatus] += 1;
      }
      return {
        ...deal,
        verificationStatus: effectiveVerificationStatus,
        version: Number(deal.version || 1),
        tokenSeries:
          seriesByDealAndVersion.get(`${deal._id}:${Number(deal.version || 1)}`) || null,
      };
    });

    const dealsByStatus = statusCounts.reduce((acc, item) => {
      acc[item._id] = item.count;
      return acc;
    }, {});

    const simStats = investmentStats[0] || { count: 0, totalVolume: 0 };
    const activeTokenSeriesCount = currentTokenSeries.filter(
      (s) => s.status === "active"
    ).length;

    return res.status(200).json({
      success: true,
      role: "admin",
      deals: enrichedDeals,
      users,
      summary: {
        dealsByStatus,
        verificationCounts,
        totalDeals: enrichedDeals.length,
        publishedDocuments: publishedDocsCount,
        registeredUsers: users.length,
        simulatedInvestmentsCount: simStats.count,
        simulatedInvestmentsVolume: simStats.totalVolume,
        activeTokenSeriesCount,
      },
      isPreview: true,
      notice:
        "Admin console enables deal review/publishing, demo token series simulation management, data-room metadata management, and simulated activity monitoring.",
    });
  } catch (error) {
    return next(error);
  }
};

export const createAdminDeal = async (req, res, next) => {
  try {
    const parsed = createDealSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = formatZodErrors(parsed.error);
      return res.status(400).json({
        success: false,
        code: "VALIDATION_ERROR",
        message: Object.values(errors)[0] || "Invalid deal data",
        errors,
      });
    }

    const data = parsed.data;
    const dealCode = await generateUniqueDealCode(data.dealCode);
    if (!dealCode) {
      return res.status(409).json({
        success: false,
        code: "DUPLICATE_DEAL_CODE",
        message: "A deal with this deal code already exists",
      });
    }

    const initialStatus = data.status || "open";
    const deal = await Deal.create({
      dealCode,
      title: data.title,
      borrowerName: data.borrowerName || "Accrelith Origination Desk",
      assetType: data.assetType,
      location: data.location,
      description: data.description,
      targetAPY: data.targetAPY,
      durationMonths: data.durationMonths,
      minimumInvestment: data.minimumInvestment,
      targetAmount: data.targetAmount,
      fundedAmount: 0,
      LTV: data.LTV,
      status: initialStatus,
      verificationStatus: initialStatus === "open" ? "approved" : "pending_verification",
      version: 1,
      approvedAt: initialStatus === "open" ? new Date() : null,
      approvedBy: initialStatus === "open" ? req.user._id : null,
    });

    return res.status(201).json({
      success: true,
      message: "Deal created by admin",
      deal,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        code: "DUPLICATE_DEAL_CODE",
        message: "A deal with this deal code already exists",
      });
    }
    return next(error);
  }
};

export const updateAdminDealStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_ID",
        message: "Invalid deal identifier",
      });
    }

    const parsed = adminDealStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = formatZodErrors(parsed.error);
      return res.status(400).json({
        success: false,
        code: "VALIDATION_ERROR",
        message: Object.values(errors)[0] || "Invalid deal status",
        errors,
      });
    }

    const updatePayload = { status: parsed.data.status };
    if (parsed.data.status === "open") {
      updatePayload.approvedAt = new Date();
      updatePayload.approvedBy = req.user._id;
    }

    const deal = await Deal.findByIdAndUpdate(
      id,
      { $set: updatePayload },
      { returnDocument: "after" }
    )
      .populate("borrowerUser", "name email")
      .lean();

    if (!deal) {
      return res.status(404).json({
        success: false,
        code: "DEAL_NOT_FOUND",
        message: "Deal not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: `Deal status updated to ${deal.status}`,
      deal,
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteAdminDeal = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_ID",
        message: "Invalid deal identifier",
      });
    }

    const deleted = await Deal.findByIdAndDelete(id).lean();
    if (!deleted) {
      return res.status(404).json({
        success: false,
        code: "DEAL_NOT_FOUND",
        message: "Deal not found",
      });
    }

    await Promise.all([
      DealDocument.deleteMany({ deal: id }),
      DealVerification.deleteMany({ deal: id }),
      Investment.deleteMany({ deal: id }),
      TokenSeries.deleteMany({ deal: id }),
      AuditEvent.deleteMany({ deal: id }),
    ]);

    return res.status(200).json({
      success: true,
      message: "Deal and associated demo records deleted",
    });
  } catch (error) {
    return next(error);
  }
};

export const getAdminDealDocuments = async (req, res, next) => {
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

    const documents = await DealDocument.find({ deal: dealId })
      .select(
        "_id deal title category description fileName fileType fileSize visibility isPublished createdAt updatedAt"
      )
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      dealCode: deal.dealCode,
      dealTitle: deal.title,
      documents,
    });
  } catch (error) {
    return next(error);
  }
};

export const createAdminDealDocument = async (req, res, next) => {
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

    const parsed = createDocumentSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = formatZodErrors(parsed.error);
      return res.status(400).json({
        success: false,
        code: "VALIDATION_ERROR",
        message: Object.values(errors)[0] || "Invalid document metadata",
        errors,
      });
    }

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
      uploadedBy: req.user._id,
    });

    return res.status(201).json({
      success: true,
      message: "Document metadata created",
      document: {
        _id: doc._id,
        deal: doc.deal,
        title: doc.title,
        category: doc.category,
        description: doc.description,
        fileName: doc.fileName,
        fileType: doc.fileType,
        fileSize: doc.fileSize,
        visibility: doc.visibility,
        isPublished: doc.isPublished,
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const updateAdminDocument = async (req, res, next) => {
  try {
    const { docId } = req.params;
    if (!isValidObjectId(docId)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_ID",
        message: "Invalid document identifier",
      });
    }

    const parsed = updateDocumentSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = formatZodErrors(parsed.error);
      return res.status(400).json({
        success: false,
        code: "VALIDATION_ERROR",
        message: Object.values(errors)[0] || "Invalid document update",
        errors,
      });
    }

    const updated = await DealDocument.findByIdAndUpdate(
      docId,
      { $set: parsed.data },
      { returnDocument: "after" }
    )
      .select(
        "_id deal title category description fileName fileType fileSize visibility isPublished createdAt updatedAt"
      )
      .lean();

    if (!updated) {
      return res.status(404).json({
        success: false,
        code: "DOCUMENT_NOT_FOUND",
        message: "Document not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Document updated",
      document: updated,
    });
  } catch (error) {
    return next(error);
  }
};
