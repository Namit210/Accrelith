
import mongoose from "mongoose";

const dealSchema = new mongoose.Schema(
  {
    dealCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
    },

    borrowerName: {
      type: String,
      required: true,
    },

    assetType: {
      type: String,
      enum: [
        "multifamily",
        "commercial",
        "residential",
        "industrial",
        "other",
      ],
      required: true,
    },

    location: {
      type: String,
      required: true,
    },

    description: {
      type: String,
      default: "",
    },

    targetAPY: {
      type: Number,
      required: true,
      min: 0,
    },

    durationMonths: {
      type: Number,
      required: true,
      min: 1,
    },

    minimumInvestment: {
      type: Number,
      required: true,
      min: 1,
    },

    targetAmount: {
      type: Number,
      required: true,
      min: 1,
    },

    fundedAmount: {
      type: Number,
      default: 0,
      min: 0,
    },

    LTV: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },

    status: {
      type: String,
      enum: ["draft", "pending_review", "open", "funded", "closed", "declined"],
      default: "draft",
      index: true,
    },

    verificationStatus: {
      type: String,
      enum: [
        "pending_verification",
        "in_review",
        "more_info_required",
        "approved",
        "rejected",
      ],
      default: "pending_verification",
      index: true,
    },

    borrowerUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    version: {
      type: Number,
      default: 1,
      min: 1,
    },

    approvedAt: {
      type: Date,
      default: null,
    },

    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

dealSchema.index({ status: 1, createdAt: -1 });
dealSchema.index({ status: 1, assetType: 1, targetAPY: 1 });

const Deal = mongoose.models.Deal || mongoose.model("Deal", dealSchema);

export default Deal;