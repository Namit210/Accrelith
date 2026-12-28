// Utility helpers and understated status styles for the Accrelith Investor Management module.

export const INVESTOR_TYPE_LABELS = {
  retail: "Retail",
  accredited: "Accredited",
  institutional: "Institutional",
};

export const KYC_STATUS_META = {
  verified: {
    label: "Verified",
    className: "bg-[#e8f6ee] text-[#16794c] border-[#ccebd8]",
    dot: "bg-[#16a34a]",
  },
  pending: {
    label: "Pending",
    className: "bg-[#fef7e0] text-[#9a5b00] border-[#f3dca0]",
    dot: "bg-[#d97706]",
  },
  under_review: {
    label: "Under Review",
    className: "bg-[#f2ecff] text-[#4b29d6] border-[#dcd0ff]",
    dot: "bg-[#623cea]",
  },
  action_required: {
    label: "Docs Requested",
    className: "bg-[#fef7e0] text-[#9a5b00] border-[#f3dca0]",
    dot: "bg-[#d97706]",
  },
  rejected: {
    label: "Rejected",
    className: "bg-[#fce8e6] text-[#b42318] border-[#f6c9c5]",
    dot: "bg-[#d92d20]",
  },
};

export const CHECK_STATUS_META = {
  verified: {
    label: "Verified",
    className: "bg-[#e8f6ee] text-[#16794c] border-[#ccebd8]",
    dot: "bg-[#16a34a]",
  },
  clear: {
    label: "Clear",
    className: "bg-[#e8f6ee] text-[#16794c] border-[#ccebd8]",
    dot: "bg-[#16a34a]",
  },
  pending: {
    label: "Pending",
    className: "bg-[#fef7e0] text-[#9a5b00] border-[#f3dca0]",
    dot: "bg-[#d97706]",
  },
  under_review: {
    label: "Under Review",
    className: "bg-[#f2ecff] text-[#4b29d6] border-[#dcd0ff]",
    dot: "bg-[#623cea]",
  },
  review_needed: {
    label: "Review Needed",
    className: "bg-[#fef7e0] text-[#9a5b00] border-[#f3dca0]",
    dot: "bg-[#d97706]",
  },
  action_required: {
    label: "Docs Requested",
    className: "bg-[#fef7e0] text-[#9a5b00] border-[#f3dca0]",
    dot: "bg-[#d97706]",
  },
  expired: {
    label: "Expired",
    className: "bg-[#fce8e6] text-[#b42318] border-[#f6c9c5]",
    dot: "bg-[#d92d20]",
  },
  rejected: {
    label: "Rejected",
    className: "bg-[#fce8e6] text-[#b42318] border-[#f6c9c5]",
    dot: "bg-[#d92d20]",
  },
  flagged: {
    label: "Match Flagged",
    className: "bg-[#fce8e6] text-[#b42318] border-[#f6c9c5]",
    dot: "bg-[#d92d20]",
  },
  not_applicable: {
    label: "N/A (Retail)",
    className: "bg-[#f4f5f7] text-[#5c5f66] border-[#e6e6eb]",
    dot: "bg-[#98a2b3]",
  },
};

export const ACCOUNT_STATUS_META = {
  active: {
    label: "Active",
    className: "bg-[#e8f6ee] text-[#16794c] border-[#ccebd8]",
    dot: "bg-[#16a34a]",
  },
  flagged: {
    label: "Flagged",
    className: "bg-[#fef7e0] text-[#9a5b00] border-[#f3dca0]",
    dot: "bg-[#d97706]",
  },
  suspended: {
    label: "Suspended",
    className: "bg-[#fce8e6] text-[#b42318] border-[#f6c9c5]",
    dot: "bg-[#d92d20]",
  },
};

export const INVESTMENT_STATUS_META = {
  active: {
    label: "Active",
    className: "bg-[#e8f6ee] text-[#16794c] border-[#ccebd8]",
    dot: "bg-[#16a34a]",
  },
  repaid: {
    label: "Repaid",
    className: "bg-[#f4f5f7] text-[#344054] border-[#d0d5dd]",
    dot: "bg-[#667085]",
  },
  pending_settlement: {
    label: "Pending",
    className: "bg-[#fef7e0] text-[#9a5b00] border-[#f3dca0]",
    dot: "bg-[#d97706]",
  },
  default_affected: {
    label: "Default Affected",
    className: "bg-[#fce8e6] text-[#b42318] border-[#f6c9c5]",
    dot: "bg-[#d92d20]",
  },
};

export const DELIVERY_STATUS_META = {
  delivered: {
    label: "Delivered",
    className: "bg-[#e8f6ee] text-[#16794c] border-[#ccebd8]",
    dot: "bg-[#16a34a]",
  },
  opened: {
    label: "Opened",
    className: "bg-[#f2ecff] text-[#4b29d6] border-[#dcd0ff]",
    dot: "bg-[#623cea]",
  },
  queued: {
    label: "Queued",
    className: "bg-[#fef7e0] text-[#9a5b00] border-[#f3dca0]",
    dot: "bg-[#d97706]",
  },
  bounced: {
    label: "Bounced",
    className: "bg-[#fce8e6] text-[#b42318] border-[#f6c9c5]",
    dot: "bg-[#d92d20]",
  },
};

export const INVESTOR_TYPE_BADGE = {
  retail: "bg-[#f4f5f7] text-[#344054] border-[#e6e6eb]",
  accredited: "bg-[#f2ecff] text-[#4b29d6] border-[#e1d8ff]",
  institutional: "bg-[#eef2f6] text-[#1e293b] border-[#d5dce4]",
};

export const KYC_FILTER_OPTIONS = [
  { value: "all", label: "All KYC statuses" },
  { value: "verified", label: "Verified" },
  { value: "pending", label: "Pending" },
  { value: "under_review", label: "Under Review" },
  { value: "action_required", label: "Docs Requested" },
  { value: "rejected", label: "Rejected" },
  { value: "open_queue", label: "Pending / In Review (Open Queue)" },
];

export const TYPE_FILTER_OPTIONS = [
  { value: "all", label: "All investor types" },
  { value: "retail", label: "Retail" },
  { value: "accredited", label: "Accredited" },
  { value: "institutional", label: "Institutional" },
];

export const ACCOUNT_FILTER_OPTIONS = [
  { value: "all", label: "All account statuses" },
  { value: "active", label: "Active" },
  { value: "flagged", label: "Flagged" },
  { value: "suspended", label: "Suspended" },
];

export const DATE_FILTER_OPTIONS = [
  { value: "all", label: "Any registration date" },
  { value: "last_30", label: "Last 30 days" },
  { value: "last_90", label: "Last 90 days" },
  { value: "2026", label: "Registered in 2026" },
  { value: "2025", label: "Registered in 2025" },
  { value: "earlier", label: "Earlier than 2025" },
];

export const REQUESTABLE_DOCUMENTS = [
  "Government-issued photo ID (Passport / Driver's License)",
  "Proof of residential address (utility bill or bank statement, < 90 days)",
  "Accreditation verification letter (CPA, attorney, or broker-dealer)",
  "Entity formation & authorized signatory resolution",
  "Source of funds / beneficial ownership attestation",
];

// Fixed reference date matching workspace context for deterministic filter results
export const REFERENCE_NOW = new Date("2026-12-26T18:00:00Z");

export function matchesRegistrationDateFilter(isoDate, filterValue) {
  if (!filterValue || filterValue === "all") return true;
  if (!isoDate) return false;
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return false;
  const diffDays = (REFERENCE_NOW.getTime() - date.getTime()) / (1000 * 60 * 60 * 24);
  const year = date.getUTCFullYear();

  if (filterValue === "last_30") return diffDays >= 0 && diffDays <= 30;
  if (filterValue === "last_90") return diffDays >= 0 && diffDays <= 90;
  if (filterValue === "2026") return year === 2026;
  if (filterValue === "2025") return year === 2025;
  if (filterValue === "earlier") return year < 2025;
  return true;
}

export function computeInvestmentSummary(investor) {
  const investments = investor?.investments ?? [];
  let totalInvested = 0;
  let activeInvestments = 0;
  let outstandingPrincipal = 0;
  let principalRepaid = 0;
  let returnsReceived = 0;
  let pendingDistributions = 0;
  let defaultAffected = 0;

  for (const inv of investments) {
    totalInvested += Number(inv.amount || 0);
    principalRepaid += Number(inv.principalRepaid || 0);
    returnsReceived += Number(inv.returnsReceived || 0);
    pendingDistributions += Number(inv.pendingDistribution || 0);
    if (inv.status === "active" || inv.status === "default_affected") {
      activeInvestments += 1;
      outstandingPrincipal += Math.max(0, Number(inv.amount || 0) - Number(inv.principalRepaid || 0));
    }
    if (inv.status === "default_affected") {
      defaultAffected += 1;
    }
  }

  return {
    totalInvested,
    activeInvestments,
    outstandingPrincipal,
    principalRepaid,
    returnsReceived,
    pendingDistributions,
    defaultAffected,
  };
}

export function nowTimestamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

export function formatShortDateTime(value) {
  if (!value) return "—";
  const d = new Date(value.replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(d);
}
