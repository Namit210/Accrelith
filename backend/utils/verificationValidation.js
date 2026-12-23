import { z } from "zod";
import {
  ITEM_CHECK_STATUSES,
  RISK_LEVELS,
  VERIFICATION_STATUSES,
} from "../models/DealVerification.js";

export const SECTION_DEFINITIONS = {
  borrower: [
    { key: "fullName", label: "Borrower Name" },
    { key: "businessName", label: "Business / Entity Name" },
    { key: "taxDetails", label: "Tax Details (EIN / TIN / Tax ID)" },
    { key: "financialHistory", label: "Financial History (Available Records)" },
  ],
  property: [
    { key: "ownership", label: "Property Ownership" },
    { key: "address", label: "Property Address" },
    { key: "marketValue", label: "Market Value / Appraisal" },
    { key: "titleVerification", label: "Title Verification" },
    { key: "existingMortgageCheck", label: "Existing Mortgage Check" },
    { key: "propertyCondition", label: "Property Condition" },
    { key: "insurance", label: "Property Insurance" },
  ],
  financial: [
    { key: "financialStatements", label: "Financial Statements" },
    { key: "existingLiabilities", label: "Existing Liabilities & Outstanding Loans" },
    { key: "incomeAndCashFlow", label: "Income & Cash Flow" },
    { key: "repaymentSource", label: "Repayment Source" },
    { key: "ltvRatio", label: "LTV Ratio" },
    { key: "debtRepaymentCapacity", label: "Debt Repayment Capacity (DSCR)" },
  ],
  legal: [
    { key: "loanAgreement", label: "Loan Agreement" },
    { key: "securityAgreement", label: "Mortgage or Security Agreement" },
    { key: "titleAndLienSearch", label: "Property Title & Lien Search" },
    { key: "borrowerAuthorization", label: "Borrower Authorization" },
    { key: "spvDocs", label: "SPV Docs (if SPV is used)" },
    { key: "securityRegistration", label: "Security Registration Evidence" },
    { key: "legalOpinion", label: "Legal Opinion or Review" },
    { key: "regulatoryDocs", label: "Relevant Regulatory & Offering Documentation" },
  ],
};

export const RISK_DIMENSION_KEYS = [
  "borrower",
  "property",
  "financial",
  "legal",
  "overall",
];

export const ITEM_LABELS_BY_SECTION = Object.fromEntries(
  Object.entries(SECTION_DEFINITIONS).map(([section, items]) => [
    section,
    Object.fromEntries(items.map((item) => [item.key, item.label])),
  ])
);

export const VERIFICATION_STATUS_LABELS = {
  pending_verification: "Pending verification",
  in_review: "In review",
  more_info_required: "More information required",
  approved: "Approved",
  rejected: "Rejected",
};

export const DOC_VERIFICATION_STATUSES = [
  "pending_review",
  "verified",
  "rejected",
  "more_info_required",
];

export const verificationQuerySchema = z.object({
  status: z
    .enum(["all", ...VERIFICATION_STATUSES])
    .optional()
    .default("all"),
  q: z.string().trim().max(120).optional().default(""),
});

const checkItemInputSchema = z.object({
  value: z.string().trim().max(2000).optional(),
  status: z.enum(ITEM_CHECK_STATUSES).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const borrowerSectionSchema = z.object({
  fullName: checkItemInputSchema.optional(),
  businessName: checkItemInputSchema.optional(),
  taxDetails: checkItemInputSchema.optional(),
  financialHistory: checkItemInputSchema.optional(),
});

export const propertySectionSchema = z.object({
  ownership: checkItemInputSchema.optional(),
  address: checkItemInputSchema.optional(),
  marketValue: checkItemInputSchema.optional(),
  titleVerification: checkItemInputSchema.optional(),
  existingMortgageCheck: checkItemInputSchema.optional(),
  propertyCondition: checkItemInputSchema.optional(),
  insurance: checkItemInputSchema.optional(),
});

export const financialSectionSchema = z.object({
  financialStatements: checkItemInputSchema.optional(),
  existingLiabilities: checkItemInputSchema.optional(),
  incomeAndCashFlow: checkItemInputSchema.optional(),
  repaymentSource: checkItemInputSchema.optional(),
  ltvRatio: checkItemInputSchema.optional(),
  debtRepaymentCapacity: checkItemInputSchema.optional(),
});

export const legalSectionSchema = z.object({
  spvUsed: z.boolean().optional(),
  loanAgreement: checkItemInputSchema.optional(),
  securityAgreement: checkItemInputSchema.optional(),
  titleAndLienSearch: checkItemInputSchema.optional(),
  borrowerAuthorization: checkItemInputSchema.optional(),
  spvDocs: checkItemInputSchema.optional(),
  securityRegistration: checkItemInputSchema.optional(),
  legalOpinion: checkItemInputSchema.optional(),
  regulatoryDocs: checkItemInputSchema.optional(),
});

const riskDimensionInputSchema = z.object({
  level: z.enum(RISK_LEVELS).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const riskSectionSchema = z.object({
  borrower: riskDimensionInputSchema.optional(),
  property: riskDimensionInputSchema.optional(),
  financial: riskDimensionInputSchema.optional(),
  legal: riskDimensionInputSchema.optional(),
  overall: riskDimensionInputSchema.optional(),
  internalNotes: z.string().trim().max(4000).optional(),
});

export const SECTION_SCHEMAS = {
  borrower: borrowerSectionSchema,
  property: propertySectionSchema,
  financial: financialSectionSchema,
  legal: legalSectionSchema,
  risk: riskSectionSchema,
};

export const verificationDecisionSchema = z
  .object({
    status: z.enum(VERIFICATION_STATUSES, {
      error: "Please select a valid verification status",
    }),
    reason: z.string().trim().max(2000).optional().default(""),
    internalNotes: z.string().trim().max(4000).optional().default(""),
    publishDeal: z.boolean().optional().default(false),
  })
  .superRefine((data, ctx) => {
    if (
      (data.status === "rejected" || data.status === "more_info_required") &&
      data.reason.trim().length < 5
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["reason"],
        message:
          data.status === "rejected"
            ? "Provide a rejection reason (at least 5 characters)"
            : "Explain what additional information is required (at least 5 characters)",
      });
    }
  });

export const documentVerificationUpdateSchema = z
  .object({
    verificationStatus: z.enum(DOC_VERIFICATION_STATUSES).optional(),
    adminComments: z.string().trim().max(2000).optional(),
    rejectionReason: z.string().trim().max(1000).optional(),
    isPublished: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.verificationStatus === "rejected" &&
      (!data.rejectionReason || data.rejectionReason.trim().length < 3)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["rejectionReason"],
        message: "Rejection reason is required when rejecting a document",
      });
    }
    if (
      data.verificationStatus === undefined &&
      data.adminComments === undefined &&
      data.rejectionReason === undefined &&
      data.isPublished === undefined
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["request"],
        message: "Provide at least one field to update",
      });
    }
  });

export const documentVersionSchema = z.object({
  fileName: z
    .string({ error: "File name is required" })
    .trim()
    .min(3, "File name must be at least 3 characters")
    .max(120, "File name must be at most 120 characters"),
  fileType: z.string().trim().min(1).max(20).optional().default("PDF"),
  fileSize: z.coerce.number().int().min(0).max(500000000).optional().default(0),
  note: z.string().trim().max(1000).optional().default(""),
});

/**
 * Resolves a deal's effective verification status (handles legacy/seeded deals
 * created before verificationStatus existed).
 */
export function resolveVerificationStatus(deal, verificationDoc = null) {
  if (verificationDoc?.status && VERIFICATION_STATUSES.includes(verificationDoc.status)) {
    return verificationDoc.status;
  }
  if (deal?.verificationStatus && VERIFICATION_STATUSES.includes(deal.verificationStatus)) {
    // Only override default pending_verification when a legacy deal is already open/funded/declined
    // AND no explicit DealVerification record exists yet.
    if (!verificationDoc && deal.verificationStatus === "pending_verification") {
      if (deal.status === "open" || deal.status === "funded") return "approved";
      if (deal.status === "declined") return "rejected";
    }
    return deal.verificationStatus;
  }
  if (deal?.status === "open" || deal?.status === "funded") return "approved";
  if (deal?.status === "declined") return "rejected";
  return "pending_verification";
}

/**
 * Builds default pre-populated verification fields from a Deal and optional borrower User.
 */
export function buildInitialVerificationPayload(deal, verificationStatus) {
  const borrowerUser = deal?.borrowerUser && typeof deal.borrowerUser === "object"
    ? deal.borrowerUser
    : null;
  const bp = borrowerUser?.borrowerProfile || {};
  const cd = borrowerUser?.companyDetails || {};

  const fullAddress = [
    bp.propertyAddress,
    bp.propertyCity,
    bp.propertyState,
    bp.propertyCountry,
  ]
    .filter(Boolean)
    .join(", ");

  const marketValueText = bp.estimatedPropertyValue?.amount
    ? `${bp.estimatedPropertyValue.currency || "USD"} ${Number(
        bp.estimatedPropertyValue.amount
      ).toLocaleString("en-US")}`
    : "";

  return {
    deal: deal._id,
    status: verificationStatus,
    borrower: {
      fullName: {
        value: borrowerUser?.name || deal.borrowerName || "",
        status: "pending",
      },
      businessName: {
        value: bp.companyName || cd.legalCompanyName || deal.borrowerName || "",
        status: "pending",
      },
      taxDetails: { value: "", status: "pending" },
      financialHistory: {
        value: bp.previousFundraisingExperience || "",
        status: "pending",
      },
    },
    property: {
      ownership: { value: "", status: "pending" },
      address: { value: fullAddress || deal.location || "", status: "pending" },
      marketValue: { value: marketValueText, status: "pending" },
      titleVerification: { value: "", status: "pending" },
      existingMortgageCheck: { value: "", status: "pending" },
      propertyCondition: { value: "", status: "pending" },
      insurance: { value: "", status: "pending" },
    },
    financial: {
      financialStatements: { value: "", status: "pending" },
      existingLiabilities: { value: bp.existingLiabilities || "", status: "pending" },
      incomeAndCashFlow: { value: "", status: "pending" },
      repaymentSource: { value: "", status: "pending" },
      ltvRatio: {
        value: deal.LTV !== undefined && deal.LTV !== null ? `${deal.LTV}%` : "",
        status: "pending",
      },
      debtRepaymentCapacity: { value: "", status: "pending" },
    },
    legal: {
      spvUsed: false,
      loanAgreement: { value: "", status: "pending" },
      securityAgreement: { value: "", status: "pending" },
      titleAndLienSearch: { value: "", status: "pending" },
      borrowerAuthorization: { value: "", status: "pending" },
      spvDocs: { value: "", status: "not_applicable" },
      securityRegistration: { value: "", status: "pending" },
      legalOpinion: { value: "", status: "pending" },
      regulatoryDocs: { value: "", status: "pending" },
    },
    risk: {
      borrower: { level: "unassessed", notes: "" },
      property: { level: "unassessed", notes: "" },
      financial: { level: "unassessed", notes: "" },
      legal: { level: "unassessed", notes: "" },
      overall: { level: "unassessed", notes: "" },
      internalNotes: "",
    },
    issuesFound: [],
  };
}

/**
 * Computes checklist completion progress (applicable items verified vs total applicable).
 */
export function computeChecklistProgress(verification) {
  let total = 0;
  let verified = 0;
  let issues = 0;
  let moreInfo = 0;

  if (!verification) {
    const defaultTotal =
      SECTION_DEFINITIONS.borrower.length +
      SECTION_DEFINITIONS.property.length +
      SECTION_DEFINITIONS.financial.length +
      SECTION_DEFINITIONS.legal.length -
      1; // spvDocs defaults N/A
    return { total: defaultTotal, verified: 0, issues: 0, moreInfo: 0, percent: 0 };
  }

  for (const [section, defs] of Object.entries(SECTION_DEFINITIONS)) {
    const secData = verification[section] || {};
    for (const def of defs) {
      if (section === "legal" && def.key === "spvDocs" && !secData.spvUsed) {
        continue;
      }
      const itemStatus = secData[def.key]?.status || "pending";
      if (itemStatus === "not_applicable") continue;
      total += 1;
      if (itemStatus === "verified") verified += 1;
      else if (itemStatus === "issue_found") issues += 1;
      else if (itemStatus === "more_info_required") moreInfo += 1;
    }
  }

  const percent = total > 0 ? Math.round((verified / total) * 100) : 0;
  return { total, verified, issues, moreInfo, percent };
}

/**
 * Safely checks whether an external document URL uses https/http protocol.
 */
export function isSafeHttpUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Sanitizes a filename for safe Content-Disposition headers.
 */
export function sanitizeDownloadFilename(name) {
  return String(name || "document-summary.txt")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 100);
}
