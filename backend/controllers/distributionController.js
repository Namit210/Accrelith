import { z } from "zod";
import mongoose from "mongoose";
import AuditEvent from "../models/AuditEvent.js";
import Deal from "../models/Deal.js";
import Investment from "../models/Investment.js";
import LoanServicing from "../models/LoanServicing.js";
import { formatZodErrors, isValidObjectId } from "../utils/validation.js";
import {
  executeRepaymentDistribution,
  getDefaultServicingFeePercent,
  getDistributionPreview,
} from "../services/distributionService.js";
import { autoEnrollFundedDeal } from "./servicingController.js";

const objectIdStr = z
  .string()
  .refine((v) => mongoose.isValidObjectId(v), "Invalid identifier format");

const previewSchema = z.object({
  dealId: objectIdStr,
  installmentIds: z.array(objectIdStr).min(1).max(120).optional(),
  feePercent: z.coerce.number().min(0).max(25).optional(),
  currency: z.enum(["INR", "USD"]).optional().default("INR"),
});

const executeSchema = z.object({
  dealId: objectIdStr,
  installmentIds: z.array(objectIdStr).min(1).max(120).optional(),
  feePercent: z.coerce.number().min(0).max(25).optional(),
  currency: z.enum(["INR", "USD"]).optional().default("INR"),
  note: z.string().trim().max(240).optional().default(""),
});

const settingsSchema = z
  .object({
    autoDistributePayouts: z.boolean().optional(),
    servicingFeePercent: z.coerce.number().min(0).max(25).optional(),
  })
  .refine(
    (d) => d.autoDistributePayouts !== undefined || d.servicingFeePercent !== undefined,
    { message: "Provide at least one setting to update" }
  );

// GET /api/admin/distributions/loans
export const getDistributionLoans = async (req, res, next) => {
  try {
    // Ensure any funded deal already has a servicing profile
    const fundedDeals = await Deal.find({ status: "funded" }).lean();
    for (const deal of fundedDeals) {
      await autoEnrollFundedDeal(deal, req.user);
    }

    const profiles = await LoanServicing.find().sort({ updatedAt: -1 }).lean();
    const dealIds = profiles.map((p) => p.deal);

    const [deals, investmentCounts] = await Promise.all([
      Deal.find({ _id: { $in: dealIds } }, "dealCode title status fundedAmount targetAmount").lean(),
      Investment.aggregate([
        {
          $match: {
            deal: { $in: dealIds },
            status: { $in: ["confirmed", "simulated"] },
          },
        },
        {
          $group: {
            _id: "$deal",
            totalCapital: { $sum: "$amount" },
            investors: { $addToSet: "$investor" },
          },
        },
      ]),
    ]);

    const dealById = new Map(deals.map((d) => [String(d._id), d]));
    const invByDeal = new Map(
      investmentCounts.map((row) => [
        String(row._id),
        { totalCapital: row.totalCapital, investorCount: row.investors.length },
      ])
    );

    const loans = profiles.map((profile) => {
      const deal = dealById.get(String(profile.deal));
      const invMeta = invByDeal.get(String(profile.deal)) || {
        totalCapital: 0,
        investorCount: 0,
      };

      const installments = (profile.repaymentSchedule || [])
        .slice()
        .sort((a, b) => Number(a.installmentNumber) - Number(b.installmentNumber))
        .map((item) => {
          const received = Number(item.actualReceived || 0);
          const distributed = Number(item.distributedAmount || 0);
          const undistributed = Math.max(0, Number((received - distributed).toFixed(2)));
          return {
            _id: item._id,
            installmentNumber: item.installmentNumber,
            dueDate: item.dueDate,
            expectedTotal: Number(item.expectedTotal || 0),
            actualReceived: received,
            distributedAmount: distributed,
            platformFeeTotal: Number(item.platformFeeTotal || 0),
            undistributedAmount: undistributed,
            status: item.status,
            distributionStatus: item.distributionStatus || "pending",
            distributedAt: item.distributedAt || null,
            distributionBatchId: item.distributionBatchId || "",
          };
        });

      const readyInstallments = installments.filter((i) => i.undistributedAmount > 0.009);
      const undistributedTotalUsd = Number(
        readyInstallments.reduce((s, i) => s + i.undistributedAmount, 0).toFixed(2)
      );
      const distributedTotalUsd = Number(
        installments.reduce((s, i) => s + i.distributedAmount, 0).toFixed(2)
      );

      return {
        dealId: profile.deal,
        dealCode: deal?.dealCode || profile.loanId,
        dealTitle: deal?.title || profile.dealName,
        loanId: profile.loanId,
        loanStatus: profile.loanStatus,
        principalAmount: profile.principalAmount,
        servicingFeePercent: Number(
          profile.servicingFeePercent ?? getDefaultServicingFeePercent()
        ),
        autoDistributePayouts: Boolean(profile.autoDistributePayouts),
        investorCount: invMeta.investorCount,
        totalInvestedCapital: invMeta.totalCapital,
        readyInstallmentsCount: readyInstallments.length,
        undistributedTotalUsd,
        distributedTotalUsd,
        installments,
      };
    });

    const summary = {
      loansCount: loans.length,
      readyInstallmentsCount: loans.reduce((s, l) => s + l.readyInstallmentsCount, 0),
      undistributedTotalUsd: Number(
        loans.reduce((s, l) => s + l.undistributedTotalUsd, 0).toFixed(2)
      ),
      distributedTotalUsd: Number(
        loans.reduce((s, l) => s + l.distributedTotalUsd, 0).toFixed(2)
      ),
      autoApproveEnabledCount: loans.filter((l) => l.autoDistributePayouts).length,
      defaultFeePercent: getDefaultServicingFeePercent(),
    };

    return res.status(200).json({
      success: true,
      loans,
      summary,
    });
  } catch (error) {
    return next(error);
  }
};

// POST /api/admin/distributions/preview
export const previewDistribution = async (req, res, next) => {
  try {
    const parsed = previewSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = formatZodErrors(parsed.error);
      return res.status(400).json({
        success: false,
        code: "VALIDATION_ERROR",
        message: Object.values(errors)[0] || "Invalid preview request",
        errors,
      });
    }

    const preview = await getDistributionPreview(parsed.data);
    return res.status(200).json({
      success: true,
      preview,
    });
  } catch (error) {
    return next(error);
  }
};

// POST /api/admin/distributions/execute
export const executeDistribution = async (req, res, next) => {
  try {
    const parsed = executeSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = formatZodErrors(parsed.error);
      return res.status(400).json({
        success: false,
        code: "VALIDATION_ERROR",
        message: Object.values(errors)[0] || "Invalid distribution request",
        errors,
      });
    }

    const result = await executeRepaymentDistribution({
      ...parsed.data,
      actor: req.user,
      isAuto: false,
    });

    return res.status(201).json({
      success: true,
      message: `Distributed $${result.netDistributableUsd.toLocaleString()} net across ${result.payoutsCount} investor(s) (Batch ${result.batchId}).`,
      distribution: result,
    });
  } catch (error) {
    return next(error);
  }
};

// PATCH /api/admin/distributions/loans/:dealId/settings
export const updateDistributionSettings = async (req, res, next) => {
  try {
    const { dealId } = req.params;
    if (!isValidObjectId(dealId)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_ID",
        message: "Invalid deal ID",
      });
    }

    const parsed = settingsSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = formatZodErrors(parsed.error);
      return res.status(400).json({
        success: false,
        code: "VALIDATION_ERROR",
        message: Object.values(errors)[0] || "Invalid settings update",
        errors,
      });
    }

    const update = {};
    if (parsed.data.autoDistributePayouts !== undefined) {
      update.autoDistributePayouts = parsed.data.autoDistributePayouts;
    }
    if (parsed.data.servicingFeePercent !== undefined) {
      update.servicingFeePercent = parsed.data.servicingFeePercent;
    }

    const profile = await LoanServicing.findOneAndUpdate(
      { deal: dealId },
      { $set: update },
      { returnDocument: "after" }
    );

    if (!profile) {
      return res.status(404).json({
        success: false,
        code: "SERVICING_NOT_FOUND",
        message: "Loan servicing profile not found",
      });
    }

    await AuditEvent.create({
      eventType: "AUTO_DISTRIBUTE_TOGGLED",
      entityType: "LoanServicing",
      entityId: profile._id,
      deal: profile.deal,
      actor: req.user._id,
      actorRole: req.user.role,
      actorEmail: req.user.email || "",
      actorName: req.user.name || "Admin",
      summary: `Updated distribution settings for ${profile.loanId}: auto-distribute=${profile.autoDistributePayouts}, fee=${profile.servicingFeePercent}%`,
      metadata: update,
    });

    return res.status(200).json({
      success: true,
      message: "Distribution settings updated",
      settings: {
        dealId: profile.deal,
        loanId: profile.loanId,
        autoDistributePayouts: profile.autoDistributePayouts,
        servicingFeePercent: profile.servicingFeePercent,
      },
    });
  } catch (error) {
    return next(error);
  }
};
