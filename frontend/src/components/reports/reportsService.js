// API-ready service layer for the Reports & Audit Logs module.
// Swap the mock returns below with apiFetch(...) calls when backend endpoints ship:
//   - GET /admin/reports/overview?range=<range>&from=<iso>&to=<iso>
//   - GET /admin/audit-logs?...
//   - POST /admin/reports/generate

import {
  BORROWER_REPORT_ROWS,
  BORROWER_REPORT_SUMMARY,
  COMPLIANCE_REPORT_ITEMS,
  DAILY_7D_SERIES,
  DATA_SOURCE_NOTICE,
  INITIAL_AUDIT_LOGS,
  INITIAL_REPORT_HISTORY,
  INVESTOR_REPORT_ROWS,
  INVESTOR_REPORT_SUMMARY,
  LOAN_PERFORMANCE_REPORTS,
  MONTHLY_FINANCIAL_SERIES,
  OVERVIEW_SNAPSHOTS,
  REPORT_TEMPLATES,
  WEEKLY_30D_SERIES,
} from "./reportsMockData";
import { getDateRangeBounds, getDateRangeLabel, nowIsoString } from "./reportsUtils";

export function getSeriesForRange(rangeKey, customFrom, customTo) {
  if (rangeKey === "7d") return DAILY_7D_SERIES;
  if (rangeKey === "30d") return WEEKLY_30D_SERIES;
  if (rangeKey === "3m") return MONTHLY_FINANCIAL_SERIES.slice(-3);
  if (rangeKey === "6m") return MONTHLY_FINANCIAL_SERIES.slice(-6);
  if (rangeKey === "12m") return MONTHLY_FINANCIAL_SERIES;

  if (rangeKey === "custom") {
    const { start, end } = getDateRangeBounds("custom", customFrom, customTo);
    const filtered = MONTHLY_FINANCIAL_SERIES.filter((point) => {
      const pointDate = new Date(`${point.key}-15T00:00:00Z`);
      if (start && pointDate < new Date(start.getFullYear(), start.getMonth(), 1)) return false;
      if (end && pointDate > end) return false;
      return true;
    });
    return filtered.length > 0 ? filtered : MONTHLY_FINANCIAL_SERIES.slice(-6);
  }

  return MONTHLY_FINANCIAL_SERIES.slice(-6);
}

export function getOverviewSnapshotForRange(rangeKey, customFrom, customTo, liveOverview = null) {
  if (rangeKey !== "custom" && OVERVIEW_SNAPSHOTS[rangeKey]) {
    return {
      ...OVERVIEW_SNAPSHOTS[rangeKey],
      liveDealCount: liveOverview?.summary?.totalDeals ?? null,
      liveUserCount: liveOverview?.summary?.registeredUsers ?? null,
      liveSimulatedVolume: liveOverview?.summary?.simulatedInvestmentsVolume ?? null,
    };
  }

  // Compute custom range snapshot directly from the filtered series (no fabricated random numbers)
  const series = getSeriesForRange(rangeKey, customFrom, customTo);
  const deployed = series.reduce((sum, item) => sum + item.deployed, 0);
  const repaid = series.reduce((sum, item) => sum + item.repaid, 0);
  const latestOutstanding = series[series.length - 1]?.outstanding ?? 0;

  return {
    totalLoans: OVERVIEW_SNAPSHOTS["6m"].totalLoans,
    totalLoansDelta: null,
    totalCapitalFunded: deployed,
    fundedDelta: null,
    totalCapitalRepaid: repaid,
    repaidDelta: null,
    outstandingCapital: latestOutstanding,
    outstandingDelta: null,
    activeInvestors: OVERVIEW_SNAPSHOTS["6m"].activeInvestors,
    investorsDelta: null,
    defaultedLoans: OVERVIEW_SNAPSHOTS["6m"].defaultedLoans,
    defaultedDelta: null,
    totalRecoveryAmount: OVERVIEW_SNAPSHOTS["6m"].totalRecoveryAmount,
    recoveryDelta: null,
    pendingRepayments: OVERVIEW_SNAPSHOTS["6m"].pendingRepayments,
    pendingDelta: null,
    liveDealCount: liveOverview?.summary?.totalDeals ?? null,
    liveUserCount: liveOverview?.summary?.registeredUsers ?? null,
    liveSimulatedVolume: liveOverview?.summary?.simulatedInvestmentsVolume ?? null,
  };
}

export function getReportsBundle() {
  return {
    dataSource: DATA_SOURCE_NOTICE,
    loanPerformanceReports: LOAN_PERFORMANCE_REPORTS,
    investorSummary: INVESTOR_REPORT_SUMMARY,
    investors: INVESTOR_REPORT_ROWS,
    borrowerSummary: BORROWER_REPORT_SUMMARY,
    borrowers: BORROWER_REPORT_ROWS,
    complianceItems: COMPLIANCE_REPORT_ITEMS,
    templates: REPORT_TEMPLATES,
    initialHistory: INITIAL_REPORT_HISTORY,
    initialAuditLogs: INITIAL_AUDIT_LOGS,
  };
}

export function buildReportExportPayload({
  templateId,
  rangeKey,
  customFrom,
  customTo,
  statusFilter = "all",
  auditLogs = [],
}) {
  const template =
    REPORT_TEMPLATES.find((t) => t.id === templateId) || REPORT_TEMPLATES[0];
  const dateLabel = getDateRangeLabel(rangeKey, customFrom, customTo);
  const series = getSeriesForRange(rangeKey, customFrom, customTo);

  const meta = [
    { label: "Report Category", value: template.category },
    { label: "Date Range", value: dateLabel },
    { label: "Filter", value: statusFilter === "all" ? "All records" : statusFilter },
    { label: "Generated", value: nowIsoString().slice(0, 16).replace("T", " ") + " UTC" },
  ];

  if (template.id === "tpl-monthly-financial") {
    return {
      title: template.name,
      subtitle: template.description,
      meta,
      summary: [
        { label: "Capital Deployed", value: `$${series.reduce((s, d) => s + d.deployed, 0).toLocaleString()}` },
        { label: "Capital Repaid", value: `$${series.reduce((s, d) => s + d.repaid, 0).toLocaleString()}` },
        { label: "Ending Outstanding", value: `$${(series[series.length - 1]?.outstanding ?? 0).toLocaleString()}` },
        { label: "Platform Revenue", value: `$${series.reduce((s, d) => s + d.revenue, 0).toLocaleString()}` },
      ],
      headers: ["Period", "Capital Deployed (USD)", "Capital Repaid (USD)", "Outstanding Balance (USD)", "Platform Revenue (USD)"],
      rows: series.map((p) => [p.fullLabel, p.deployed, p.repaid, p.outstanding, p.revenue]),
    };
  }

  if (template.id === "tpl-loan-performance") {
    const src = LOAN_PERFORMANCE_REPORTS[0];
    return {
      title: template.name,
      subtitle: template.description,
      meta,
      summary: src.metrics,
      headers: src.headers,
      rows: src.rows.filter((r) =>
        statusFilter === "all" ? true : String(r[r.length - 1]).toLowerCase().includes(statusFilter.toLowerCase())
      ),
    };
  }

  if (template.id === "tpl-investor-activity") {
    const filtered = INVESTOR_REPORT_ROWS.filter((inv) =>
      statusFilter === "all" ? true : inv.status === statusFilter
    );
    return {
      title: template.name,
      subtitle: template.description,
      meta,
      summary: [
        { label: "Registered Investors", value: String(INVESTOR_REPORT_SUMMARY.totalRegistered) },
        { label: "Active Investors", value: String(INVESTOR_REPORT_SUMMARY.activeInvestors) },
        { label: "Investment Volume", value: `$${(INVESTOR_REPORT_SUMMARY.totalInvestmentVolume / 1e6).toFixed(2)}M` },
        { label: "Returns Distributed", value: `$${(INVESTOR_REPORT_SUMMARY.totalReturnsDistributed / 1e6).toFixed(2)}M` },
      ],
      headers: ["Investor ID", "Investor Name", "Total Invested (USD)", "Investments", "Total Returns (USD)", "Status"],
      rows: filtered.map((inv) => [
        inv.id,
        inv.name,
        inv.totalInvested,
        inv.numInvestments,
        inv.totalReturns,
        inv.status,
      ]),
    };
  }

  if (template.id === "tpl-borrower-activity") {
    const filtered = BORROWER_REPORT_ROWS.filter((brw) =>
      statusFilter === "all" ? true : brw.status === statusFilter
    );
    return {
      title: template.name,
      subtitle: template.description,
      meta,
      summary: [
        { label: "Total Borrowers", value: String(BORROWER_REPORT_SUMMARY.totalBorrowers) },
        { label: "Approved Borrowers", value: String(BORROWER_REPORT_SUMMARY.approvedBorrowers) },
        { label: "Loans Approved", value: String(BORROWER_REPORT_SUMMARY.totalLoansApproved) },
        { label: "Outstanding", value: `$${(BORROWER_REPORT_SUMMARY.outstandingObligations / 1e6).toFixed(2)}M` },
      ],
      headers: ["Borrower ID", "Borrower Name", "Total Loans", "Total Borrowed (USD)", "Outstanding (USD)", "Repayment Status"],
      rows: filtered.map((b) => [
        b.id,
        b.name,
        b.totalLoans,
        b.totalBorrowed,
        b.outstandingAmount,
        b.status,
      ]),
    };
  }

  if (template.id === "tpl-repayment") {
    const src = LOAN_PERFORMANCE_REPORTS[1];
    return {
      title: template.name,
      subtitle: template.description,
      meta,
      summary: src.metrics,
      headers: src.headers,
      rows: src.rows,
    };
  }

  if (template.id === "tpl-default-recovery") {
    const src = LOAN_PERFORMANCE_REPORTS[3];
    const rec = LOAN_PERFORMANCE_REPORTS[4];
    return {
      title: template.name,
      subtitle: template.description,
      meta,
      summary: [...src.metrics.slice(0, 2), ...rec.metrics.slice(0, 2)],
      headers: src.headers,
      rows: src.rows,
    };
  }

  if (template.id === "tpl-compliance") {
    return {
      title: template.name,
      subtitle: template.description,
      meta,
      summary: COMPLIANCE_REPORT_ITEMS.slice(0, 4).map((c) => ({
        label: c.title,
        value: c.metric,
      })),
      headers: ["Check", "Key Metric", "Summary", "Status"],
      rows: COMPLIANCE_REPORT_ITEMS.map((c) => [c.title, c.metric, c.subtext, c.status]),
    };
  }

  // Audit Activity Report
  const filteredAudit = auditLogs.filter((entry) =>
    statusFilter === "all" ? true : entry.status === statusFilter
  );
  return {
    title: template.name,
    subtitle: template.description,
    meta,
    summary: [
      { label: "Total Activities", value: String(filteredAudit.length) },
      { label: "Successful", value: String(filteredAudit.filter((a) => a.status === "success").length) },
      { label: "Failed", value: String(filteredAudit.filter((a) => a.status === "failed").length) },
      { label: "Admin Actions", value: String(filteredAudit.filter((a) => a.role === "Admin").length) },
    ],
    headers: ["Audit ID", "Timestamp (UTC)", "User", "Role", "Action", "Category", "Module", "Reference ID", "Status"],
    rows: filteredAudit.map((a) => [
      a.id,
      a.timestamp,
      a.userName,
      a.role,
      a.action,
      a.category,
      a.module,
      a.referenceId,
      a.status,
    ]),
  };
}
