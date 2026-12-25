// Utility helpers for the Repayment Management module.

export const STATUS_STYLES = {
  // Borrower Payment Status
  upcoming: {
    label: "Upcoming",
    className: "bg-[#f1f3f4] text-[#4b5563] border-[#e2e5e9]",
    dot: "bg-[#6b7280]",
  },
  due_today: {
    label: "Due Today",
    className: "bg-[#fff4e5] text-[#b45309] border-[#fde2b8]",
    dot: "bg-[#d97706]",
  },
  paid: {
    label: "Paid",
    className: "bg-[#e8f6ee] text-[#16794c] border-[#ccebd8]",
    dot: "bg-[#16a34a]",
  },
  partially_paid: {
    label: "Partially Paid",
    className: "bg-[#fff4e5] text-[#b45309] border-[#fde2b8]",
    dot: "bg-[#ea580c]",
  },
  overdue: {
    label: "Overdue",
    className: "bg-[#fce8e6] text-[#c5221f] border-[#f8ccc8]",
    dot: "bg-[#dc2626]",
  },
  under_verification: {
    label: "Under Verification",
    className: "bg-[#fef7e0] text-[#b06000] border-[#fae3a4]",
    dot: "bg-[#d97706]",
  },

  // Verification Status
  pending: {
    label: "Pending",
    className: "bg-[#fef7e0] text-[#b06000] border-[#fae3a4]",
    dot: "bg-[#d97706]",
  },
  verified: {
    label: "Verified",
    className: "bg-[#e8f6ee] text-[#16794c] border-[#ccebd8]",
    dot: "bg-[#16a34a]",
  },
  rejected: {
    label: "Rejected",
    className: "bg-[#fce8e6] text-[#c5221f] border-[#f8ccc8]",
    dot: "bg-[#dc2626]",
  },

  // Allocation Status
  not_started: {
    label: "Not Started",
    className: "bg-[#f1f3f4] text-[#5c5f66] border-[#e2e5e9]",
    dot: "bg-[#9ca3af]",
  },
  pending_allocation: {
    label: "Pending Allocation",
    className: "bg-[#fef7e0] text-[#b06000] border-[#fae3a4]",
    dot: "bg-[#d97706]",
  },
  on_hold: {
    label: "On Hold",
    className: "bg-[#fff4e5] text-[#9a3412] border-[#fed7aa]",
    dot: "bg-[#ea580c]",
  },
  allocated: {
    label: "Allocated",
    className: "bg-[#f2ecff] text-[#4b29d6] border-[#dfd3ff]",
    dot: "bg-[#623cea]",
  },

  // Payout Status
  approved: {
    label: "Approved",
    className: "bg-[#e8f0fe] text-[#1a56db] border-[#c8dcfb]",
    dot: "bg-[#2563eb]",
  },
  processing: {
    label: "Processing",
    className: "bg-[#f2ecff] text-[#4b29d6] border-[#dfd3ff]",
    dot: "bg-[#623cea]",
  },
  completed: {
    label: "Completed",
    className: "bg-[#e8f6ee] text-[#16794c] border-[#ccebd8]",
    dot: "bg-[#16a34a]",
  },
  failed: {
    label: "Failed",
    className: "bg-[#fce8e6] text-[#c5221f] border-[#f8ccc8]",
    dot: "bg-[#dc2626]",
  },

  // Bank Feed reconciliation tags
  settled: {
    label: "Bank Settled",
    className: "bg-[#e8f6ee] text-[#16794c] border-[#ccebd8]",
    dot: "bg-[#16a34a]",
  },
  matched_pending_final: {
    label: "Matched (Provisional)",
    className: "bg-[#fef7e0] text-[#b06000] border-[#fae3a4]",
    dot: "bg-[#d97706]",
  },
  awaiting_feed: {
    label: "Awaiting Bank Feed",
    className: "bg-[#fff4e5] text-[#b45309] border-[#fde2b8]",
    dot: "bg-[#ea580c]",
  },
  amount_mismatch: {
    label: "Amount Mismatch",
    className: "bg-[#fce8e6] text-[#c5221f] border-[#f8ccc8]",
    dot: "bg-[#dc2626]",
  },
  not_found: {
    label: "Not Found in Feed",
    className: "bg-[#fce8e6] text-[#c5221f] border-[#f8ccc8]",
    dot: "bg-[#dc2626]",
  },
};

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

export function getOutstandingAmount(item) {
  return Math.max(0, Number(item.expectedAmount || 0) - Number(item.receivedAmount || 0));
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

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function openPrintableReport(title, subtitle, headers, rows) {
  const win = window.open("", "_blank", "noopener,noreferrer,width=1024,height=720");
  if (!win) return false;
  const headHtml = headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("");
  const bodyHtml = rows
    .map(
      (r) =>
        `<tr>${r
          .map((cell) => `<td>${escapeHtml(cell)}</td>`)
          .join("")}</tr>`
    )
    .join("");
  win.document.write(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #141416; padding: 32px; }
    h1 { font-size: 20px; margin: 0 0 4px; }
    p.sub { font-size: 12px; color: #5c5f66; margin: 0 0 20px; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 99px; background: #fef7e0; color: #b06000; font-size: 11px; margin-bottom: 16px; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    th, td { border: 1px solid #e6e6eb; padding: 7px 9px; text-align: left; }
    th { background: #faf9fd; font-weight: 600; color: #444746; }
    @media print { .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="badge">Accrelith UI Prototype — Mock Data Export (Not a live financial statement)</div>
  <h1>${escapeHtml(title)}</h1>
  <p class="sub">${escapeHtml(subtitle)} • Generated ${escapeHtml(new Date().toLocaleString())}</p>
  <button class="no-print" onclick="window.print()" style="margin-bottom:16px;padding:8px 16px;border-radius:99px;border:none;background:#141416;color:#fff;cursor:pointer;">Print / Save as PDF</button>
  <table><thead><tr>${headHtml}</tr></thead><tbody>${bodyHtml}</tbody></table>
</body>
</html>`);
  win.document.close();
  return true;
}

export function downloadPayoutStatement(payout) {
  const lines = [
    "================================================================",
    "ACCRELITH PRIVATE CREDIT — INVESTOR PAYOUT STATEMENT (PROTOTYPE)",
    "================================================================",
    "Notice: Simulated UI prototype document. No live funds transferred.",
    "",
    `Statement ID:        ${payout.id}`,
    `Transaction Ref:     ${payout.transactionRef}`,
    `Deal ID:             ${payout.dealId}`,
    `Investor Name:       ${payout.investorName}`,
    `Investor ID:         ${payout.investorId}`,
    `Payout Date:         ${payout.payoutDate}`,
    `Payout Method:       ${payout.payoutMethod}`,
    `Receiving Account:   ${payout.bankAccountMasked}`,
    "",
    "LIFECYCLE STATUSES",
    `  Borrower Payment:  ${payout.borrowerPaymentStatus.toUpperCase()}`,
    `  Allocation Status: ${payout.allocationStatus.toUpperCase()}`,
    `  Investor Payout:   ${payout.payoutStatus.toUpperCase()}`,
    "",
    "AMOUNT BREAKDOWN",
    `  Principal Amount:  ${formatMoney(payout.principalAmount, true)}`,
    `  Interest Amount:   ${formatMoney(payout.interestAmount, true)}`,
    `  Fees / Deductions: -${formatMoney(payout.deduction, true)}`,
    `  --------------------------------------------------------------`,
    `  NET PAYOUT TOTAL:  ${formatMoney(payout.totalPayout, true)}`,
    "",
    `Generated: ${new Date().toISOString()}`,
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `Accrelith_Payout_Statement_${payout.id}.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function nowTimestamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}
