import { z } from "zod";
import {
  ALERT_SEVERITIES,
  ALERT_STATUSES,
  ALERT_TYPES,
  COLLATERAL_ASSET_TYPES,
  COMMUNICATION_CATEGORIES,
  COMMUNICATION_CHANNELS,
  COMMUNICATION_DIRECTIONS,
  COMMUNICATION_STATUSES,
  CONDITION_STATUSES,
  COVENANT_CATEGORIES,
  COVENANT_STATUSES,
  INSURANCE_STATUSES,
  INVESTOR_UPDATE_BADGES,
  INVESTOR_UPDATE_TYPES,
  LIEN_STATUSES,
  LOAN_SERVICING_STATUSES,
  PERFORMANCE_STATUSES,
  REPAYMENT_ITEM_STATUSES,
  REPAYMENT_STRUCTURES,
} from "../models/LoanServicing.js";

const optionalDateString = z
  .union([z.string().trim(), z.date(), z.null()])
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null || val === "") return null;
    const d = val instanceof Date ? val : new Date(val);
    return Number.isNaN(d.getTime()) ? "INVALID" : d;
  })
  .refine((val) => val !== "INVALID", "Please provide a valid date");

export const SERVICING_DOC_CATEGORIES = [
  "monthly_financial",
  "quarterly_report",
  "bank_statement",
  "valuation_update",
  "insurance",
  "inspection_report",
  "compliance_certificate",
  "financial",
  "property",
  "legal",
  "loan_summary",
  "due_diligence",
  "other",
];

export const servicingQuerySchema = z.object({
  status: z
    .enum(["all", ...LOAN_SERVICING_STATUSES])
    .optional()
    .default("all"),
  q: z.string().trim().max(100).optional().default(""),
});

export const createServicingProfileSchema = z.object({
  loanId: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{3,24}$/, "Loan ID must be 3-24 alphanumeric/hyphen characters")
    .optional(),
  startDate: optionalDateString,
  repaymentStructure: z
    .enum(REPAYMENT_STRUCTURES)
    .optional()
    .default("interest_only_bullet"),
  summaryNotes: z.string().trim().max(2000).optional().default(""),
});

export const updateLoanStatusSchema = z.object({
  loanStatus: z.enum(LOAN_SERVICING_STATUSES),
  summaryNotes: z.string().trim().max(2000).optional(),
  assignedOfficerId: z.string().trim().nullable().optional(),
  publishInvestorUpdate: z.boolean().optional().default(false),
  investorSummary: z.string().trim().max(2000).optional(),
});

export const updateRepaymentItemSchema = z.object({
  actualReceived: z.coerce.number().min(0).max(1000000000).optional(),
  paymentDate: optionalDateString,
  status: z.enum(REPAYMENT_ITEM_STATUSES),
  verificationNote: z.string().trim().max(1000).optional().default(""),
  referenceCode: z.string().trim().max(80).optional().default(""),
  onChainRef: z.string().trim().max(120).optional().default(""),
  publishToInvestors: z.boolean().optional().default(false),
});

export const performanceReportSchema = z.object({
  reportingPeriod: z
    .string({ error: "Reporting period is required" })
    .trim()
    .min(2, "Reporting period is required")
    .max(80),
  status: z.enum(PERFORMANCE_STATUSES).default("on_track"),
  projectProgress: z.string().trim().max(1000).optional().default(""),
  revenueSummary: z.string().trim().max(1000).optional().default(""),
  cashFlowStatus: z.string().trim().max(1000).optional().default(""),
  financialObligationsStatus: z.string().trim().max(1000).optional().default(""),
  observation: z
    .string({ error: "Servicing observation is required" })
    .trim()
    .min(5, "Observation must be at least 5 characters")
    .max(2500),
  issuesIdentified: z.string().trim().max(1500).optional().default(""),
  supportingDocumentIds: z.array(z.string().trim()).max(20).optional().default([]),
  publishToInvestors: z.boolean().optional().default(false),
  investorNextUpdate: z.string().trim().max(200).optional().default(""),
});

export const collateralItemSchema = z.object({
  assetName: z.string().trim().min(2, "Asset name is required").max(160),
  assetType: z.enum(COLLATERAL_ASSET_TYPES).default("commercial_property"),
  description: z.string().trim().max(1000).optional().default(""),
  latestValuation: z.coerce.number().min(0).max(100000000000).default(0),
  previousValuation: z.coerce.number().min(0).max(100000000000).optional(),
  valuationDate: optionalDateString,
  insuranceProvider: z.string().trim().max(160).optional().default(""),
  insuranceStatus: z.enum(INSURANCE_STATUSES).default("valid"),
  insuranceExpiryDate: optionalDateString,
  conditionStatus: z.enum(CONDITION_STATUSES).default("good"),
  lastInspectionDate: optionalDateString,
  lienStatus: z.enum(LIEN_STATUSES).default("perfected"),
  ownershipNotes: z.string().trim().max(1000).optional().default(""),
  valueChangeNotes: z.string().trim().max(1000).optional().default(""),
  publishToInvestors: z.boolean().optional().default(false),
});

export const covenantItemSchema = z.object({
  name: z.string().trim().min(2, "Covenant name is required").max(160),
  category: z.enum(COVENANT_CATEGORIES).default("financial"),
  threshold: z.string().trim().max(120).optional().default(""),
  currentValue: z.string().trim().max(120).optional().default(""),
  dueDate: optionalDateString,
  status: z.enum(COVENANT_STATUSES).default("compliant"),
  notes: z.string().trim().max(1000).optional().default(""),
  publishToInvestors: z.boolean().optional().default(false),
});

export const servicingDocumentSchema = z.object({
  title: z.string().trim().min(2, "Title is required").max(120),
  category: z.enum(SERVICING_DOC_CATEGORIES, {
    error: "Please select a valid document category",
  }),
  description: z.string().trim().max(500).optional().default(""),
  fileName: z.string().trim().min(3, "File name is required").max(120),
  fileType: z.string().trim().min(1).max(20).optional().default("PDF"),
  fileSize: z.coerce.number().int().min(0).max(500000000).optional().default(250000),
  visibility: z.enum(["public", "investors", "admin"]).optional().default("investors"),
  isPublished: z.boolean().optional().default(false),
  submittedByName: z.string().trim().max(120).optional().default(""),
  submittedByRole: z
    .enum(["borrower", "admin", "servicing_officer", "other"])
    .optional()
    .default("borrower"),
  documentHash: z.string().trim().max(128).optional().default(""),
});

export const reviewServicingDocumentSchema = z.object({
  verificationStatus: z.enum([
    "pending_review",
    "verified",
    "rejected",
    "more_info_required",
  ]),
  adminComments: z.string().trim().max(2000).optional().default(""),
  isPublished: z.boolean().optional(),
  visibility: z.enum(["public", "investors", "admin"]).optional(),
  publishToInvestors: z.boolean().optional().default(false),
});

export const createAlertSchema = z.object({
  type: z.enum(ALERT_TYPES).default("custom"),
  severity: z.enum(ALERT_SEVERITIES).default("medium"),
  title: z.string().trim().min(3, "Alert title is required").max(160),
  trigger: z.string().trim().max(500).optional().default(""),
  assignedToId: z.string().trim().nullable().optional(),
});

export const updateAlertSchema = z.object({
  status: z.enum(ALERT_STATUSES).optional(),
  severity: z.enum(ALERT_SEVERITIES).optional(),
  assignedToId: z.string().trim().nullable().optional(),
  resolutionNotes: z.string().trim().max(1500).optional(),
});

export const communicationSchema = z.object({
  direction: z.enum(COMMUNICATION_DIRECTIONS).default("outbound"),
  channel: z.enum(COMMUNICATION_CHANNELS).default("email"),
  category: z.enum(COMMUNICATION_CATEGORIES).default("general"),
  subject: z.string().trim().min(3, "Subject is required").max(200),
  message: z.string().trim().min(5, "Message must be at least 5 characters").max(3000),
  participants: z.string().trim().max(300).optional().default(""),
  status: z.enum(COMMUNICATION_STATUSES).default("sent"),
  visibleToBorrower: z.boolean().optional().default(true),
  publishToInvestors: z.boolean().optional().default(false),
});

export const investorUpdateSchema = z.object({
  eventType: z.enum(INVESTOR_UPDATE_TYPES).default("general_update"),
  statusBadge: z.enum(INVESTOR_UPDATE_BADGES).default("update"),
  title: z.string().trim().min(3, "Title is required").max(160),
  summary: z.string().trim().min(10, "Summary must be at least 10 characters").max(2000),
  actionsTaken: z.array(z.string().trim().min(1).max(300)).max(15).optional().default([]),
  nextUpdate: z.string().trim().max(200).optional().default(""),
  published: z.boolean().optional().default(true),
});

export const onChainAuditRefSchema = z.object({
  label: z.string().trim().min(3, "Label is required").max(160),
  eventType: z.string().trim().max(100).optional().default("audit_hash"),
  network: z.string().trim().max(80).optional().default("Demo Registry (Illustrative)"),
  txHash: z.string().trim().min(6, "Hash or reference is required").max(140),
  note: z.string().trim().max(500).optional().default(""),
});

function roundCurrency(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function addMonths(date, months) {
  const result = new Date(date);
  const day = result.getUTCDate();
  result.setUTCMonth(result.getUTCMonth() + months);
  if (result.getUTCDate() !== day) {
    result.setUTCDate(0);
  }
  return result;
}

/**
 * Generates a repayment schedule for monitoring.
 * Default structure: monthly interest payments with principal repayment at maturity.
 */
export function generateRepaymentSchedule({
  principalAmount,
  interestRate,
  durationMonths,
  startDate = new Date(),
  structure = "interest_only_bullet",
  now = new Date(),
}) {
  const principal = roundCurrency(principalAmount);
  const months = Math.max(1, Math.floor(Number(durationMonths) || 12));
  const annualRate = Number(interestRate) || 0;
  const monthlyRate = annualRate / 100 / 12;
  const start = new Date(startDate);
  const schedule = [];

  let balance = principal;
  let fixedPayment = 0;

  if (structure === "amortizing") {
    if (monthlyRate === 0) {
      fixedPayment = principal / months;
    } else {
      fixedPayment =
        (principal * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -months));
    }
  }

  for (let i = 1; i <= months; i += 1) {
    const dueDate = addMonths(start, i);
    let expectedInterest = roundCurrency(balance * monthlyRate);
    let expectedPrincipal = 0;

    if (structure === "amortizing") {
      if (i === months) {
        expectedPrincipal = roundCurrency(balance);
      } else {
        expectedPrincipal = roundCurrency(Math.min(balance, fixedPayment - expectedInterest));
      }
    } else {
      // interest_only_bullet (or custom fallback)
      expectedInterest = roundCurrency(principal * monthlyRate);
      expectedPrincipal = i === months ? roundCurrency(balance) : 0;
    }

    balance = roundCurrency(Math.max(0, balance - expectedPrincipal));
    const expectedTotal = roundCurrency(expectedInterest + expectedPrincipal);

    const diffDays = (dueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
    let status = "upcoming";
    if (diffDays < 0) status = "overdue";
    else if (diffDays <= 7) status = "due";

    schedule.push({
      installmentNumber: i,
      dueDate,
      expectedInterest,
      expectedPrincipal,
      expectedTotal,
      actualReceived: 0,
      paymentDate: null,
      status,
      remainingBalance: balance,
      verificationNote: "",
      referenceCode: "",
      onChainRef: "",
    });
  }

  return schedule;
}

/**
 * Recomputes outstanding principal and next upcoming payment date from the schedule.
 */
export function recomputeLoanMetrics(profile) {
  const principal = roundCurrency(profile.principalAmount || 0);
  const schedule = Array.isArray(profile.repaymentSchedule)
    ? profile.repaymentSchedule
    : [];

  let principalPaid = 0;
  let runningBalance = principal;
  let nextPaymentDate = null;

  const sorted = [...schedule].sort(
    (a, b) => Number(a.installmentNumber) - Number(b.installmentNumber)
  );

  for (const item of sorted) {
    const expectedInterest = Number(item.expectedInterest || 0);
    const expectedPrincipal = Number(item.expectedPrincipal || 0);
    const actualReceived = Number(item.actualReceived || 0);

    if (item.status === "paid") {
      principalPaid = roundCurrency(principalPaid + expectedPrincipal);
    } else if (item.status === "partially_paid" && actualReceived > expectedInterest) {
      const partialPrincipal = Math.min(
        expectedPrincipal,
        roundCurrency(actualReceived - expectedInterest)
      );
      principalPaid = roundCurrency(principalPaid + partialPrincipal);
    }

    runningBalance = roundCurrency(Math.max(0, runningBalance - expectedPrincipal));
    item.remainingBalance = runningBalance;

    if (!nextPaymentDate && item.status !== "paid") {
      nextPaymentDate = item.dueDate;
    }
  }

  profile.outstandingAmount = roundCurrency(Math.max(0, principal - principalPaid));
  profile.nextPaymentDate = nextPaymentDate;
}

/**
 * Evaluates current servicing profile state and adds non-duplicate automated alerts.
 * Returns array of newly created alert titles.
 */
export function evaluateAndSyncAlerts(profile, now = new Date()) {
  const createdTitles = [];
  if (!Array.isArray(profile.alerts)) profile.alerts = [];

  const existingOpenKeys = new Set(
    profile.alerts
      .filter((a) => !["resolved", "dismissed"].includes(a.status) && a.dedupeKey)
      .map((a) => a.dedupeKey)
  );

  function ensureAlert({ dedupeKey, type, severity, title, trigger }) {
    if (existingOpenKeys.has(dedupeKey)) return;
    profile.alerts.unshift({
      type,
      severity,
      title,
      trigger,
      status: "open",
      autoGenerated: true,
      dedupeKey,
      createdAt: now,
    });
    existingOpenKeys.add(dedupeKey);
    createdTitles.push(title);
  }

  // 1. Repayment schedule triggers
  for (const item of profile.repaymentSchedule || []) {
    if (item.status === "paid") continue;
    const dueMs = new Date(item.dueDate).getTime();
    const daysUntilDue = (dueMs - now.getTime()) / (1000 * 60 * 60 * 24);

    if (item.status === "overdue" || (daysUntilDue < -1 && item.status !== "disputed")) {
      ensureAlert({
        dedupeKey: `payment_overdue:${item.installmentNumber}`,
        type: "payment_overdue",
        severity: "critical",
        title: `Installment #${item.installmentNumber} overdue`,
        trigger: `Scheduled payment of $${Number(item.expectedTotal).toLocaleString()} passed due date without full verified payment.`,
      });
    } else if (daysUntilDue >= -1 && daysUntilDue <= 10) {
      ensureAlert({
        dedupeKey: `payment_approaching:${item.installmentNumber}`,
        type: "payment_approaching",
        severity: "low",
        title: `Payment approaching — Installment #${item.installmentNumber}`,
        trigger: `Payment of $${Number(item.expectedTotal).toLocaleString()} is due soon.`,
      });
    }
  }

  // 2. Covenant triggers
  for (const cov of profile.covenants || []) {
    if (cov.status === "violated") {
      ensureAlert({
        dedupeKey: `covenant_breach:${cov.name.toLowerCase()}`,
        type: "covenant_breach",
        severity: "high",
        title: `Covenant breach flagged: ${cov.name}`,
        trigger: `Covenant "${cov.name}" marked violated. Review consequences under the loan agreement (does not automatically trigger default).`,
      });
    } else if (
      cov.category === "reporting" &&
      (cov.status === "due" || cov.status === "pending") &&
      cov.dueDate &&
      new Date(cov.dueDate).getTime() < now.getTime()
    ) {
      ensureAlert({
        dedupeKey: `missing_report:${cov.name.toLowerCase()}`,
        type: "missing_report",
        severity: "medium",
        title: `Missing report: ${cov.name}`,
        trigger: `Required reporting covenant "${cov.name}" is past its due date without submission.`,
      });
    }
  }

  // 3. Collateral triggers
  for (const col of profile.collaterals || []) {
    if (col.insuranceStatus === "expired" || col.insuranceStatus === "missing") {
      ensureAlert({
        dedupeKey: `collateral_insurance:${col.assetName.toLowerCase()}`,
        type: "collateral_issue",
        severity: "high",
        title: `Collateral insurance ${col.insuranceStatus}: ${col.assetName}`,
        trigger: `Insurance status for ${col.assetName} is ${col.insuranceStatus}.`,
      });
    } else if (col.insuranceStatus === "expiring_soon") {
      ensureAlert({
        dedupeKey: `collateral_insurance_expiring:${col.assetName.toLowerCase()}`,
        type: "collateral_issue",
        severity: "medium",
        title: `Collateral insurance expiring soon: ${col.assetName}`,
        trigger: `Insurance policy for ${col.assetName} requires renewal tracking.`,
      });
    }

    if (col.conditionStatus === "impaired" || col.lienStatus === "issue_identified") {
      ensureAlert({
        dedupeKey: `collateral_condition:${col.assetName.toLowerCase()}`,
        type: "collateral_issue",
        severity: "high",
        title: `Collateral issue on ${col.assetName}`,
        trigger: `Asset condition is "${col.conditionStatus}" and lien status is "${col.lienStatus}".`,
      });
    }

    if (
      col.previousValuation > 0 &&
      col.latestValuation > 0 &&
      col.latestValuation < col.previousValuation * 0.9
    ) {
      const dropPct = (
        ((col.previousValuation - col.latestValuation) / col.previousValuation) *
        100
      ).toFixed(1);
      ensureAlert({
        dedupeKey: `collateral_valuation:${col.assetName.toLowerCase()}`,
        type: "collateral_issue",
        severity: "high",
        title: `Collateral valuation declined ${dropPct}%: ${col.assetName}`,
        trigger: `Valuation fell from $${Number(col.previousValuation).toLocaleString()} to $${Number(col.latestValuation).toLocaleString()}.`,
      });
    }
  }

  // 4. Financial deterioration trigger from latest performance report
  if (profile.performanceReports && profile.performanceReports.length > 0) {
    const latest = [...profile.performanceReports].sort(
      (a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime()
    )[0];
    if (latest.status === "requires_attention" || latest.status === "critical") {
      ensureAlert({
        dedupeKey: `financial_deterioration:${latest.reportingPeriod.toLowerCase()}`,
        type: "financial_deterioration",
        severity: latest.status === "critical" ? "critical" : "high",
        title: `Financial risk flagged (${latest.reportingPeriod})`,
        trigger: latest.observation.slice(0, 220),
      });
    }
  }

  return createdTitles;
}

export function deriveLoanIdFromDealCode(dealCode) {
  const cleaned = String(dealCode || "LOAN")
    .trim()
    .toUpperCase()
    .replace(/^CRD-/, "ACC-");
  return cleaned.startsWith("ACC-") ? cleaned : `ACC-${cleaned}`;
}
