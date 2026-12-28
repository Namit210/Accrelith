// Utility helpers for the Accrelith Default Management & Recovery module.

export const RECOVERY_STATUS_STYLES = {
  // Recovery & Default Case Statuses
  defaulted: {
    label: "Defaulted",
    className: "bg-[#fce8e6] text-[#b42318] border-[#f6c9c5]",
    dot: "bg-[#d92d20]",
  },
  notice_sent: {
    label: "Notice Sent",
    className: "bg-[#fef7e0] text-[#9a5b00] border-[#f3dca0]",
    dot: "bg-[#d97706]",
  },
  in_negotiation: {
    label: "In Negotiation",
    className: "bg-[#fef7e0] text-[#9a5b00] border-[#f3dca0]",
    dot: "bg-[#d97706]",
  },
  restructuring: {
    label: "Restructuring",
    className: "bg-[#f4f5f7] text-[#344054] border-[#d0d5dd]",
    dot: "bg-[#475467]",
  },
  legal_action: {
    label: "Legal Action",
    className: "bg-[#fce8e6] text-[#b42318] border-[#f6c9c5]",
    dot: "bg-[#b42318]",
  },
  collateral_enforcement: {
    label: "Collateral Enforcement",
    className: "bg-[#fce8e6] text-[#b42318] border-[#f6c9c5]",
    dot: "bg-[#b42318]",
  },
  partial_recovery: {
    label: "Partial Recovery",
    className: "bg-[#fef7e0] text-[#9a5b00] border-[#f3dca0]",
    dot: "bg-[#d97706]",
  },
  recovered: {
    label: "Recovered",
    className: "bg-[#e8f6ee] text-[#16794c] border-[#ccebd8]",
    dot: "bg-[#16a34a]",
  },
  written_off: {
    label: "Written Off",
    className: "bg-[#f4f5f7] text-[#475467] border-[#d0d5dd]",
    dot: "bg-[#667085]",
  },

  // Strategy Approval Statuses
  draft: {
    label: "Draft",
    className: "bg-[#f4f5f7] text-[#475467] border-[#d0d5dd]",
    dot: "bg-[#667085]",
  },
  pending_approval: {
    label: "Pending Approval",
    className: "bg-[#fef7e0] text-[#9a5b00] border-[#f3dca0]",
    dot: "bg-[#d97706]",
  },
  approved: {
    label: "Approved",
    className: "bg-[#e8f6ee] text-[#16794c] border-[#ccebd8]",
    dot: "bg-[#16a34a]",
  },
  in_execution: {
    label: "In Execution",
    className: "bg-[#f4f5f7] text-[#1f2937] border-[#d0d5dd]",
    dot: "bg-[#344054]",
  },
  completed: {
    label: "Completed",
    className: "bg-[#e8f6ee] text-[#16794c] border-[#ccebd8]",
    dot: "bg-[#16a34a]",
  },
  rejected: {
    label: "Rejected",
    className: "bg-[#fce8e6] text-[#b42318] border-[#f6c9c5]",
    dot: "bg-[#d92d20]",
  },

  // Security / Documentation / Verification Statuses
  perfected: {
    label: "Perfected",
    className: "bg-[#e8f6ee] text-[#16794c] border-[#ccebd8]",
    dot: "bg-[#16a34a]",
  },
  under_review: {
    label: "Under Review",
    className: "bg-[#fef7e0] text-[#9a5b00] border-[#f3dca0]",
    dot: "bg-[#d97706]",
  },
  deficiency_flagged: {
    label: "Deficiency Flagged",
    className: "bg-[#fce8e6] text-[#b42318] border-[#f6c9c5]",
    dot: "bg-[#d92d20]",
  },
  verified: {
    label: "Verified",
    className: "bg-[#e8f6ee] text-[#16794c] border-[#ccebd8]",
    dot: "bg-[#16a34a]",
  },
  pending_verification: {
    label: "Pending Verification",
    className: "bg-[#fef7e0] text-[#9a5b00] border-[#f3dca0]",
    dot: "bg-[#d97706]",
  },
  disputed: {
    label: "Disputed",
    className: "bg-[#fce8e6] text-[#b42318] border-[#f6c9c5]",
    dot: "bg-[#d92d20]",
  },

  // Legal Proceedings Statuses
  demand_letter: {
    label: "Demand Letter Issued",
    className: "bg-[#fef7e0] text-[#9a5b00] border-[#f3dca0]",
    dot: "bg-[#d97706]",
  },
  filing_prepared: {
    label: "Filing Prepared",
    className: "bg-[#f4f5f7] text-[#344054] border-[#d0d5dd]",
    dot: "bg-[#475467]",
  },
  active_litigation: {
    label: "Active Litigation",
    className: "bg-[#fce8e6] text-[#b42318] border-[#f6c9c5]",
    dot: "bg-[#b42318]",
  },
  stay_negotiation: {
    label: "Stay / Negotiation",
    className: "bg-[#fef7e0] text-[#9a5b00] border-[#f3dca0]",
    dot: "bg-[#d97706]",
  },
  judgment_entered: {
    label: "Judgment Entered",
    className: "bg-[#f4f5f7] text-[#1f2937] border-[#d0d5dd]",
    dot: "bg-[#344054]",
  },
  settled: {
    label: "Settled",
    className: "bg-[#e8f6ee] text-[#16794c] border-[#ccebd8]",
    dot: "bg-[#16a34a]",
  },

  // Investor Communication Statuses
  up_to_date: {
    label: "Up to Date",
    className: "bg-[#e8f6ee] text-[#16794c] border-[#ccebd8]",
    dot: "bg-[#16a34a]",
  },
  update_due: {
    label: "Update Due",
    className: "bg-[#fef7e0] text-[#9a5b00] border-[#f3dca0]",
    dot: "bg-[#d97706]",
  },
  overdue_update: {
    label: "Overdue Update",
    className: "bg-[#fce8e6] text-[#b42318] border-[#f6c9c5]",
    dot: "bg-[#d92d20]",
  },
  no_update_sent: {
    label: "No Update Sent",
    className: "bg-[#f4f5f7] text-[#475467] border-[#d0d5dd]",
    dot: "bg-[#667085]",
  },

  // Severity / Priority
  critical: {
    label: "Critical",
    className: "bg-[#fce8e6] text-[#b42318] border-[#f6c9c5]",
    dot: "bg-[#d92d20]",
  },
  high: {
    label: "High",
    className: "bg-[#fef7e0] text-[#9a5b00] border-[#f3dca0]",
    dot: "bg-[#d97706]",
  },
  normal: {
    label: "Standard",
    className: "bg-[#f4f5f7] text-[#475467] border-[#d0d5dd]",
    dot: "bg-[#667085]",
  },
};

export const STRATEGY_APPROACHES = [
  "Repayment Negotiation",
  "Loan Restructuring",
  "Collateral Enforcement",
  "Legal Recovery",
  "Asset Sale / Loan Sale",
];

export const RECOVERY_STATUS_OPTIONS = [
  { value: "defaulted", label: "Defaulted" },
  { value: "notice_sent", label: "Notice Sent" },
  { value: "in_negotiation", label: "In Negotiation" },
  { value: "restructuring", label: "Restructuring" },
  { value: "collateral_enforcement", label: "Collateral Enforcement" },
  { value: "legal_action", label: "Legal Action" },
  { value: "partial_recovery", label: "Partial Recovery" },
  { value: "recovered", label: "Recovered" },
  { value: "written_off", label: "Written Off" },
];

export function formatMoney(amount, exact = false) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return exact ? "$0.00" : "$0";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: exact ? 2 : 0,
    maximumFractionDigits: exact ? 2 : 0,
  }).format(num);
}

export function formatShortDate(dateStr) {
  if (!dateStr) return "—";
  const d = new Date(dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(d);
}

export function nowTimestamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

export function matchesDurationBucket(daysOverdue, bucket) {
  if (bucket === "all") return true;
  if (bucket === "under_30") return daysOverdue < 30;
  if (bucket === "30_90") return daysOverdue >= 30 && daysOverdue <= 90;
  if (bucket === "91_180") return daysOverdue >= 91 && daysOverdue <= 180;
  if (bucket === "over_180") return daysOverdue > 180;
  return true;
}

export function calculateValuationDeltaPct(original, latest) {
  const orig = Number(original);
  const curr = Number(latest);
  if (!Number.isFinite(orig) || orig <= 0 || !Number.isFinite(curr)) return 0;
  return ((curr - orig) / orig) * 100;
}

export function calculateWaterfallDistribution(deal, grossRecovered, expenses, trusteeFee = 0) {
  const gross = Math.max(0, Number(grossRecovered) || 0);
  const exp = Math.max(0, Number(expenses) || 0);
  const fee = Math.max(0, Number(trusteeFee) || 0);
  const netDistributable = Math.max(0, gross - exp - fee);

  // Contractual waterfall tiers (simplified illustrative split against accrued interest vs principal)
  const interestAllocation = Math.min(netDistributable, Number(deal?.overdueInterest || 0));
  const principalAllocation = Math.max(0, netDistributable - interestAllocation);

  const investors = deal?.investors ?? [];
  const totalInvested = investors.reduce((sum, inv) => sum + Number(inv.investedAmount || 0), 0);

  const entitlements = investors.map((inv) => {
    const ownershipPct =
      inv.ownershipPct ?? (totalInvested > 0 ? (inv.investedAmount / totalInvested) * 100 : 0);
    const share = ownershipPct / 100;
    const interestShare = interestAllocation * share;
    const principalShare = principalAllocation * share;
    return {
      ...inv,
      ownershipPct,
      interestEntitlement: interestShare,
      principalEntitlement: principalShare,
      totalEntitlement: interestShare + principalShare,
    };
  });

  return {
    gross,
    expenses: exp,
    trusteeFee: fee,
    netDistributable,
    interestAllocation,
    principalAllocation,
    entitlements,
  };
}

function escapeCsvCell(value) {
  const raw = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function downloadCsvFile(filename, headers, rows) {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
