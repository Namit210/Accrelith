import mongoose from "mongoose";

export const AUDIT_EVENT_TYPES = [
  "TOKEN_SERIES_CREATED",
  "TOKEN_SERIES_CONFIRMED",
  "TOKEN_SERIES_PAUSED",
  "TOKEN_SERIES_RESUMED",
  "TOKEN_SERIES_CANCELLED",
  "DEAL_VERIFICATION_UPDATED",
  "DEAL_VERIFICATION_STATUS_CHANGED",
  "DEAL_VERIFICATION_AUTHORIZED",
  "DEAL_VERIFICATION_ISSUE_RECORDED",
  "DOCUMENT_VERIFICATION_UPDATED",
  "DOCUMENT_VERSION_ADDED",
  "LOAN_SERVICING_CREATED",
  "LOAN_SERVICING_STATUS_CHANGED",
  "REPAYMENT_ITEM_VERIFIED",
  "PERFORMANCE_REPORT_ADDED",
  "COLLATERAL_UPDATED",
  "COVENANT_UPDATED",
  "SERVICING_DOCUMENT_UPLOADED",
  "SERVICING_DOCUMENT_REVIEWED",
  "SERVICING_ALERT_CREATED",
  "SERVICING_ALERT_UPDATED",
  "BORROWER_COMMUNICATION_LOGGED",
  "INVESTOR_UPDATE_PUBLISHED",
  "BLOCKCHAIN_AUDIT_REF_ADDED",
  "PAYMENT_ORDER_CREATED",
  "PAYMENT_VERIFIED",
  "PAYMENT_FAILED",
  "PAYMENT_REFUNDED",
  "BORROWER_REPAYMENT_RECORDED",
  "INVESTOR_PAYOUT_RECORDED",
  "REPAYMENT_DISTRIBUTED",
  "AUTO_DISTRIBUTE_TOGGLED",
  "BLOCKCHAIN_SERIES_DEPLOYED",
  "BLOCKCHAIN_IDENTITY_REGISTERED",
  "BLOCKCHAIN_IDENTITY_REMOVED",
  "BLOCKCHAIN_WALLET_FROZEN",
  "BLOCKCHAIN_TOKENS_MINTED",
  "BLOCKCHAIN_TOKENS_BURNED",
  "BLOCKCHAIN_FORCED_TRANSFER",
  "BLOCKCHAIN_AUDIT_ANCHORED",
  "WALLET_LINKED",
  "BORROWER_PAYOUT_DETAILS_UPDATED",
  "BORROWER_FUNDS_DISBURSED",
];

const auditEventSchema = new mongoose.Schema(
  {
    eventType: {
      type: String,
      enum: AUDIT_EVENT_TYPES,
      required: true,
      index: true,
    },

    entityType: {
      type: String,
      enum: [
        "TokenSeries",
        "Deal",
        "DealVerification",
        "DealDocument",
        "LoanServicing",
        "PaymentTransaction",
      ],
      default: "TokenSeries",
      required: true,
    },

    entityId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
    },

    deal: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Deal",
      required: true,
      index: true,
    },

    tokenSeries: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TokenSeries",
      default: null,
      index: true,
    },

    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    actorRole: {
      type: String,
      trim: true,
      default: "admin",
    },

    actorEmail: {
      type: String,
      trim: true,
      default: "",
    },

    actorName: {
      type: String,
      trim: true,
      default: "",
    },

    summary: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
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

auditEventSchema.index({ deal: 1, createdAt: -1 });
auditEventSchema.index({ tokenSeries: 1, createdAt: -1 });

const AuditEvent =
  mongoose.models.AuditEvent || mongoose.model("AuditEvent", auditEventSchema);

export default AuditEvent;
