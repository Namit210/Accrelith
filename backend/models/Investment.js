import mongoose from "mongoose";

const investmentSchema = new mongoose.Schema(
  {
    investor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    deal: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Deal",
      required: true,
      index: true,
    },

    amount: {
      type: Number,
      required: true,
      min: 1,
    },

    status: {
      type: String,
      enum: ["simulated", "pending_payment", "confirmed", "failed", "refunded"],
      default: "simulated",
    },

    paymentProvider: {
      type: String,
      enum: ["simulated", "razorpay", "razorpay_sandbox"],
      default: "simulated",
    },

    paymentTransaction: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "PaymentTransaction",
      default: null,
    },

    razorpayOrderId: {
      type: String,
      trim: true,
      default: null,
    },

    razorpayPaymentId: {
      type: String,
      trim: true,
      default: null,
    },

    currency: {
      type: String,
      default: "USD",
      uppercase: true,
      trim: true,
    },

    note: {
      type: String,
      trim: true,
      maxlength: 200,
      default: "",
    },

    tokenSeries: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TokenSeries",
      default: null,
    },

    simulatedUnits: {
      type: Number,
      default: null,
      min: 0,
    },
  },
  {
    timestamps: true,
  }
);

investmentSchema.index({ investor: 1, createdAt: -1 });
investmentSchema.index({ deal: 1, createdAt: -1 });

const Investment =
  mongoose.models.Investment || mongoose.model("Investment", investmentSchema);

export default Investment;
