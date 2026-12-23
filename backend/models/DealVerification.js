import mongoose from "mongoose";

export const VERIFICATION_STATUSES = [
  "pending_verification",
  "in_review",
  "more_info_required",
  "approved",
  "rejected",
];

export const ITEM_CHECK_STATUSES = [
  "pending",
  "verified",
  "issue_found",
  "more_info_required",
  "not_applicable",
];

export const RISK_LEVELS = ["unassessed", "low", "medium", "high", "critical"];

const checkItemSchema = new mongoose.Schema(
  {
    value: { type: String, trim: true, maxlength: 2000, default: "" },
    status: {
      type: String,
      enum: ITEM_CHECK_STATUSES,
      default: "pending",
    },
    notes: { type: String, trim: true, maxlength: 1000, default: "" },
    checkedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    checkedByName: { type: String, trim: true, default: "" },
    checkedByEmail: { type: String, trim: true, default: "" },
    checkedAt: { type: Date, default: null },
  },
  { _id: false }
);

const riskDimensionSchema = new mongoose.Schema(
  {
    level: {
      type: String,
      enum: RISK_LEVELS,
      default: "unassessed",
    },
    notes: { type: String, trim: true, maxlength: 1000, default: "" },
    assessedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    assessedByName: { type: String, trim: true, default: "" },
    assessedByEmail: { type: String, trim: true, default: "" },
    assessedAt: { type: Date, default: null },
  },
  { _id: false }
);

const issueRecordSchema = new mongoose.Schema(
  {
    section: {
      type: String,
      enum: ["borrower", "property", "financial", "legal", "document", "risk"],
      required: true,
    },
    itemKey: { type: String, trim: true, default: "" },
    itemLabel: { type: String, trim: true, default: "" },
    status: {
      type: String,
      enum: ["issue_found", "more_info_required", "rejected"],
      default: "issue_found",
    },
    description: { type: String, trim: true, maxlength: 1000, default: "" },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    recordedByName: { type: String, trim: true, default: "" },
    recordedByEmail: { type: String, trim: true, default: "" },
    recordedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const dealVerificationSchema = new mongoose.Schema(
  {
    deal: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Deal",
      required: true,
      unique: true,
      index: true,
    },

    status: {
      type: String,
      enum: VERIFICATION_STATUSES,
      default: "pending_verification",
      index: true,
    },

    // A — Borrower Verification
    borrower: {
      fullName: { type: checkItemSchema, default: () => ({}) },
      businessName: { type: checkItemSchema, default: () => ({}) },
      taxDetails: { type: checkItemSchema, default: () => ({}) },
      financialHistory: { type: checkItemSchema, default: () => ({}) },
    },

    // B — Property Verification
    property: {
      ownership: { type: checkItemSchema, default: () => ({}) },
      address: { type: checkItemSchema, default: () => ({}) },
      marketValue: { type: checkItemSchema, default: () => ({}) },
      titleVerification: { type: checkItemSchema, default: () => ({}) },
      existingMortgageCheck: { type: checkItemSchema, default: () => ({}) },
      propertyCondition: { type: checkItemSchema, default: () => ({}) },
      insurance: { type: checkItemSchema, default: () => ({}) },
    },

    // C — Financial Verification
    financial: {
      financialStatements: { type: checkItemSchema, default: () => ({}) },
      existingLiabilities: { type: checkItemSchema, default: () => ({}) },
      incomeAndCashFlow: { type: checkItemSchema, default: () => ({}) },
      repaymentSource: { type: checkItemSchema, default: () => ({}) },
      ltvRatio: { type: checkItemSchema, default: () => ({}) },
      debtRepaymentCapacity: { type: checkItemSchema, default: () => ({}) },
    },

    // D — Legal and Security Verification
    legal: {
      spvUsed: { type: Boolean, default: false },
      loanAgreement: { type: checkItemSchema, default: () => ({}) },
      securityAgreement: { type: checkItemSchema, default: () => ({}) },
      titleAndLienSearch: { type: checkItemSchema, default: () => ({}) },
      borrowerAuthorization: { type: checkItemSchema, default: () => ({}) },
      spvDocs: { type: checkItemSchema, default: () => ({}) },
      securityRegistration: { type: checkItemSchema, default: () => ({}) },
      legalOpinion: { type: checkItemSchema, default: () => ({}) },
      regulatoryDocs: { type: checkItemSchema, default: () => ({}) },
    },

    // F — Risk Assessment & Internal Notes
    risk: {
      borrower: { type: riskDimensionSchema, default: () => ({}) },
      property: { type: riskDimensionSchema, default: () => ({}) },
      financial: { type: riskDimensionSchema, default: () => ({}) },
      legal: { type: riskDimensionSchema, default: () => ({}) },
      overall: { type: riskDimensionSchema, default: () => ({}) },
      internalNotes: { type: String, trim: true, maxlength: 4000, default: "" },
    },

    // Consolidated active issues found across sections A-D
    issuesFound: {
      type: [issueRecordSchema],
      default: [],
    },

    // Final decision & authorization evidence
    decision: {
      reason: { type: String, trim: true, maxlength: 2000, default: "" },
      internalNotes: { type: String, trim: true, maxlength: 4000, default: "" },
      publishedOnApprove: { type: Boolean, default: false },
      authorizedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
      },
      authorizedByName: { type: String, trim: true, default: "" },
      authorizedByEmail: { type: String, trim: true, default: "" },
      authorizedAt: { type: Date, default: null },
    },

    lastReviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    lastReviewedByName: { type: String, trim: true, default: "" },
    lastReviewedByEmail: { type: String, trim: true, default: "" },
    lastReviewedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
  }
);

dealVerificationSchema.index({ status: 1, updatedAt: -1 });

const DealVerification =
  mongoose.models.DealVerification ||
  mongoose.model("DealVerification", dealVerificationSchema);

export default DealVerification;
