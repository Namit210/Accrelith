"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Banknote,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileBarChart2,
  FileSpreadsheet,
  FileText,
  Landmark,
  Scale,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
import { formatCurrency } from "@/lib/formatters";
import {
  CapitalDeploymentChart,
  OutstandingVsRepaidChart,
  PlatformRevenueChart,
  RepaymentTrendChart,
} from "./ReportsCharts";
import {
  CompactStatCard,
  PaginationBar,
  SortableHeader,
  StatusBadge,
} from "./ReportsPrimitives";
import {
  buildReportExportPayload,
  getOverviewSnapshotForRange,
  getSeriesForRange,
} from "./reportsService";
import {
  DATE_RANGE_OPTIONS,
  formatCompactCurrency,
  formatTimestampDisplay,
  getDateRangeLabel,
} from "./reportsUtils";

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

export default function ReportsTab({
  bundle,
  liveOverview,
  auditLogs,
  reportHistory,
  dateRange,
  customFrom,
  customTo,
  onDateRangeChange,
  onCustomFromChange,
  onCustomToChange,
  onOpenReportDetail,
  onExportReport,
  onGenerateReport,
  onDownloadHistoryReport,
}) {
  // Investor table state
  const [invSearch, setInvSearch] = useState("");
  const [invSort, setInvSort] = useState({ key: "totalInvested", dir: "desc" });
  const [invPage, setInvPage] = useState(1);
  const [invPageSize, setInvPageSize] = useState(5);

  // Borrower table state
  const [brwSearch, setBrwSearch] = useState("");
  const [brwSort, setBrwSort] = useState({ key: "outstandingAmount", dir: "desc" });
  const [brwPage, setBrwPage] = useState(1);
  const [brwPageSize, setBrwPageSize] = useState(5);

  // Report Generation Center state
  const [genTemplateId, setGenTemplateId] = useState(bundle.templates[0].id);
  const [genRange, setGenRange] = useState(dateRange);
  const [genCustomFrom, setGenCustomFrom] = useState(customFrom);
  const [genCustomTo, setGenCustomTo] = useState(customTo);
  const [genStatusFilter, setGenStatusFilter] = useState("all");
  const [historyPage, setHistoryPage] = useState(1);

  const rangeLabel = getDateRangeLabel(dateRange, customFrom, customTo);
  const series = useMemo(
    () => getSeriesForRange(dateRange, customFrom, customTo),
    [dateRange, customFrom, customTo]
  );
  const overview = useMemo(
    () => getOverviewSnapshotForRange(dateRange, customFrom, customTo, liveOverview),
    [dateRange, customFrom, customTo, liveOverview]
  );

  // Investor table filter + sort + pagination
  const filteredInvestors = useMemo(() => {
    const q = invSearch.trim().toLowerCase();
    const list = bundle.investors.filter((row) => {
      if (!q) return true;
      return [row.id, row.name, row.status].some((v) =>
        String(v ?? "").toLowerCase().includes(q)
      );
    });
    const factor = invSort.dir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      const av = a[invSort.key];
      const bv = b[invSort.key];
      if (typeof av === "number" && typeof bv === "number") return (av - bv) * factor;
      return collator.compare(String(av ?? ""), String(bv ?? "")) * factor;
    });
  }, [bundle.investors, invSearch, invSort]);

  const invTotalPages = Math.max(1, Math.ceil(filteredInvestors.length / invPageSize));
  const safeInvPage = Math.min(invPage, invTotalPages);
  const pagedInvestors = filteredInvestors.slice(
    (safeInvPage - 1) * invPageSize,
    safeInvPage * invPageSize
  );

  // Borrower table filter + sort + pagination
  const filteredBorrowers = useMemo(() => {
    const q = brwSearch.trim().toLowerCase();
    const list = bundle.borrowers.filter((row) => {
      if (!q) return true;
      return [row.id, row.name, row.status].some((v) =>
        String(v ?? "").toLowerCase().includes(q)
      );
    });
    const factor = brwSort.dir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      const av = a[brwSort.key];
      const bv = b[brwSort.key];
      if (typeof av === "number" && typeof bv === "number") return (av - bv) * factor;
      return collator.compare(String(av ?? ""), String(bv ?? "")) * factor;
    });
  }, [bundle.borrowers, brwSearch, brwSort]);

  const brwTotalPages = Math.max(1, Math.ceil(filteredBorrowers.length / brwPageSize));
  const safeBrwPage = Math.min(brwPage, brwTotalPages);
  const pagedBorrowers = filteredBorrowers.slice(
    (safeBrwPage - 1) * brwPageSize,
    safeBrwPage * brwPageSize
  );

  // Report generation history pagination
  const historyPageSize = 5;
  const historyTotalPages = Math.max(1, Math.ceil(reportHistory.length / historyPageSize));
  const safeHistoryPage = Math.min(historyPage, historyTotalPages);
  const pagedHistory = reportHistory.slice(
    (safeHistoryPage - 1) * historyPageSize,
    safeHistoryPage * historyPageSize
  );

  const selectedTemplate = useMemo(
    () => bundle.templates.find((t) => t.id === genTemplateId) || bundle.templates[0],
    [bundle.templates, genTemplateId]
  );

  function toggleInvSort(key) {
    setInvSort((prev) => ({
      key,
      dir: prev.key === key && prev.dir === "desc" ? "asc" : "desc",
    }));
  }

  function toggleBrwSort(key) {
    setBrwSort((prev) => ({
      key,
      dir: prev.key === key && prev.dir === "desc" ? "asc" : "desc",
    }));
  }

  function handlePreviewSelectedTemplate() {
    const payload = buildReportExportPayload({
      templateId: genTemplateId,
      rangeKey: genRange,
      customFrom: genCustomFrom,
      customTo: genCustomTo,
      statusFilter: genStatusFilter,
      auditLogs,
    });
    onOpenReportDetail({ ...payload, category: selectedTemplate.category });
  }

  function handleQuickExportLoanReport(report, format = "CSV") {
    onExportReport(format, {
      title: report.name,
      subtitle: report.description,
      category: report.category,
      meta: [
        { label: "Report Category", value: report.category },
        { label: "Date Range", value: rangeLabel },
      ],
      summary: report.metrics,
      headers: report.headers,
      rows: report.rows,
    });
  }

  function handleExportFromCenter(format) {
    const payload = buildReportExportPayload({
      templateId: genTemplateId,
      rangeKey: genRange,
      customFrom: genCustomFrom,
      customTo: genCustomTo,
      statusFilter: genStatusFilter,
      auditLogs,
    });
    onExportReport(format, { ...payload, category: selectedTemplate.category });
  }

  function handleGenerateClick() {
    onGenerateReport({
      template: selectedTemplate,
      rangeKey: genRange,
      customFrom: genCustomFrom,
      customTo: genCustomTo,
      statusFilter: genStatusFilter,
    });
    setHistoryPage(1);
  }

  return (
    <div className="space-y-7">
      {/* Global Period Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e6e6eb] bg-white px-4 py-3 shadow-[0_1px_2px_rgba(20,20,22,0.02)]">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5c5f66]">
            <Calendar className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Period:
          </span>
          <label htmlFor="reports-date-range" className="visually-hidden">
            Select reporting date range
          </label>
          <select
            id="reports-date-range"
            value={dateRange}
            onChange={(e) => {
              onDateRangeChange(e.target.value);
              setGenRange(e.target.value);
            }}
            className="rounded-lg border border-[#d0d5dd] bg-white px-3 py-1.5 text-xs font-medium text-[#141416]"
          >
            {DATE_RANGE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {dateRange === "custom" && (
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1.5 text-xs text-[#5c5f66]">
                <span>From</span>
                <input
                  type="date"
                  value={customFrom}
                  onChange={(e) => onCustomFromChange(e.target.value)}
                  className="rounded-lg border border-[#d0d5dd] bg-white px-2.5 py-1.5 text-xs text-[#141416]"
                />
              </label>
              <label className="flex items-center gap-1.5 text-xs text-[#5c5f66]">
                <span>To</span>
                <input
                  type="date"
                  value={customTo}
                  onChange={(e) => onCustomToChange(e.target.value)}
                  className="rounded-lg border border-[#d0d5dd] bg-white px-2.5 py-1.5 text-xs text-[#141416]"
                />
              </label>
            </div>
          )}

          {overview.liveDealCount !== null && (
            <span className="hidden rounded-full border border-[#bfdbfe] bg-[#eff6ff] px-2.5 py-0.5 text-[11px] font-medium text-[#1d4ed8] lg:inline-flex">
              Live DB: {overview.liveDealCount} deals · {overview.liveUserCount} users
            </span>
          )}
        </div>

        <a
          href="#report-export-center"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#d0d5dd] bg-[#f8f9fb] px-3 py-1.5 text-xs font-medium text-[#141416] transition hover:bg-[#eef0f3]"
        >
          <Download className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          Export Center
        </a>
      </div>

      {/* A. Overview Statistics (8 compact cards) */}
      <section aria-labelledby="reports-overview-heading" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="reports-overview-heading" className="text-sm font-semibold text-[#141416]">
            Overview Statistics
          </h2>
          <p className="text-[11px] text-[#757882]">
            Showing sample metrics for <strong className="font-medium text-[#344054]">{rangeLabel}</strong> vs. previous period
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <CompactStatCard
            label="Total Loans"
            value={overview.totalLoans}
            delta={overview.totalLoansDelta}
            context="Originated deals"
            icon={FileBarChart2}
          />
          <CompactStatCard
            label="Total Capital Funded"
            value={formatCompactCurrency(overview.totalCapitalFunded)}
            delta={overview.fundedDelta}
            context={rangeLabel}
            tone="blue"
            icon={Landmark}
          />
          <CompactStatCard
            label="Total Capital Repaid"
            value={formatCompactCurrency(overview.totalCapitalRepaid)}
            delta={overview.repaidDelta}
            context="Settled inflows"
            tone="green"
            icon={CheckCircle2}
          />
          <CompactStatCard
            label="Outstanding Capital"
            value={formatCompactCurrency(overview.outstandingCapital)}
            delta={overview.outstandingDelta}
            context="Active principal"
            icon={Scale}
          />
          <CompactStatCard
            label="Active Investors"
            value={overview.activeInvestors}
            delta={overview.investorsDelta}
            context="Holding positions"
            icon={Users}
          />
          <CompactStatCard
            label="Defaulted Loans"
            value={overview.defaultedLoans}
            delta={overview.defaultedDelta}
            deltaPositiveGood={false}
            context="In recovery queue"
            tone={overview.defaultedLoans > 0 ? "red" : "default"}
            icon={AlertTriangle}
          />
          <CompactStatCard
            label="Total Recovery Amount"
            value={formatCompactCurrency(overview.totalRecoveryAmount)}
            delta={overview.recoveryDelta}
            context="Collateral & settlements"
            tone="green"
            icon={Banknote}
          />
          <CompactStatCard
            label="Pending Repayments"
            value={formatCompactCurrency(overview.pendingRepayments)}
            delta={overview.pendingDelta}
            deltaPositiveGood={false}
            context="Scheduled & awaiting"
            tone="amber"
            icon={Clock}
          />
        </div>
      </section>

      {/* B. Financial Performance */}
      <section aria-labelledby="reports-financial-heading" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="reports-financial-heading" className="text-sm font-semibold text-[#141416]">
            Financial Performance
          </h2>
          <p className="text-[11px] text-[#757882]">
            Interactive charts update automatically when changing the period filter
          </p>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <CapitalDeploymentChart data={series} rangeLabel={rangeLabel} />
          <RepaymentTrendChart data={series} rangeLabel={rangeLabel} />
          <OutstandingVsRepaidChart
            outstanding={overview.outstandingCapital}
            repaid={overview.totalCapitalRepaid}
            recovered={overview.totalRecoveryAmount}
          />
          <PlatformRevenueChart data={series} rangeLabel={rangeLabel} />
        </div>
      </section>

      {/* C. Loan Performance Reports */}
      <section aria-labelledby="reports-loan-heading" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="reports-loan-heading" className="text-sm font-semibold text-[#141416]">
            Loan Performance Reports
          </h2>
          <p className="text-[11px] text-[#757882]">
            Six operational reporting views covering status, maturity, risk, and recovery
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {bundle.loanPerformanceReports.map((report) => (
            <article
              key={report.id}
              className="flex flex-col justify-between rounded-xl border border-[#e6e6eb] bg-white p-4 shadow-[0_1px_2px_rgba(20,20,22,0.02)]"
            >
              <div>
                <h3 className="text-sm font-semibold text-[#141416]">{report.name}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#5c5f66]">
                  {report.description}
                </p>

                <dl className="mt-3 grid grid-cols-2 gap-2 rounded-lg border border-[#eef0f3] bg-[#f8f9fb] p-2.5 text-[11px]">
                  {report.metrics.slice(0, 4).map((m) => (
                    <div key={m.label}>
                      <dt className="text-[#757882]">{m.label}</dt>
                      <dd className="font-semibold text-[#141416] tabular-nums">{m.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className="mt-4 flex items-center gap-2 border-t border-[#eef0f3] pt-3">
                <button
                  type="button"
                  onClick={() =>
                    onOpenReportDetail({
                      ...report,
                      title: report.name,
                      subtitle: report.description,
                      meta: [
                        { label: "Category", value: report.category },
                        { label: "Period", value: rangeLabel },
                      ],
                    })
                  }
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#141416] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#2a2a30]"
                >
                  <Eye className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  View Report
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickExportLoanReport(report, "CSV")}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#d0d5dd] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] transition hover:bg-[#f4f5f7]"
                >
                  <Download className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  Export
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* D. Investor Reports */}
      <section aria-labelledby="reports-investor-heading" className="space-y-3">
        <h2 id="reports-investor-heading" className="text-sm font-semibold text-[#141416]">
          Investor Reports
        </h2>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <CompactStatCard
            label="Total Registered"
            value={bundle.investorSummary.totalRegistered}
          />
          <CompactStatCard
            label="Active Investors"
            value={bundle.investorSummary.activeInvestors}
            tone="green"
          />
          <CompactStatCard
            label="Investment Volume"
            value={formatCompactCurrency(bundle.investorSummary.totalInvestmentVolume)}
            tone="blue"
          />
          <CompactStatCard
            label="Returns Distributed"
            value={formatCompactCurrency(bundle.investorSummary.totalReturnsDistributed)}
            tone="green"
          />
          <CompactStatCard
            label="Pending Distributions"
            value={formatCompactCurrency(bundle.investorSummary.pendingDistributions)}
            tone="amber"
          />
        </div>

        <div className="rounded-xl border border-[#e6e6eb] bg-white shadow-[0_1px_2px_rgba(20,20,22,0.02)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e6e6eb] px-4 py-3">
            <div>
              <h3 className="text-xs font-semibold text-[#141416]">
                Investor-wise Investment Summary
              </h3>
              <p className="text-[11px] text-[#757882]">
                Searchable allocation and return snapshot (sample data)
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <label htmlFor="reports-inv-search" className="visually-hidden">
                  Search investors
                </label>
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#757882]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <input
                  id="reports-inv-search"
                  type="search"
                  value={invSearch}
                  onChange={(e) => {
                    setInvSearch(e.target.value);
                    setInvPage(1);
                  }}
                  placeholder="Search ID or name..."
                  className="w-52 rounded-lg border border-[#d0d5dd] bg-[#f8f9fb] py-1.5 pl-8 pr-3 text-xs text-[#141416] placeholder:text-[#757882] focus:bg-white"
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  onExportReport("CSV", {
                    title: "Investor Summary Report",
                    category: "Investor Reports",
                    headers: ["Investor ID", "Investor Name", "Total Invested (USD)", "Number of Investments", "Total Returns (USD)", "Investment Status"],
                    rows: filteredInvestors.map((r) => [
                      r.id,
                      r.name,
                      r.totalInvested,
                      r.numInvestments,
                      r.totalReturns,
                      r.status,
                    ]),
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg border border-[#d0d5dd] bg-white px-2.5 py-1.5 text-xs font-medium text-[#344054] hover:bg-[#f4f5f7]"
              >
                <Download className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                CSV
              </button>
            </div>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-labelledby="reports-investor-table-caption"
            className="overflow-x-auto"
          >
            <table className="min-w-[700px] w-full border-collapse text-left text-xs">
              <caption id="reports-investor-table-caption" className="visually-hidden">
                Investor-wise investment summary report
              </caption>
              <thead className="border-b border-[#e6e6eb] bg-[#f8f9fb]">
                <tr>
                  <SortableHeader label="Investor ID" sortKey="id" activeSortKey={invSort.key} sortDir={invSort.dir} onSort={toggleInvSort} />
                  <SortableHeader label="Investor Name" sortKey="name" activeSortKey={invSort.key} sortDir={invSort.dir} onSort={toggleInvSort} />
                  <SortableHeader label="Total Invested" sortKey="totalInvested" activeSortKey={invSort.key} sortDir={invSort.dir} onSort={toggleInvSort} align="right" />
                  <SortableHeader label="Investments" sortKey="numInvestments" activeSortKey={invSort.key} sortDir={invSort.dir} onSort={toggleInvSort} align="right" />
                  <SortableHeader label="Total Returns" sortKey="totalReturns" activeSortKey={invSort.key} sortDir={invSort.dir} onSort={toggleInvSort} align="right" />
                  <th scope="col" className="px-3.5 py-2.5 font-medium text-[#5c5f66]">Investment Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef0f3]">
                {pagedInvestors.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-[#5c5f66]">
                      No investors match your search.
                    </td>
                  </tr>
                ) : (
                  pagedInvestors.map((inv) => (
                    <tr key={inv.id} className="hover:bg-[#faf9fd]">
                      <th scope="row" className="whitespace-nowrap px-3.5 py-2.5 font-mono font-medium text-[#141416]">
                        {inv.id}
                      </th>
                      <td className="whitespace-nowrap px-3.5 py-2.5 font-medium text-[#141416]">
                        {inv.name}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 text-right font-medium text-[#141416] tabular-nums">
                        {formatCurrency(inv.totalInvested)}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 text-right text-[#344054] tabular-nums">
                        {inv.numInvestments}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 text-right font-medium text-[#16794c] tabular-nums">
                        {formatCurrency(inv.totalReturns)}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5">
                        <StatusBadge status={inv.status} size="xs" />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <PaginationBar
            page={safeInvPage}
            pageSize={invPageSize}
            totalItems={filteredInvestors.length}
            onPageChange={setInvPage}
            onPageSizeChange={(size) => {
              setInvPageSize(size);
              setInvPage(1);
            }}
            pageSizes={[5, 10, 20]}
          />
        </div>
      </section>

      {/* E. Borrower Reports */}
      <section aria-labelledby="reports-borrower-heading" className="space-y-3">
        <h2 id="reports-borrower-heading" className="text-sm font-semibold text-[#141416]">
          Borrower Reports
        </h2>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <CompactStatCard label="Total Borrowers" value={bundle.borrowerSummary.totalBorrowers} />
          <CompactStatCard label="Approved" value={bundle.borrowerSummary.approvedBorrowers} tone="green" />
          <CompactStatCard label="Pending KYB" value={bundle.borrowerSummary.pendingVerification} tone="amber" />
          <CompactStatCard label="Loans Requested" value={bundle.borrowerSummary.totalLoansRequested} />
          <CompactStatCard label="Loans Approved" value={bundle.borrowerSummary.totalLoansApproved} tone="blue" />
          <CompactStatCard
            label="Obligations"
            value={formatCompactCurrency(bundle.borrowerSummary.outstandingObligations)}
          />
        </div>

        <div className="rounded-xl border border-[#e6e6eb] bg-white shadow-[0_1px_2px_rgba(20,20,22,0.02)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e6e6eb] px-4 py-3">
            <div>
              <h3 className="text-xs font-semibold text-[#141416]">
                Borrower Exposure &amp; Repayment Status
              </h3>
              <p className="text-[11px] text-[#757882]">
                Outstanding obligations and repayment standing by borrower entity
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <label htmlFor="reports-brw-search" className="visually-hidden">
                  Search borrowers
                </label>
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#757882]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <input
                  id="reports-brw-search"
                  type="search"
                  value={brwSearch}
                  onChange={(e) => {
                    setBrwSearch(e.target.value);
                    setBrwPage(1);
                  }}
                  placeholder="Search ID or borrower..."
                  className="w-52 rounded-lg border border-[#d0d5dd] bg-[#f8f9fb] py-1.5 pl-8 pr-3 text-xs text-[#141416] placeholder:text-[#757882] focus:bg-white"
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  onExportReport("CSV", {
                    title: "Borrower Activity Report",
                    category: "Borrower Reports",
                    headers: ["Borrower ID", "Borrower Name", "Total Loans", "Total Borrowed (USD)", "Outstanding Amount (USD)", "Repayment Status"],
                    rows: filteredBorrowers.map((r) => [
                      r.id,
                      r.name,
                      r.totalLoans,
                      r.totalBorrowed,
                      r.outstandingAmount,
                      r.status,
                    ]),
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg border border-[#d0d5dd] bg-white px-2.5 py-1.5 text-xs font-medium text-[#344054] hover:bg-[#f4f5f7]"
              >
                <Download className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                CSV
              </button>
            </div>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-labelledby="reports-borrower-table-caption"
            className="overflow-x-auto"
          >
            <table className="min-w-[700px] w-full border-collapse text-left text-xs">
              <caption id="reports-borrower-table-caption" className="visually-hidden">
                Borrower obligations and repayment status report
              </caption>
              <thead className="border-b border-[#e6e6eb] bg-[#f8f9fb]">
                <tr>
                  <SortableHeader label="Borrower ID" sortKey="id" activeSortKey={brwSort.key} sortDir={brwSort.dir} onSort={toggleBrwSort} />
                  <SortableHeader label="Borrower Name" sortKey="name" activeSortKey={brwSort.key} sortDir={brwSort.dir} onSort={toggleBrwSort} />
                  <SortableHeader label="Total Loans" sortKey="totalLoans" activeSortKey={brwSort.key} sortDir={brwSort.dir} onSort={toggleBrwSort} align="right" />
                  <SortableHeader label="Total Borrowed" sortKey="totalBorrowed" activeSortKey={brwSort.key} sortDir={brwSort.dir} onSort={toggleBrwSort} align="right" />
                  <SortableHeader label="Outstanding Amount" sortKey="outstandingAmount" activeSortKey={brwSort.key} sortDir={brwSort.dir} onSort={toggleBrwSort} align="right" />
                  <th scope="col" className="px-3.5 py-2.5 font-medium text-[#5c5f66]">Repayment Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef0f3]">
                {pagedBorrowers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-[#5c5f66]">
                      No borrowers match your search.
                    </td>
                  </tr>
                ) : (
                  pagedBorrowers.map((brw) => (
                    <tr key={brw.id} className="hover:bg-[#faf9fd]">
                      <th scope="row" className="whitespace-nowrap px-3.5 py-2.5 font-mono font-medium text-[#141416]">
                        {brw.id}
                      </th>
                      <td className="whitespace-nowrap px-3.5 py-2.5 font-medium text-[#141416]">
                        {brw.name}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 text-right text-[#344054] tabular-nums">
                        {brw.totalLoans}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 text-right font-medium text-[#141416] tabular-nums">
                        {formatCurrency(brw.totalBorrowed)}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 text-right font-medium text-[#141416] tabular-nums">
                        {formatCurrency(brw.outstandingAmount)}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5">
                        <StatusBadge status={brw.status} size="xs" />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <PaginationBar
            page={safeBrwPage}
            pageSize={brwPageSize}
            totalItems={filteredBorrowers.length}
            onPageChange={setBrwPage}
            onPageSizeChange={(size) => {
              setBrwPageSize(size);
              setBrwPage(1);
            }}
            pageSizes={[5, 10, 20]}
          />
        </div>
      </section>

      {/* F. Compliance Reports */}
      <section aria-labelledby="reports-compliance-heading" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="reports-compliance-heading" className="text-sm font-semibold text-[#141416]">
            Compliance Reports
          </h2>
          <p className="text-[11px] text-[#757882]">
            KYC/AML screening, accreditation checks, and suspicious activity monitoring
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {bundle.complianceItems.map((item) => (
            <article
              key={item.id}
              className="flex flex-col justify-between rounded-xl border border-[#e6e6eb] bg-white p-4 shadow-[0_1px_2px_rgba(20,20,22,0.02)]"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-xs font-semibold text-[#141416]">{item.title}</h3>
                  <StatusBadge status={item.status} size="xs" />
                </div>
                <p className="mt-2.5 text-xl font-semibold tracking-tight text-[#141416] tabular-nums">
                  {item.metric}
                </p>
                <p className="mt-0.5 text-[11px] text-[#5c5f66]">{item.subtext}</p>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-[#eef0f3] pt-2.5">
                <span className="inline-flex items-center gap-1 text-[11px] text-[#757882]">
                  <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  {item.rows.length} sample cases
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onOpenReportDetail({
                      title: item.title,
                      subtitle: item.description,
                      category: "Compliance Report",
                      badgeStatus: item.status,
                      meta: [
                        { label: "Metric", value: item.metric },
                        { label: "Period", value: rangeLabel },
                      ],
                      headers: item.headers,
                      rows: item.rows,
                    })
                  }
                  className="text-xs font-medium text-[#4b29d6] hover:underline"
                >
                  View Details
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 5. Report Generation & Export Center */}
      <section
        id="report-export-center"
        aria-labelledby="export-center-heading"
        className="space-y-4 rounded-2xl border border-[#e6e6eb] bg-white p-5 shadow-[0_2px_10px_rgba(20,20,22,0.03)]"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#e6e6eb] pb-4">
          <div>
            <h2 id="export-center-heading" className="text-base font-semibold text-[#141416]">
              Report Generation &amp; Export Center
            </h2>
            <p className="mt-0.5 text-xs text-[#5c5f66]">
              Configure predefined compliance &amp; financial templates. All generated exports are logged to the immutable audit trail.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e6e6eb] bg-[#f8f9fb] px-2.5 py-1 text-[11px] font-medium text-[#5c5f66]">
            <Activity className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
            Downloads tracked
          </span>
        </div>

        {/* Predefined Report Templates Quick Picker */}
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {bundle.templates.map((tpl) => {
            const active = tpl.id === genTemplateId;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => setGenTemplateId(tpl.id)}
                className={`rounded-xl border px-3 py-2.5 text-left transition ${
                  active
                    ? "border-[#141416] bg-[#faf9fd]"
                    : "border-[#e6e6eb] bg-white hover:border-[#c8cbd4]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-semibold text-[#141416]">
                    {tpl.name}
                  </span>
                  <span className="shrink-0 rounded bg-[#f4f5f7] px-1.5 py-0.5 font-mono text-[10px] text-[#5c5f66]">
                    {tpl.defaultFormat}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[#757882]">
                  {tpl.description}
                </p>
              </button>
            );
          })}
        </div>

        {/* Builder Controls */}
        <div className="grid gap-3 rounded-xl border border-[#e6e6eb] bg-[#f8f9fb] p-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block text-xs">
            <span className="font-medium text-[#344054]">Report Template</span>
            <select
              value={genTemplateId}
              onChange={(e) => setGenTemplateId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
            >
              {bundle.templates.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs">
            <span className="font-medium text-[#344054]">Date Range</span>
            <select
              value={genRange}
              onChange={(e) => setGenRange(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
            >
              {DATE_RANGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs">
            <span className="font-medium text-[#344054]">Status Filter</span>
            <select
              value={genStatusFilter}
              onChange={(e) => setGenStatusFilter(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
            >
              <option value="all">All records</option>
              <option value="active">Active</option>
              <option value="pending">Pending</option>
              <option value="defaulted">Defaulted</option>
              <option value="success">Success (Audit)</option>
              <option value="failed">Failed (Audit)</option>
            </select>
          </label>

          <div className="flex flex-col justify-end gap-1.5">
            <button
              type="button"
              onClick={handleGenerateClick}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#141416] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#2a2a30]"
            >
              <FileBarChart2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Generate Report
            </button>
          </div>

          {genRange === "custom" && (
            <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-4">
              <label className="flex items-center gap-1.5 text-xs text-[#5c5f66]">
                <span>From</span>
                <input
                  type="date"
                  value={genCustomFrom}
                  onChange={(e) => setGenCustomFrom(e.target.value)}
                  className="rounded-lg border border-[#d0d5dd] bg-white px-2.5 py-1.5 text-xs text-[#141416]"
                />
              </label>
              <label className="flex items-center gap-1.5 text-xs text-[#5c5f66]">
                <span>To</span>
                <input
                  type="date"
                  value={genCustomTo}
                  onChange={(e) => setGenCustomTo(e.target.value)}
                  className="rounded-lg border border-[#d0d5dd] bg-white px-2.5 py-1.5 text-xs text-[#141416]"
                />
              </label>
            </div>
          )}
        </div>

        {/* Action Export Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-[#5c5f66]">
            Selected: <strong className="text-[#141416]">{selectedTemplate.name}</strong> ·{" "}
            {getDateRangeLabel(genRange, genCustomFrom, genCustomTo)}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePreviewSelectedTemplate}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#d0d5dd] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] transition hover:bg-[#f4f5f7]"
            >
              <Eye className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Preview Report
            </button>
            <button
              type="button"
              onClick={() => handleExportFromCenter("PDF")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#d0d5dd] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] transition hover:bg-[#f4f5f7]"
            >
              <FileText className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Download PDF
            </button>
            <button
              type="button"
              onClick={() => handleExportFromCenter("CSV")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#d0d5dd] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] transition hover:bg-[#f4f5f7]"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => handleExportFromCenter("Excel")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#d0d5dd] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] transition hover:bg-[#f4f5f7]"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Export Excel
            </button>
          </div>
        </div>

        {/* Report Generation History Table */}
        <div className="overflow-hidden rounded-xl border border-[#e6e6eb]">
          <div className="border-b border-[#e6e6eb] bg-[#f8f9fb] px-4 py-2.5">
            <h3 className="text-xs font-semibold text-[#141416]">
              Report Generation History
            </h3>
          </div>
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="reports-history-table-caption"
            className="overflow-x-auto"
          >
            <table className="min-w-[720px] w-full border-collapse text-left text-xs">
              <caption id="reports-history-table-caption" className="visually-hidden">
                History of generated reports with download actions
              </caption>
              <thead className="border-b border-[#e6e6eb] bg-white text-[#5c5f66]">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium">Report Name</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Generated By</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Generated Date</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Format</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Status</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">Download</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef0f3]">
                {pagedHistory.map((item) => (
                  <tr key={item.id} className="hover:bg-[#faf9fd]">
                    <th scope="row" className="px-4 py-2.5 font-medium text-[#141416]">
                      <span>{item.name}</span>
                      <span className="block font-mono text-[10px] font-normal text-[#757882]">
                        {item.id} · {item.dateRangeLabel}
                      </span>
                    </th>
                    <td className="whitespace-nowrap px-4 py-2.5 text-[#344054]">
                      {item.generatedBy}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[11px] text-[#5c5f66] tabular-nums">
                      {formatTimestampDisplay(item.generatedDate)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <span className="inline-flex rounded-md border border-[#e6e6eb] bg-[#f8f9fb] px-2 py-0.5 font-mono text-[10px] font-medium text-[#344054]">
                        {item.format}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <StatusBadge status={item.status} size="xs" />
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => onDownloadHistoryReport(item)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#d0d5dd] bg-white px-2.5 py-1 text-xs font-medium text-[#141416] transition hover:bg-[#f4f5f7]"
                      >
                        <Download className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                        Download
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar
            page={safeHistoryPage}
            pageSize={historyPageSize}
            totalItems={reportHistory.length}
            onPageChange={setHistoryPage}
          />
        </div>
      </section>
    </div>
  );
}
