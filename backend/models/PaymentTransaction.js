import mongoose from "mongoose";

export const PAYMENT_TYPES = ["investment", "repayment", "payout", "disbursement", "refund"];
export const PAYMENT_PROVIDERS = ["razorpay", "razorpay_sandbox", "simulated"];
export const PAYMENT_STATUSES = [
  "created",
  "authorized",
  "captured",
  "failed",
  "refunded",
];

const paymentTransactionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    role: {
      type: String,
      enum: ["investor", "borrower", "admin"],
      required: true,
    },

    type: {
      type: String,
      enum: PAYMENT_TYPES,
      required: true,
      index: true,
    },

    provider: {
      type: String,
      enum: PAYMENT_PROVIDERS,
      required: true,
      index: true,
    },

    status: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: "created",
      index: true,
    },

    amount: {
      type: Number,
      required: true,
      min: 0.01,
    },

    amountSubunits: {
      type: Number,
      required: true,
      min: 1,
    },

    currency: {
      type: String,
      default: "INR",
      uppercase: true,
      trim: true,
    },

    // Settlement-equivalent amount applied to deal/loan principal (USD ledger basis)
    dealAmount: {
      type: Number,
      default: null,
      min: 0,
    },

    dealCurrency: {
      type: String,
      default: "USD",
      uppercase: true,
      trim: true,
    },

    exchangeRate: {
      type: Number,
      default: 1,
      min: 0.0001,
    },

    deal: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Deal",
      default: null,
      index: true,
    },

    investment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Investment",
      default: null,
    },

    loanServicing: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "LoanServicing",
      default: null,
    },

    repaymentItemId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },

    installmentNumber: {
      type: Number,
      default: null,
      min: 1,
    },

    repaymentItemIds: {
      type: [mongoose.Schema.Types.ObjectId],
      default: [],
    },

    distributionBatchId: {
      type: String,
      trim: true,
      default: null,
      index: true,
    },

    grossShareAmount: {
      type: Number,
      default: null,
      min: 0,
    },

    platformFeePercent: {
      type: Number,
      default: null,
      min: 0,
      max: 25,
    },

    platformFeeAmount: {
      type: Number,
      default: null,
      min: 0,
    },

    ownershipPercent: {
      type: Number,
      default: null,
      min: 0,
      max: 100,
    },

    receipt: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 64,
    },

    razorpayOrderId: {
      type: String,
      trim: true,
      default: undefined,
    },

    razorpayPaymentId: {
      type: String,
      trim: true,
      default: undefined,
    },

    razorpaySignature: {
      type: String,
      trim: true,
      default: null,
      select: false,
    },

    razorpayRefundId: {
      type: String,
      trim: true,
      default: null,
    },

    method: {
      type: String,
      trim: true,
      default: "",
      maxlength: 40,
    },

    description: {
      type: String,
      trim: true,
      default: "",
      maxlength: 240,
    },

    note: {
      type: String,
      trim: true,
      default: "",
      maxlength: 240,
    },

    failureReason: {
      type: String,
      trim: true,
      default: "",
      maxlength: 300,
    },

    refundReason: {
      type: String,
      trim: true,
      default: "",
      maxlength: 300,
    },

    verifiedAt: {
      type: Date,
      default: null,
    },

    capturedAt: {
      type: Date,
      default: null,
    },

    refundedAt: {
      type: Date,
      default: null,
    },

    processedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

paymentTransactionSchema.index({ user: 1, createdAt: -1 });
paymentTransactionSchema.index({ deal: 1, type: 1, status: 1 });
paymentTransactionSchema.index({ status: 1, createdAt: -1 });
paymentTransactionSchema.index(
  { razorpayOrderId: 1 },
  { unique: true, partialFilterExpression: { razorpayOrderId: { $type: "string" } } }
);
paymentTransactionSchema.index(
  { razorpayPaymentId: 1 },
  { unique: true, partialFilterExpression: { razorpayPaymentId: { $type: "string" } } }
);

const PaymentTransaction =
  mongoose.models.PaymentTransaction ||
  mongoose.model("PaymentTransaction", paymentTransactionSchema);

export default PaymentTransaction;
