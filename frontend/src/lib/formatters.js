export function formatCurrency(amount, currency = "USD") {
  const num = Number(amount);
  if (!Number.isFinite(num)) return "$0";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(num);
}

export function calculateFundingProgress(fundedAmount, targetAmount) {
  const funded = Number(fundedAmount);
  const target = Number(targetAmount);
  if (!Number.isFinite(funded) || !Number.isFinite(target) || target <= 0 || funded <= 0) {
    return 0;
  }
  return Math.min(100, Math.max(0, (funded / target) * 100));
}

export function formatFileSize(bytes) {
  const num = Number(bytes);
  if (!Number.isFinite(num) || num <= 0) return "Sample size";
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${Math.round(num / 1024)} KB`;
  return `${(num / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDate(value) {
  if (!value) return "N/A";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "N/A";
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

export function formatDateTime(value) {
  if (!value) return "N/A";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "N/A";
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function formatUnits(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return "0";
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 4,
  }).format(num);
}

const ASSET_TYPE_LABELS = {
  multifamily: "Multifamily",
  commercial: "Commercial",
  residential: "Residential",
  industrial: "Industrial",
  other: "Other",
};

export function formatAssetType(assetType) {
  return ASSET_TYPE_LABELS[assetType] || assetType || "Other";
}

const DOC_CATEGORY_LABELS = {
  loan_summary: "Loan Summary",
  property: "Property",
  financial: "Financial",
  legal: "Legal",
  due_diligence: "Due Diligence",
  monthly_financial: "Monthly Financial Statement",
  quarterly_report: "Quarterly Borrower Report",
  bank_statement: "Bank Statement / Payment Evidence",
  valuation_update: "Property Valuation Update",
  insurance: "Insurance Document",
  inspection_report: "Inspection Report",
  compliance_certificate: "Compliance Certificate",
  other: "Other",
};

export function formatDocCategory(category) {
  return DOC_CATEGORY_LABELS[category] || category || "Other";
}

export function formatCurrencyExact(amount, currency = "USD") {
  const num = Number(amount);
  if (!Number.isFinite(num)) return "$0.00";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatLabel(value) {
  if (!value) return "";
  return String(value)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}
