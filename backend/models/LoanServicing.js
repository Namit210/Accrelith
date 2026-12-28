import mongoose from "mongoose";

export const LOAN_SERVICING_STATUSES = [
  "active",
  "attention_required",
  "delinquent",
  "restructured",
  "matured",
  "closed",
];

export const REPAYMENT_STRUCTURES = [
  "interest_only_bullet",
  "amortizing",
  "custom",
];

export const REPAYMENT_ITEM_STATUSES = [
  "upcoming",
  "due",
  "paid",
  "partially_paid",
  "overdue",
  "disputed",
];

export const PERFORMANCE_STATUSES = [
  "on_track",
  "watch",
  "requires_attention",
  "critical",
];

export const COLLATERAL_ASSET_TYPES = [
  "commercial_property",
  "residential_property",
  "equipment",
  "business_asset",
  "other",
];

export const INSURANCE_STATUSES = [
  "valid",
  "expiring_soon",
  "expired",
  "missing",
];

export const CONDITION_STATUSES = [
  "good",
  "fair",
  "requires_inspection",
  "impaired",
];

export const LIEN_STATUSES = [
  "perfected",
  "pending",
  "issue_identified",
  "released",
];

export const COVENANT_CATEGORIES = [
  "financial",
  "reporting",
  "insurance",
  "collateral",
  "operational",
  "other",
];

export const COVENANT_STATUSES = [
  "compliant",
  "pending",
  "due",
  "violated",
  "waived",
];

export const ALERT_TYPES = [
  "payment_approaching",
  "payment_overdue",
  "missing_report",
  "covenant_breach",
  "collateral_issue",
  "financial_deterioration",
  "custom",
];

export const ALERT_SEVERITIES = ["low", "medium", "high", "critical"];

export const ALERT_STATUSES = [
  "open",
  "assigned",
  "in_progress",
  "resolved",
  "dismissed",
];

export const COMMUNICATION_DIRECTIONS = ["outbound", "inbound", "internal_note"];
export const COMMUNICATION_CHANNELS = [
  "email",
  "portal_message",
  "phone",
  "meeting",
  "letter",
];
export const COMMUNICATION_CATEGORIES = [
  "missing_document",
  "repayment_reminder",
  "financial_explanation",
  "collateral_update",
  "covenant_notice",
  "repayment_difficulty",
  "general",
];
export const COMMUNICATION_STATUSES = [
  "sent",
  "received",
  "awaiting_reply",
  "closed",
];

export const INVESTOR_UPDATE_TYPES = [
  "monitoring_completed",
  "report_available",
  "collateral_updated",
  "covenant_issue",
  "repayment_issue",
  "recovery_initiated",
  "general_update",
];

export const INVESTOR_UPDATE_BADGES = [
  "on_track",
  "update",
  "attention_required",
  "critical",
  "recovery",
];

// B — Repayment Schedule Monitoring item
const repaymentItemSchema = new mongoose.Schema(
  {
    installmentNumber: { type: Number, required: true, min: 1 },
    dueDate: { type: Date, required: true },
    expectedInterest: { type: Number, required: true, min: 0 },
    expectedPrincipal: { type: Number, required: true, min: 0 },
    expectedTotal: { type: Number, required: true, min: 0 },
    actualReceived: { type: Number, default: 0, min: 0 },
    paymentDate: { type: Date, default: null },
    status: {
      type: String,
      enum: REPAYMENT_ITEM_STATUSES,
      default: "upcoming",
    },
    remainingBalance: { type: Number, required: true, min: 0 },
    verificationNote: { type: String, trim: true, maxlength: 1000, default: "" },
    referenceCode: { type: String, trim: true, maxlength: 80, default: "" },
    onChainRef: { type: String, trim: true, maxlength: 120, default: "" },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    verifiedByName: { type: String, trim: true, default: "" },
    verifiedAt: { type: Date, default: null },
    distributionStatus: {
      type: String,
      enum: ["pending", "partial", "distributed"],
      default: "pending",
    },
    distributedAmount: { type: Number, default: 0, min: 0 },
    platformFeeTotal: { type: Number, default: 0, min: 0 },
    distributedAt: { type: Date, default: null },
    distributedByName: { type: String, trim: true, default: "" },
    distributionBatchId: { type: String, trim: true, default: "" },
  },
  { timestamps: false }
);

// C — Borrower Performance Monitoring report
const performanceReportSchema = new mongoose.Schema(
  {
    reportingPeriod: { type: String, required: true, trim: true, maxlength: 80 },
    status: {
      type: String,
      enum: PERFORMANCE_STATUSES,
      default: "on_track",
    },
    projectProgress: { type: String, trim: true, maxlength: 1000, default: "" },
    revenueSummary: { type: String, trim: true, maxlength: 1000, default: "" },
    cashFlowStatus: { type: String, trim: true, maxlength: 1000, default: "" },
    financialObligationsStatus: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
    observation: { type: String, required: true, trim: true, maxlength: 2500 },
    issuesIdentified: { type: String, trim: true, maxlength: 1500, default: "" },
    supportingDocumentIds: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: "DealDocument",
      default: [],
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    recordedByName: { type: String, trim: true, default: "" },
    recordedByEmail: { type: String, trim: true, default: "" },
    recordedAt: { type: Date, default: Date.now },
    publishedToInvestors: { type: Boolean, default: false },
  },
  { timestamps: false }
);

// D — Collateral item
const collateralItemSchema = new mongoose.Schema(
  {
    assetName: { type: String, required: true, trim: true, maxlength: 160 },
    assetType: {
      type: String,
      enum: COLLATERAL_ASSET_TYPES,
      default: "commercial_property",
    },
    description: { type: String, trim: true, maxlength: 1000, default: "" },
    latestValuation: { type: Number, default: 0, min: 0 },
    previousValuation: { type: Number, default: 0, min: 0 },
    valuationDate: { type: Date, default: null },
    insuranceProvider: { type: String, trim: true, maxlength: 160, default: "" },
    insuranceStatus: {
      type: String,
      enum: INSURANCE_STATUSES,
      default: "valid",
    },
    insuranceExpiryDate: { type: Date, default: null },
    conditionStatus: {
      type: String,
      enum: CONDITION_STATUSES,
      default: "good",
    },
    lastInspectionDate: { type: Date, default: null },
    lienStatus: {
      type: String,
      enum: LIEN_STATUSES,
      default: "perfected",
    },
    ownershipNotes: { type: String, trim: true, maxlength: 1000, default: "" },
    valueChangeNotes: { type: String, trim: true, maxlength: 1000, default: "" },
    updatedByName: { type: String, trim: true, default: "" },
    updatedAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

// D — Covenant item
const covenantItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    category: {
      type: String,
      enum: COVENANT_CATEGORIES,
      default: "financial",
    },
    threshold: { type: String, trim: true, maxlength: 120, default: "" },
    currentValue: { type: String, trim: true, maxlength: 120, default: "" },
    dueDate: { type: Date, default: null },
    status: {
      type: String,
      enum: COVENANT_STATUSES,
      default: "compliant",
    },
    notes: { type: String, trim: true, maxlength: 1000, default: "" },
    lastCheckedByName: { type: String, trim: true, default: "" },
    lastCheckedAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

// F — Alerts & Risk Monitoring item
const alertItemSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ALERT_TYPES,
      required: true,
    },
    severity: {
      type: String,
      enum: ALERT_SEVERITIES,
      default: "medium",
    },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    trigger: { type: String, trim: true, maxlength: 500, default: "" },
    status: {
      type: String,
      enum: ALERT_STATUSES,
      default: "open",
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    assignedToName: { type: String, trim: true, default: "" },
    resolutionNotes: { type: String, trim: true, maxlength: 1500, default: "" },
    autoGenerated: { type: Boolean, default: false },
    dedupeKey: { type: String, trim: true, default: "" },
    createdAt: { type: Date, default: Date.now },
    resolvedAt: { type: Date, default: null },
    resolvedByName: { type: String, trim: true, default: "" },
  },
  { timestamps: false }
);

// G — Borrower Communication log item
const communicationItemSchema = new mongoose.Schema(
  {
    direction: {
      type: String,
      enum: COMMUNICATION_DIRECTIONS,
      default: "outbound",
    },
    channel: {
      type: String,
      enum: COMMUNICATION_CHANNELS,
      default: "email",
    },
    category: {
      type: String,
      enum: COMMUNICATION_CATEGORIES,
      default: "general",
    },
    subject: { type: String, required: true, trim: true, maxlength: 200 },
    message: { type: String, required: true, trim: true, maxlength: 3000 },
    participants: { type: String, trim: true, maxlength: 300, default: "" },
    status: {
      type: String,
      enum: COMMUNICATION_STATUSES,
      default: "sent",
    },
    visibleToBorrower: { type: Boolean, default: true },
    loggedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    loggedByName: { type: String, trim: true, default: "" },
    loggedByEmail: { type: String, trim: true, default: "" },
    loggedAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

// Section 4 — Investor-facing servicing update
const investorUpdateSchema = new mongoose.Schema(
  {
    eventType: {
      type: String,
      enum: INVESTOR_UPDATE_TYPES,
      default: "monitoring_completed",
    },
    statusBadge: {
      type: String,
      enum: INVESTOR_UPDATE_BADGES,
      default: "update",
    },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    summary: { type: String, required: true, trim: true, maxlength: 2000 },
    actionsTaken: {
      type: [String],
      default: [],
    },
    nextUpdate: { type: String, trim: true, maxlength: 200, default: "" },
    published: { type: Boolean, default: true },
    publishedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    publishedByName: { type: String, trim: true, default: "" },
    publishedAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

// Section 5 — Optional blockchain audit references (tamper-evident hashes/events)
const onChainAuditRefSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true, maxlength: 160 },
    eventType: { type: String, trim: true, maxlength: 100, default: "audit_hash" },
    network: { type: String, trim: true, maxlength: 80, default: "Demo Registry (Illustrative)" },
    txHash: { type: String, required: true, trim: true, maxlength: 140 },
    note: { type: String, trim: true, maxlength: 500, default: "" },
    recordedByName: { type: String, trim: true, default: "" },
    recordedAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

const loanServicingSchema = new mongoose.Schema(
  {
    loanId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },

    deal: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Deal",
      required: true,
      unique: true,
      index: true,
    },

    borrowerName: { type: String, required: true, trim: true },
    dealName: { type: String, required: true, trim: true },

    principalAmount: { type: Number, required: true, min: 0 },
    outstandingAmount: { type: Number, required: true, min: 0 },
    interestRate: { type: Number, required: true, min: 0 },
    durationMonths: { type: Number, required: true, min: 1 },

    repaymentStructure: {
      type: String,
      enum: REPAYMENT_STRUCTURES,
      default: "interest_only_bullet",
    },

    startDate: { type: Date, required: true },
    maturityDate: { type: Date, required: true },
    nextPaymentDate: { type: Date, default: null },

    loanStatus: {
      type: String,
      enum: LOAN_SERVICING_STATUSES,
      default: "active",
      index: true,
    },

    servicingFeePercent: {
      type: Number,
      default: () => {
        const val = Number(process.env.PLATFORM_SERVICING_FEE_PERCENT ?? 1.5);
        return Number.isFinite(val) && val >= 0 && val <= 25 ? val : 1.5;
      },
      min: 0,
      max: 25,
    },

    autoDistributePayouts: {
      type: Boolean,
      default: false,
    },

    summaryNotes: { type: String, trim: true, maxlength: 2000, default: "" },

    assignedOfficer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    assignedOfficerName: { type: String, trim: true, default: "" },
    assignedOfficerEmail: { type: String, trim: true, default: "" },

    repaymentSchedule: {
      type: [repaymentItemSchema],
      default: [],
    },
    performanceReports: {
      type: [performanceReportSchema],
      default: [],
    },
    collaterals: {
      type: [collateralItemSchema],
      default: [],
    },
    covenants: {
      type: [covenantItemSchema],
      default: [],
    },
    alerts: {
      type: [alertItemSchema],
      default: [],
    },
    communications: {
      type: [communicationItemSchema],
      default: [],
    },
    investorUpdates: {
      type: [investorUpdateSchema],
      default: [],
    },
    onChainAuditRefs: {
      type: [onChainAuditRefSchema],
      default: [],
    },

    lastMonitoredAt: { type: Date, default: null },
    lastMonitoredByName: { type: String, trim: true, default: "" },
  },
  {
    timestamps: true,
  }
);

loanServicingSchema.index({ loanStatus: 1, nextPaymentDate: 1 });

const LoanServicing =
  mongoose.models.LoanServicing ||
  mongoose.model("LoanServicing", loanServicingSchema);

export default LoanServicing;
