import mongoose from "mongoose";

const tokenSeriesSchema = new mongoose.Schema(
  {
    deal: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Deal",
      required: true,
      index: true,
    },

    dealCode: {
      type: String,
      required: true,
      trim: true,
    },

    dealVersion: {
      type: Number,
      required: true,
      default: 1,
      min: 1,
    },

    seriesCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    seriesName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },

    symbol: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 24,
    },

    totalIllustrativePrincipal: {
      type: Number,
      required: true,
      min: 1,
    },

    unitCount: {
      type: Number,
      required: true,
      min: 1,
    },

    unitDenomination: {
      type: Number,
      required: true,
      min: 0.01,
    },

    currency: {
      type: String,
      default: "USD",
      uppercase: true,
      trim: true,
    },

    status: {
      type: String,
      enum: ["draft", "active", "paused", "cancelled"],
      default: "draft",
      index: true,
    },

    isSimulation: {
      type: Boolean,
      default: true,
      immutable: true,
    },

    isLiveOffer: {
      type: Boolean,
      default: false,
      immutable: true,
    },

    simulationDisclaimer: {
      type: String,
      default:
        "Simulation only — illustrative demo token series, not a live securities offer.",
    },

    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    confirmedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    confirmedAt: {
      type: Date,
      default: null,
    },

    pausedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    pausedAt: {
      type: Date,
      default: null,
    },

    cancelledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    cancelledAt: {
      type: Date,
      default: null,
    },

    statusReason: {
      type: String,
      trim: true,
      maxlength: 300,
      default: "",
    },

    // On-chain ERC-3643-style deployment metadata
    chainEnabled: {
      type: Boolean,
      default: false,
    },

    chainNetwork: {
      type: String,
      trim: true,
      default: "",
    },

    chainId: {
      type: Number,
      default: null,
    },

    contractAddress: {
      type: String,
      trim: true,
      default: "",
    },

    deployTxHash: {
      type: String,
      trim: true,
      default: "",
    },

    deployedAt: {
      type: Date,
      default: null,
    },

    totalMintedUnits: {
      type: Number,
      default: 0,
      min: 0,
    },

    totalBurnedUnits: {
      type: Number,
      default: 0,
      min: 0,
    },

    explorerBaseUrl: {
      type: String,
      trim: true,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

// Only one non-cancelled demo series may exist per deal/version at a time
tokenSeriesSchema.index(
  { deal: 1, dealVersion: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ["draft", "active", "paused"] },
    },
  }
);
tokenSeriesSchema.index({ deal: 1, createdAt: -1 });

const TokenSeries =
  mongoose.models.TokenSeries ||
  mongoose.model("TokenSeries", tokenSeriesSchema);

export default TokenSeries;
