import Deal from "../models/Deal.js";
import TokenSeries from "../models/TokenSeries.js";
import { serializePublicTokenSeries } from "./tokenSeriesController.js";
import {
  dealsQuerySchema,
  escapeRegex,
  formatZodErrors,
  isValidObjectId,
} from "../utils/validation.js";

const PUBLIC_DEAL_PROJECTION =
  "dealCode title borrowerName assetType location description targetAPY durationMonths minimumInvestment targetAmount fundedAmount LTV status version createdAt updatedAt";

// Get publicly available open deals with validated filtering, sorting and pagination
export const getDeals = async (req, res, next) => {
  try {
    const parsed = dealsQuerySchema.safeParse(req.query);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        code: "VALIDATION_ERROR",
        message: "Invalid marketplace query parameters",
        errors: formatZodErrors(parsed.error),
      });
    }

    const { q, assetType, minAPY, sort, page, limit } = parsed.data;

    const matchFilter = { status: "open" };

    if (assetType !== "all") {
      matchFilter.assetType = assetType;
    }

    if (typeof minAPY === "number") {
      matchFilter.targetAPY = { $gte: minAPY };
    }

    if (q) {
      const regex = new RegExp(escapeRegex(q), "i");
      matchFilter.$or = [
        { title: regex },
        { location: regex },
        { dealCode: regex },
        { borrowerName: regex },
      ];
    }

    const skip = (page - 1) * limit;

    let deals;
    let total;

    if (sort === "funding") {
      const [aggResult, totalCount] = await Promise.all([
        Deal.aggregate([
          { $match: matchFilter },
          {
            $addFields: {
              fundingProgressRatio: {
                $cond: [
                  { $gt: ["$targetAmount", 0] },
                  { $divide: ["$fundedAmount", "$targetAmount"] },
                  0,
                ],
              },
            },
          },
          { $sort: { fundingProgressRatio: -1, _id: -1 } },
          { $skip: skip },
          { $limit: limit },
          {
            $project: {
              dealCode: 1,
              title: 1,
              borrowerName: 1,
              assetType: 1,
              location: 1,
              description: 1,
              targetAPY: 1,
              durationMonths: 1,
              minimumInvestment: 1,
              targetAmount: 1,
              fundedAmount: 1,
              LTV: 1,
              status: 1,
              version: 1,
              createdAt: 1,
              updatedAt: 1,
            },
          },
        ]),
        Deal.countDocuments(matchFilter),
      ]);
      deals = aggResult;
      total = totalCount;
    } else {
      const sortMap = {
        newest: { createdAt: -1, _id: -1 },
        "apy-high": { targetAPY: -1, _id: -1 },
        "apy-low": { targetAPY: 1, _id: -1 },
      };

      const [docs, totalCount] = await Promise.all([
        Deal.find(matchFilter)
          .select(PUBLIC_DEAL_PROJECTION)
          .sort(sortMap[sort])
          .skip(skip)
          .limit(limit)
          .lean(),
        Deal.countDocuments(matchFilter),
      ]);
      deals = docs;
      total = totalCount;
    }

    const dealIds = deals.map((d) => d._id);
    const visibleSeries = dealIds.length
      ? await TokenSeries.find({
          deal: { $in: dealIds },
          status: { $in: ["active", "paused"] },
        }).lean()
      : [];

    const seriesByDealAndVersion = new Map(
      visibleSeries.map((s) => [`${s.deal}:${Number(s.dealVersion || 1)}`, s])
    );

    const enrichedDeals = deals.map((deal) => {
      const matched = seriesByDealAndVersion.get(
        `${deal._id}:${Number(deal.version || 1)}`
      );
      return {
        ...deal,
        tokenSeries: serializePublicTokenSeries(matched),
      };
    });

    return res.status(200).json({
      success: true,
      count: enrichedDeals.length,
      total,
      page,
      limit,
      deals: enrichedDeals,
    });
  } catch (error) {
    return next(error);
  }
};

// Get one open published deal by its MongoDB ObjectId
export const getDealById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_ID",
        message: "Invalid deal identifier",
      });
    }

    const deal = await Deal.findOne({
      _id: id,
      status: "open",
    })
      .select(PUBLIC_DEAL_PROJECTION)
      .lean();

    if (!deal) {
      return res.status(404).json({
        success: false,
        code: "DEAL_NOT_FOUND",
        message: "Deal not found",
      });
    }

    const dealVersion = Number(deal.version || 1);
    const series = await TokenSeries.findOne({
      deal: deal._id,
      dealVersion,
      status: { $in: ["active", "paused"] },
    }).lean();

    return res.status(200).json({
      success: true,
      deal: {
        ...deal,
        tokenSeries: serializePublicTokenSeries(series),
      },
    });
  } catch (error) {
    return next(error);
  }
};

// Aggregate marketplace statistics across eligible open deals
export const getDealStats = async (req, res, next) => {
  try {
    const stats = await Deal.aggregate([
      {
        $match: {
          status: "open",
        },
      },
      {
        $group: {
          _id: null,
          totalDeals: { $sum: 1 },
          totalTargetFunding: { $sum: "$targetAmount" },
          totalFunded: { $sum: "$fundedAmount" },
          averageAPY: { $avg: "$targetAPY" },
          averageLTV: { $avg: "$LTV" },
        },
      },
      {
        $project: {
          _id: 0,
          totalDeals: 1,
          totalTargetFunding: 1,
          totalFunded: 1,
          averageAPY: { $round: ["$averageAPY", 2] },
          averageLTV: { $round: ["$averageLTV", 2] },
        },
      },
    ]);

    return res.status(200).json({
      success: true,
      currency: "USD",
      asOf: new Date().toISOString(),
      stats: stats[0] || {
        totalDeals: 0,
        totalTargetFunding: 0,
        totalFunded: 0,
        averageAPY: 0,
        averageLTV: 0,
      },
    });
  } catch (error) {
    return next(error);
  }
};
