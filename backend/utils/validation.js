import mongoose from "mongoose";
import { z } from "zod";

const companyDetailsSchema = z.object({
  legalCompanyName: z.string().trim().min(2, "Legal company name is required").max(150),
  registrationCountry: z.string().trim().min(2, "Registration country is required").max(100),
  businessEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email("Business email must be a valid email address")
    .max(254)
    .optional()
    .or(z.literal("")),
  designation: z.string().trim().min(2, "Designation / role is required").max(100),
});

const investorProfileSchema = z.object({
  investmentExperience: z.string().trim().min(1).max(120),
  investmentInterests: z.array(z.string().trim().min(1).max(100)).min(1, "Select at least one investment interest").max(10),
  investmentRange: z.string().trim().min(1).max(80),
  preferredDuration: z.string().trim().min(1).max(80),
  investmentObjectives: z.array(z.string().trim().min(1).max(100)).min(1, "Select at least one investment objective").max(10),
  otherObjective: z.string().trim().max(200).optional().default(""),
  riskPreference: z.string().trim().min(1).max(80),
  referralSource: z.string().trim().max(120).optional().default(""),
  referralCode: z.string().trim().max(60).optional().default(""),
  additionalComments: z.string().trim().max(1000).optional().default(""),
});

const borrowerProfileSchema = z.object({
  companyName: z.string().trim().min(2, "Company / business name is required").max(150),
  registrationCountry: z.string().trim().min(2, "Business registration country is required").max(100),
  designation: z.string().trim().min(2, "Designation is required").max(100),
  financingPurpose: z.string().trim().min(2, "Financing purpose is required").max(120),
  fundingRequirement: z.string().trim().min(2, "Funding requirement is required").max(80),
  projectDescription: z.string().trim().min(10, "Project description must be at least 10 characters").max(3000),
  propertyCountry: z.string().trim().min(2, "Property country is required").max(100),
  propertyState: z.string().trim().min(1, "State / province is required").max(100),
  propertyCity: z.string().trim().min(1, "Property city is required").max(100),
  propertyAddress: z.string().trim().max(250).optional().default(""),
  propertyType: z.string().trim().min(2, "Property type is required").max(80),
  estimatedPropertyValue: z.object({
    amount: z.coerce.number().min(0).max(100000000000),
    currency: z.string().trim().toUpperCase().min(3).max(5).default("USD"),
  }),
  existingEquity: z.object({
    amount: z.coerce.number().min(0).max(100000000000).nullable().optional(),
    currency: z.string().trim().toUpperCase().min(3).max(5).default("USD"),
    notDetermined: z.boolean().default(false),
  }),
  preferredLoanDuration: z.string().trim().min(1, "Preferred loan duration is required").max(80),
  fundingTimeline: z.string().trim().min(1, "Funding timeline is required").max(80),
  existingLiabilities: z.string().trim().max(500).optional().default(""),
  previousFundraisingExperience: z.string().trim().max(500).optional().default(""),
  referralSource: z.string().trim().max(120).optional().default(""),
  referralCode: z.string().trim().max(60).optional().default(""),
  additionalComments: z.string().trim().max(1000).optional().default(""),
});

const consentsSchema = z.object({
  termsAccepted: z.literal(true, {
    error: "You must agree to the Terms of Service",
  }),
  privacyAccepted: z.literal(true, {
    error: "You must acknowledge the Privacy Policy",
  }),
  marketingOptIn: z.boolean().optional().default(false),
});

export const checkEmailSchema = z.object({
  email: z
    .string({ error: "Email is required" })
    .trim()
    .toLowerCase()
    .email("Please provide a valid email address")
    .max(254, "Email address is too long"),
});

export const registerSchema = z
  .object({
    name: z
      .string({ error: "Name is required" })
      .trim()
      .min(2, "Name must be at least 2 characters")
      .max(100, "Name must be at most 100 characters"),
    email: z
      .string({ error: "Email is required" })
      .trim()
      .toLowerCase()
      .email("Please provide a valid email address")
      .max(254, "Email address is too long"),
    password: z
      .string({ error: "Password is required" })
      .min(8, "Password must contain at least 8 characters")
      .max(128, "Password must be at most 128 characters"),
    role: z
      .enum(["investor", "borrower"], {
        error: "Invalid registration role. Allowed roles: investor, borrower",
      })
      .optional()
      .default("investor"),
    phone: z
      .string()
      .trim()
      .regex(/^[+0-9()\-\s]{7,25}$/, "Please enter a valid phone number")
      .optional(),
    countryOfResidence: z.string().trim().min(2).max(100).optional(),
    customerType: z.enum(["individual", "company", "institution"]).optional(),
    companyDetails: companyDetailsSchema.optional(),
    investorProfile: investorProfileSchema.optional(),
    borrowerProfile: borrowerProfileSchema.optional(),
    consents: consentsSchema.optional(),
  })
  .superRefine((data, ctx) => {
    if (
      (data.customerType === "company" || data.customerType === "institution") &&
      data.consents &&
      !data.companyDetails
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["companyDetails"],
        message: "Company details are required for company or institutional accounts",
      });
    }
  });

export const loginSchema = z.object({
  email: z
    .string({ error: "Email is required" })
    .trim()
    .toLowerCase()
    .email("Please provide a valid email address")
    .max(254, "Email address is too long"),
  password: z
    .string({ error: "Password is required" })
    .min(1, "Password is required")
    .max(128, "Password is too long"),
});

export const dealsQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .max(100, "Search query must be 100 characters or fewer")
    .optional()
    .default(""),
  assetType: z
    .enum(["all", "multifamily", "commercial", "residential", "industrial", "other"])
    .optional()
    .default("all"),
  minAPY: z
    .preprocess((val) => {
      if (val === undefined || val === "" || val === "all") return undefined;
      const num = Number(val);
      return Number.isNaN(num) ? val : num;
    }, z.number().min(0).max(100).optional()),
  sort: z
    .enum(["newest", "apy-high", "apy-low", "funding"])
    .optional()
    .default("newest"),
  page: z
    .preprocess((val) => {
      if (val === undefined || val === "") return 1;
      const num = Number(val);
      return Number.isNaN(num) ? val : num;
    }, z.number().int().min(1).max(1000).default(1)),
  limit: z
    .preprocess((val) => {
      if (val === undefined || val === "") return 20;
      const num = Number(val);
      return Number.isNaN(num) ? val : num;
    }, z.number().int().min(1).max(50).default(20)),
});

export const createDealSchema = z
  .object({
    dealCode: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9-]{3,20}$/, "Deal code must be 3-20 alphanumeric/hyphen characters")
      .optional(),
    title: z
      .string({ error: "Deal title is required" })
      .trim()
      .min(4, "Title must be at least 4 characters")
      .max(120, "Title must be at most 120 characters"),
    borrowerName: z
      .string()
      .trim()
      .min(2, "Borrower display name must be at least 2 characters")
      .max(100, "Borrower display name must be at most 100 characters")
      .optional(),
    assetType: z.enum(
      ["multifamily", "commercial", "residential", "industrial", "other"],
      { error: "Please select a valid asset type" }
    ),
    location: z
      .string({ error: "Location is required" })
      .trim()
      .min(2, "Location must be at least 2 characters")
      .max(120, "Location must be at most 120 characters"),
    description: z
      .string()
      .trim()
      .max(2000, "Description must be at most 2000 characters")
      .optional()
      .default(""),
    targetAPY: z.coerce
      .number({ error: "Target APY must be a number" })
      .min(0.1, "Target APY must be at least 0.1%")
      .max(50, "Target APY must be at most 50%"),
    durationMonths: z.coerce
      .number({ error: "Duration must be a number" })
      .int("Duration must be a whole number of months")
      .min(1, "Duration must be at least 1 month")
      .max(360, "Duration must be at most 360 months"),
    minimumInvestment: z.coerce
      .number({ error: "Minimum investment must be a number" })
      .min(1, "Minimum investment must be at least $1")
      .max(10000000, "Minimum investment exceeds limit"),
    targetAmount: z.coerce
      .number({ error: "Target amount must be a number" })
      .min(100, "Target amount must be at least $100")
      .max(1000000000, "Target amount exceeds limit"),
    LTV: z.coerce
      .number({ error: "LTV must be a number" })
      .min(1, "LTV must be at least 1%")
      .max(100, "LTV cannot exceed 100%"),
    status: z.enum(["draft", "open"]).optional(),
  })
  .refine((data) => data.minimumInvestment <= data.targetAmount, {
    message: "Minimum investment cannot exceed target raise amount",
    path: ["minimumInvestment"],
  });

export const investSchema = z.object({
  dealId: z
    .string({ error: "Deal identifier is required" })
    .refine((val) => mongoose.isValidObjectId(val), "Invalid deal identifier"),
  amount: z.coerce
    .number({ error: "Investment amount must be a valid number" })
    .finite("Investment amount must be finite")
    .min(1, "Investment amount must be at least $1")
    .max(100000000, "Investment amount exceeds prototype limit"),
  note: z
    .string()
    .trim()
    .max(200, "Note must be at most 200 characters")
    .optional()
    .default(""),
});

export const adminDealStatusSchema = z.object({
  status: z.enum(
    ["draft", "pending_review", "open", "funded", "closed", "declined"],
    { error: "Invalid deal status" }
  ),
});

export const createDocumentSchema = z.object({
  title: z
    .string({ error: "Document title is required" })
    .trim()
    .min(2, "Title must be at least 2 characters")
    .max(120, "Title must be at most 120 characters"),
  category: z.enum(
    [
      "loan_summary",
      "property",
      "financial",
      "legal",
      "due_diligence",
      "monthly_financial",
      "quarterly_report",
      "bank_statement",
      "valuation_update",
      "insurance",
      "inspection_report",
      "compliance_certificate",
      "other",
    ],
    { error: "Please select a valid document category" }
  ),
  description: z
    .string()
    .trim()
    .max(500, "Description must be at most 500 characters")
    .optional()
    .default(""),
  fileName: z
    .string({ error: "Placeholder file name is required" })
    .trim()
    .min(3, "File name must be at least 3 characters")
    .max(120, "File name must be at most 120 characters"),
  fileType: z.string().trim().min(1).max(20).optional().default("PDF"),
  fileSize: z.coerce.number().int().min(0).max(500000000).optional().default(250000),
  visibility: z.enum(["public", "investors", "admin"]).optional().default("investors"),
  isPublished: z.boolean().optional().default(true),
});

export const updateDocumentSchema = z
  .object({
    isPublished: z.boolean().optional(),
    visibility: z.enum(["public", "investors", "admin"]).optional(),
  })
  .refine(
    (data) => data.isPublished !== undefined || data.visibility !== undefined,
    { message: "Provide at least one field to update" }
  );

export const ELIGIBLE_TOKEN_SERIES_DEAL_STATUSES = new Set(["draft", "open", "funded"]);

export function isDealEligibleForTokenSeries(deal) {
  if (!deal) return { eligible: false, reason: "Deal not found" };
  if (!ELIGIBLE_TOKEN_SERIES_DEAL_STATUSES.has(deal.status)) {
    return {
      eligible: false,
      reason: `Deal status "${deal.status}" has not passed approval or is not eligible for token series creation (must be draft, open, or funded)`,
    };
  }
  return { eligible: true, reason: "Deal is eligible for token series configuration" };
}

export function reconcileTokenSeriesValues({
  totalIllustrativePrincipal,
  unitCount,
  unitDenomination,
  dealTargetAmount,
}) {
  const principal = Number(totalIllustrativePrincipal);
  const units = Number(unitCount);
  const denomination = Number(unitDenomination);

  if (
    !Number.isFinite(principal) ||
    !Number.isFinite(units) ||
    !Number.isFinite(denomination) ||
    principal <= 0 ||
    units < 1 ||
    !Number.isInteger(units) ||
    denomination <= 0
  ) {
    return {
      valid: false,
      field: "totalIllustrativePrincipal",
      message:
        "Principal, whole-number unit count, and unit denomination must all be positive numbers",
    };
  }

  const product = units * denomination;
  if (Math.abs(product - principal) > 1e-4) {
    return {
      valid: false,
      field: "totalIllustrativePrincipal",
      message: `Values do not reconcile: ${units.toLocaleString()} units × $${denomination.toLocaleString()} = $${product.toLocaleString()}, which does not match total illustrative principal ($${principal.toLocaleString()})`,
    };
  }

  if (dealTargetAmount !== undefined) {
    const target = Number(dealTargetAmount);
    if (Number.isFinite(target) && principal > target + 1e-4) {
      return {
        valid: false,
        field: "totalIllustrativePrincipal",
        message: `Total illustrative principal ($${principal.toLocaleString()}) cannot exceed the deal's target amount ($${target.toLocaleString()})`,
      };
    }
  }

  return { valid: true };
}

export const createTokenSeriesSchema = z
  .object({
    totalIllustrativePrincipal: z.coerce
      .number({ error: "Total illustrative principal must be a valid number" })
      .finite("Total illustrative principal must be finite")
      .min(1, "Total illustrative principal must be at least $1")
      .max(1000000000, "Total illustrative principal exceeds prototype limit"),
    unitCount: z.coerce
      .number({ error: "Unit count must be a valid number" })
      .int("Unit count must be a whole number")
      .min(1, "Unit count must be at least 1")
      .max(100000000, "Unit count exceeds prototype limit"),
    unitDenomination: z.coerce
      .number({ error: "Unit denomination must be a valid number" })
      .finite("Unit denomination must be finite")
      .min(0.01, "Unit denomination must be at least $0.01")
      .max(1000000000, "Unit denomination exceeds prototype limit"),
    seriesName: z
      .string()
      .trim()
      .max(120, "Series name must be at most 120 characters")
      .optional()
      .default(""),
    symbol: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9-]{2,24}$/, "Symbol must be 2-24 alphanumeric/hyphen characters")
      .optional()
      .or(z.literal("")),
    notes: z
      .string()
      .trim()
      .max(500, "Notes must be at most 500 characters")
      .optional()
      .default(""),
  })
  .superRefine((data, ctx) => {
    const check = reconcileTokenSeriesValues({
      totalIllustrativePrincipal: data.totalIllustrativePrincipal,
      unitCount: data.unitCount,
      unitDenomination: data.unitDenomination,
    });
    if (!check.valid) {
      ctx.addIssue({
        code: "custom",
        path: [check.field || "totalIllustrativePrincipal"],
        message: check.message,
      });
    }
  });

export const tokenSeriesActionSchema = z.object({
  reason: z
    .string()
    .trim()
    .max(300, "Reason must be at most 300 characters")
    .optional()
    .default(""),
});

export function isWholeTokenAmount(amount, unitDenomination) {
  const amt = Number(amount);
  const denom = Number(unitDenomination);
  if (!Number.isFinite(amt) || !Number.isFinite(denom) || amt <= 0 || denom <= 0) {
    return false;
  }
  const units = amt / denom;
  return Math.abs(units - Math.round(units)) < 1e-6;
}

export function computeSimulatedUnits(amount, unitDenomination) {
  const amt = Number(amount);
  const denom = Number(unitDenomination);
  if (!Number.isFinite(amt) || !Number.isFinite(denom) || amt <= 0 || denom <= 0) {
    return 0;
  }
  const units = amt / denom;
  if (Math.abs(units - Math.round(units)) < 1e-6) {
    return Math.round(units);
  }
  return Number(units.toFixed(6));
}

/**
 * Formats Zod issues into a field-level error map safe for API responses.
 */
export function formatZodErrors(zodError) {
  const fields = {};
  for (const issue of zodError.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "request";
    if (!fields[key]) {
      fields[key] = issue.message;
    }
  }
  return fields;
}

/**
 * Validates MongoDB ObjectId syntax before querying.
 */
export function isValidObjectId(id) {
  return typeof id === "string" && mongoose.isValidObjectId(id);
}

/**
 * Escapes special regular-expression characters to prevent ReDoS/operator issues.
 */
export function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Computes bounded funding progress percentage (0-100) with division-by-zero guard.
 */
export function calculateFundingProgress(fundedAmount, targetAmount) {
  const funded = Number(fundedAmount);
  const target = Number(targetAmount);
  if (!Number.isFinite(funded) || !Number.isFinite(target) || target <= 0 || funded <= 0) {
    return 0;
  }
  const percentage = (funded / target) * 100;
  return Math.min(100, Math.max(0, percentage));
}
