// Utilities, status metadata, date filtering, and safe client-side exporters
// for the Accrelith Reports & Audit Logs module.

// Deterministic reference date aligned with existing admin modules.
export const REFERENCE_NOW = new Date("2026-12-26T18:00:00Z");

export const DATE_RANGE_OPTIONS = [
  { value: "7d", label: "Last 7 days", days: 7 },
  { value: "30d", label: "Last 30 days", days: 30 },
  { value: "3m", label: "Last 3 months", days: 90 },
  { value: "6m", label: "Last 6 months", days: 180 },
  { value: "12m", label: "Last 12 months", days: 365 },
  { value: "custom", label: "Custom date range", days: null },
];

export const AUDIT_CATEGORIES = [
  "User Activities",
  "Deal Activities",
  "Investment Activities",
  "Repayment Activities",
  "Loan Servicing Activities",
  "Default & Recovery Activities",
  "Compliance Activities",
  "Blockchain Activities",
  "System Activities",
];

export const AUDIT_ROLES = [
  "Admin",
  "Compliance Officer",
  "Finance Ops",
  "System",
  "Investor",
  "Borrower",
];

export const AUDIT_MODULES = [
  "Deal Verification",
  "Repayment Management",
  "Loan Servicing",
  "Default Management",
  "Investment",
  "Deal Submission",
  "Compliance & KYC",
  "User Management",
  "Reports & Audit Logs",
  "Blockchain",
];

export const STATUS_BADGE_META = {
  // General / Audit
  success: {
    label: "Success",
    className: "bg-[#e8f6ee] text-[#16794c] border-[#ccebd8]",
    dot: "bg-[#16a34a]",
  },
  failed: {
    label: "Failed",
    className: "bg-[#fce8e6] text-[#b42318] border-[#f6c9c5]",
    dot: "bg-[#d92d20]",
  },
  warning: {
    label: "Warning",
    className: "bg-[#fef7e0] text-[#9a5b00] border-[#f3dca0]",
    dot: "bg-[#d97706]",
  },
  // Investor / Loan / Borrower statuses
  active: {
    label: "Active",
    className: "bg-[#e8f6ee] text-[#16794c] border-[#ccebd8]",
    dot: "bg-[#16a34a]",
  },
  verified: {
    label: "Verified",
    className: "bg-[#e8f6ee] text-[#16794c] border-[#ccebd8]",
    dot: "bg-[#16a34a]",
  },
  approved: {
    label: "Approved",
    className: "bg-[#e8f6ee] text-[#16794c] border-[#ccebd8]",
    dot: "bg-[#16a34a]",
  },
  clear: {
    label: "Clear",
    className: "bg-[#e8f6ee] text-[#16794c] border-[#ccebd8]",
    dot: "bg-[#16a34a]",
  },
  on_time: {
    label: "On Time",
    className: "bg-[#e8f6ee] text-[#16794c] border-[#ccebd8]",
    dot: "bg-[#16a34a]",
  },
  current: {
    label: "Current",
    className: "bg-[#e8f6ee] text-[#16794c] border-[#ccebd8]",
    dot: "bg-[#16a34a]",
  },
  repaid: {
    label: "Repaid",
    className: "bg-[#eff6ff] text-[#1d4ed8] border-[#bfdbfe]",
    dot: "bg-[#2563eb]",
  },
  completed: {
    label: "Completed",
    className: "bg-[#e8f6ee] text-[#16794c] border-[#ccebd8]",
    dot: "bg-[#16a34a]",
  },
  ready: {
    label: "Ready",
    className: "bg-[#e8f6ee] text-[#16794c] border-[#ccebd8]",
    dot: "bg-[#16a34a]",
  },
  pending: {
    label: "Pending",
    className: "bg-[#fef7e0] text-[#9a5b00] border-[#f3dca0]",
    dot: "bg-[#d97706]",
  },
  pending_review: {
    label: "Pending Review",
    className: "bg-[#fef7e0] text-[#9a5b00] border-[#f3dca0]",
    dot: "bg-[#d97706]",
  },
  partial: {
    label: "Partial",
    className: "bg-[#fef7e0] text-[#9a5b00] border-[#f3dca0]",
    dot: "bg-[#d97706]",
  },
  late: {
    label: "Late",
    className: "bg-[#fef7e0] text-[#9a5b00] border-[#f3dca0]",
    dot: "bg-[#d97706]",
  },
  watch: {
    label: "Watchlist",
    className: "bg-[#fef7e0] text-[#9a5b00] border-[#f3dca0]",
    dot: "bg-[#d97706]",
  },
  in_review: {
    label: "In Review",
    className: "bg-[#eff6ff] text-[#1d4ed8] border-[#bfdbfe]",
    dot: "bg-[#2563eb]",
  },
  defaulted: {
    label: "Defaulted",
    className: "bg-[#fce8e6] text-[#b42318] border-[#f6c9c5]",
    dot: "bg-[#d92d20]",
  },
  flagged: {
    label: "Flagged",
    className: "bg-[#fce8e6] text-[#b42318] border-[#f6c9c5]",
    dot: "bg-[#d92d20]",
  },
  rejected: {
    label: "Rejected",
    className: "bg-[#fce8e6] text-[#b42318] border-[#f6c9c5]",
    dot: "bg-[#d92d20]",
  },
  suspended: {
    label: "Suspended",
    className: "bg-[#fce8e6] text-[#b42318] border-[#f6c9c5]",
    dot: "bg-[#d92d20]",
  },
  low_risk: {
    label: "Low Risk",
    className: "bg-[#e8f6ee] text-[#16794c] border-[#ccebd8]",
    dot: "bg-[#16a34a]",
  },
  moderate_risk: {
    label: "Moderate",
    className: "bg-[#fef7e0] text-[#9a5b00] border-[#f3dca0]",
    dot: "bg-[#d97706]",
  },
  high_risk: {
    label: "High Risk",
    className: "bg-[#fce8e6] text-[#b42318] border-[#f6c9c5]",
    dot: "bg-[#d92d20]",
  },
  neutral: {
    label: "Inactive",
    className: "bg-[#f4f5f7] text-[#344054] border-[#d0d5dd]",
    dot: "bg-[#667085]",
  },
  processing: {
    label: "Processing",
    className: "bg-[#eff6ff] text-[#1d4ed8] border-[#bfdbfe]",
    dot: "bg-[#2563eb]",
  },
};

export const ROLE_BADGE_CLASS = {
  Admin: "bg-[#f2ecff] text-[#4b29d6] border-[#dcd0ff]",
  "Compliance Officer": "bg-[#eff6ff] text-[#1d4ed8] border-[#bfdbfe]",
  "Finance Ops": "bg-[#e8f6ee] text-[#16794c] border-[#ccebd8]",
  System: "bg-[#f4f5f7] text-[#344054] border-[#d0d5dd]",
  Investor: "bg-[#fef7e0] text-[#9a5b00] border-[#f3dca0]",
  Borrower: "bg-[#f4f5f7] text-[#475467] border-[#e6e6eb]",
};

export function formatCompactCurrency(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return "$0";
  if (Math.abs(num) >= 1_000_000) {
    return `$${(num / 1_000_000).toFixed(2)}M`;
  }
  if (Math.abs(num) >= 1_000) {
    return `$${(num / 1_000).toFixed(1)}K`;
  }
  return `$${Math.round(num)}`;
}

export function formatMoneyExact(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return "$0.00";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatTimestampDisplay(isoString) {
  if (!isoString) return "—";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone: "UTC",
  }).format(date);
}

export function formatShortDate(dateValue) {
  if (!dateValue) return "—";
  const d = new Date(
    String(dateValue).includes("T") ? dateValue : `${dateValue}T00:00:00Z`
  );
  if (Number.isNaN(d.getTime())) return String(dateValue);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}

export function getDateRangeBounds(rangeKey, customFrom, customTo) {
  const end = new Date(REFERENCE_NOW);
  if (rangeKey === "custom") {
    const startDate = customFrom ? new Date(`${customFrom}T00:00:00Z`) : null;
    const endDate = customTo ? new Date(`${customTo}T23:59:59Z`) : end;
    return {
      start: startDate && !Number.isNaN(startDate.getTime()) ? startDate : null,
      end: endDate && !Number.isNaN(endDate.getTime()) ? endDate : end,
    };
  }
  const opt = DATE_RANGE_OPTIONS.find((o) => o.value === rangeKey);
  const days = opt?.days ?? 180;
  const start = new Date(end.getTime() - days * 24 * 60 * 60 * 1000);
  return { start, end };
}

export function isIsoInRange(isoValue, rangeKey, customFrom, customTo) {
  if (!isoValue) return true;
  const target = new Date(isoValue);
  if (Number.isNaN(target.getTime())) return true;
  const { start, end } = getDateRangeBounds(rangeKey, customFrom, customTo);
  if (start && target < start) return false;
  if (end && target > end) return false;
  return true;
}

export function getDateRangeLabel(rangeKey, customFrom, customTo) {
  if (rangeKey === "custom") {
    if (customFrom && customTo) return `${customFrom} to ${customTo}`;
    if (customFrom) return `From ${customFrom}`;
    if (customTo) return `Up to ${customTo}`;
    return "Custom range";
  }
  return DATE_RANGE_OPTIONS.find((o) => o.value === rangeKey)?.label || "Last 6 months";
}

export function nowIsoString() {
  return new Date().toISOString();
}

export function escapeCsvCell(value) {
  const raw = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function slugifyFilename(name) {
  return String(name || "accrelith_report")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

export function exportAsCsv(filename, headers, rows) {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  triggerBlobDownload(blob, filename.endsWith(".csv") ? filename : `${filename}.csv`);
}

// Produces an Excel-compatible SpreadsheetML (.xls) document without extra dependencies.
export function exportAsExcel(filename, title, headers, rows, metadataLine = "") {
  const headerCells = headers
    .map(
      (h) =>
        `<Cell ss:StyleID="hdr"><Data ss:Type="String">${escapeHtml(h)}</Data></Cell>`
    )
    .join("");

  const bodyRows = rows
    .map((row) => {
      const cells = row
        .map((cell) => {
          const isNumeric = typeof cell === "number" && Number.isFinite(cell);
          const type = isNumeric ? "Number" : "String";
          const safeVal = isNumeric
            ? cell
            : /^[=+\-@\t\r]/.test(String(cell ?? ""))
              ? `'${cell}`
              : cell;
          return `<Cell><Data ss:Type="${type}">${escapeHtml(safeVal)}</Data></Cell>`;
        })
        .join("");
      return `<Row>${cells}</Row>`;
    })
    .join("");

  const xml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="title"><Font ss:Bold="1" ss:Size="13"/></Style>
    <Style ss:ID="meta"><Font ss:Italic="1" ss:Size="10" ss:Color="#555555"/></Style>
    <Style ss:ID="hdr"><Font ss:Bold="1"/><Interior ss:Color="#F4F5F7" ss:Pattern="Solid"/></Style>
  </Styles>
  <Worksheet ss:Name="Report">
    <Table>
      <Row><Cell ss:StyleID="title"><Data ss:Type="String">${escapeHtml(title)}</Data></Cell></Row>
      ${
        metadataLine
          ? `<Row><Cell ss:StyleID="meta"><Data ss:Type="String">${escapeHtml(metadataLine)}</Data></Cell></Row>`
          : ""
      }
      <Row/>
      <Row>${headerCells}</Row>
      ${bodyRows}
    </Table>
  </Worksheet>
</Workbook>`;

  const blob = new Blob([xml], { type: "application/vnd.ms-excel;charset=utf-8;" });
  triggerBlobDownload(blob, filename.endsWith(".xls") ? filename : `${filename}.xls`);
}

// Opens a clean, print-ready HTML report view so the user can save directly as PDF.
export function exportAsPrintablePdf({ title, subtitle, meta = [], summary = [], headers = [], rows = [] }) {
  const safeTitle = escapeHtml(title);
  const safeSubtitle = escapeHtml(subtitle || "Accrelith Admin Dashboard — Sample / Prototype Report");
  const metaHtml = meta
    .map(
      (item) =>
        `<div><span style="color:#667085;font-size:11px;display:block;">${escapeHtml(item.label)}</span><strong style="font-size:12px;">${escapeHtml(item.value)}</strong></div>`
    )
    .join("");
  const summaryHtml = summary
    .map(
      (s) =>
        `<div style="border:1px solid #e6e6eb;border-radius:8px;padding:10px 12px;"><div style="font-size:11px;color:#5c5f66;">${escapeHtml(s.label)}</div><div style="font-size:16px;font-weight:600;margin-top:4px;color:#141416;">${escapeHtml(s.value)}</div></div>`
    )
    .join("");
  const headerHtml = headers
    .map(
      (h) =>
        `<th style="text-align:left;padding:8px 10px;border-bottom:2px solid #e6e6eb;background:#f8f9fb;font-size:11px;color:#475467;">${escapeHtml(h)}</th>`
    )
    .join("");
  const rowsHtml = rows
    .map(
      (r) =>
        `<tr>${r
          .map(
            (c) =>
              `<td style="padding:7px 10px;border-bottom:1px solid #eef0f3;font-size:11px;color:#141416;">${escapeHtml(c)}</td>`
          )
          .join("")}</tr>`
    )
    .join("");

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${safeTitle} — Accrelith</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; margin: 32px; color: #141416; }
    .notice { margin: 16px 0; padding: 8px 12px; border: 1px solid #f3dca0; background: #fef7e0; color: #7d4900; font-size: 11px; border-radius: 6px; }
    .grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin: 18px 0; }
    .meta { display: flex; flex-wrap: wrap; gap: 24px; border-top: 1px solid #e6e6eb; border-bottom: 1px solid #e6e6eb; padding: 10px 0; margin-top: 12px; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; }
    @media print { .no-print { display: none; } body { margin: 16px; } }
  </style>
</head>
<body>
  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;">
    <div>
      <div style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#623cea;font-weight:600;">Accrelith Financial Operations</div>
      <h1 style="margin:4px 0 0;font-size:22px;">${safeTitle}</h1>
      <p style="margin:4px 0 0;font-size:12px;color:#5c5f66;">${safeSubtitle}</p>
    </div>
    <button class="no-print" onclick="window.print()" style="padding:8px 14px;border-radius:8px;border:1px solid #141416;background:#141416;color:#fff;font-size:12px;cursor:pointer;">Print / Save PDF</button>
  </div>
  <div class="meta">${metaHtml}</div>
  <div class="notice">Sample / Prototype Export — Data shown in this document is illustrative mock data and does not represent live financial settlements or blockchain confirmations.</div>
  ${summaryHtml ? `<div class="grid">${summaryHtml}</div>` : ""}
  ${headers.length ? `<table><thead><tr>${headerHtml}</tr></thead><tbody>${rowsHtml}</tbody></table>` : ""}
  <footer style="margin-top:28px;font-size:10px;color:#757882;border-top:1px solid #e6e6eb;padding-top:8px;">
    Accrelith RWA Tokenization Platform · Generated via Reports &amp; Audit Logs Module · Confidential Internal Operations Record
  </footer>
</body>
</html>`;

  const printWin = window.open("", "_blank", "noopener,noreferrer");
  if (printWin) {
    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
    return { openedPrintView: true };
  }

  // Fallback if popup blocked: download as printable HTML report
  const blob = new Blob([html], { type: "text/html;charset=utf-8;" });
  triggerBlobDownload(blob, `${slugifyFilename(title)}_printable.html`);
  return { openedPrintView: false };
}
