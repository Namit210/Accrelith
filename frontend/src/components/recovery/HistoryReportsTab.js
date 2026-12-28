"use client";

import { useMemo, useState } from "react";
import { Download, History } from "lucide-react";
import { RecoveryBadge, RecoveryStatCard } from "./RecoveryPrimitives";
import {
  STRATEGY_PERFORMANCE_DATA,
  HISTORICAL_DEFAULTS,
} from "./recoveryMockData";
import {
  downloadCsvFile,
  formatMoney,
  formatShortDate,
} from "./recoveryUtils";

export default function HistoryReportsTab({
  cases,
  transactions,
  auditLog,
  onExportNotice,
}) {
  const [dealFilter, setDealFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const metrics = useMemo(() => {
    const totalHistoricalOutstanding = HISTORICAL_DEFAULTS.reduce(
      (s, h) => s + h.outstandingAtDefault,
      0
    );
    const totalHistoricalRecovered = HISTORICAL_DEFAULTS.reduce(
      (s, h) => s + h.recoveredAmount,
      0
    );
    const activeRecovered = transactions.reduce((s, t) => s + Number(t.grossAmount || 0), 0);
    const activeOutstanding = cases.reduce((s, c) => s + Number(c.outstandingPrincipal || 0), 0);

    const totalDefaults = HISTORICAL_DEFAULTS.length + cases.length;
    const totalRecovered = totalHistoricalRecovered + activeRecovered;
    const totalExposure = totalHistoricalOutstanding + activeOutstanding;
    const recoveryPct = totalExposure > 0 ? (totalRecovered / totalExposure) * 100 : 0;
    const totalUnrecovered = Math.max(0, totalExposure - totalRecovered);
    const avgDuration = Math.round(
      HISTORICAL_DEFAULTS.reduce((s, h) => s + h.durationDays, 0) /
        Math.max(1, HISTORICAL_DEFAULTS.length)
    );

    return {
      totalDefaults,
      recoveryPct,
      avgDuration,
      totalRecovered,
      totalUnrecovered,
    };
  }, [cases, transactions]);

  const allDealIds = useMemo(() => {
    const set = new Set([
      ...cases.map((c) => c.dealId),
      ...HISTORICAL_DEFAULTS.map((h) => h.dealId),
    ]);
    return Array.from(set).sort();
  }, [cases]);

  const filteredHistory = useMemo(() => {
    return HISTORICAL_DEFAULTS.filter((row) => {
      if (dealFilter !== "all" && row.dealId !== dealFilter) return false;
      if (statusFilter !== "all" && row.recoveryStatus !== statusFilter) return false;
      if (dateFrom && row.defaultDate < dateFrom) return false;
      if (dateTo && row.defaultDate > dateTo) return false;
      return true;
    });
  }, [dealFilter, statusFilter, dateFrom, dateTo]);

  const filteredAudit = useMemo(() => {
    return auditLog.filter((entry) => {
      if (dealFilter !== "all" && entry.dealId !== dealFilter) return false;
      const entryDate = entry.timestamp.slice(0, 10);
      if (dateFrom && entryDate < dateFrom) return false;
      if (dateTo && entryDate > dateTo) return false;
      return true;
    });
  }, [auditLog, dealFilter, dateFrom, dateTo]);

  function handleExportCsv() {
    downloadCsvFile(
      "accrelith_recovery_history_prototype.csv",
      [
        "Record ID",
        "Deal ID",
        "Deal Name",
        "Borrower / SPV",
        "Default Date",
        "Resolved Date",
        "Duration (Days)",
        "Strategy",
        "Outstanding at Default",
        "Recovered Amount",
        "Status",
      ],
      filteredHistory.map((h) => [
        h.id,
        h.dealId,
        h.dealName,
        h.borrowerSpv,
        h.defaultDate,
        h.resolvedDate,
        h.durationDays,
        h.strategy,
        h.outstandingAtDefault,
        h.recoveredAmount,
        h.recoveryStatus,
      ])
    );
    onExportNotice?.(
      "Report exported (CSV)",
      `Saved ${filteredHistory.length} historical recovery records.`
    );
  }

  return (
    <div className="space-y-6">
      {/* 5 Historical Summary Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <RecoveryStatCard
          label="Total Defaults"
          value={metrics.totalDefaults}
          sublabel={`${cases.length} active · ${HISTORICAL_DEFAULTS.length} historical`}
        />
        <RecoveryStatCard
          label="Recovery Percentage"
          value={`${metrics.recoveryPct.toFixed(1)}%`}
          sublabel="Recovered vs total defaulted exposure"
          tone="green"
        />
        <RecoveryStatCard
          label="Avg Recovery Duration"
          value={`${metrics.avgDuration} days`}
          sublabel="Resolved cases mean time"
        />
        <RecoveryStatCard
          label="Total Recovered Funds"
          value={formatMoney(metrics.totalRecovered)}
          sublabel="Historical + active receipts"
          tone="green"
        />
        <RecoveryStatCard
          label="Total Unrecovered"
          value={formatMoney(metrics.totalUnrecovered)}
          sublabel="Open principal & shortfall"
          tone="red"
        />
      </div>

      {/* Filters Bar */}
      <search className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e6e6eb] bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter reports by deal"
            value={dealFilter}
            onChange={(e) => setDealFilter(e.target.value)}
            className="rounded-lg border border-[#d0d5dd] bg-white px-3 py-1.5 text-xs text-[#344054]"
          >
            <option value="all">All deals</option>
            {allDealIds.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter reports by recovery status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-[#d0d5dd] bg-white px-3 py-1.5 text-xs text-[#344054]"
          >
            <option value="all">All statuses</option>
            <option value="recovered">Recovered</option>
            <option value="partial_recovery">Partial Recovery</option>
          </select>

          <label className="flex items-center gap-1.5 text-xs text-[#5c5f66]">
            <span>From</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="rounded-lg border border-[#d0d5dd] bg-white px-2.5 py-1.5 text-xs text-[#141416]"
            />
          </label>
          <label className="flex items-center gap-1.5 text-xs text-[#5c5f66]">
            <span>To</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="rounded-lg border border-[#d0d5dd] bg-white px-2.5 py-1.5 text-xs text-[#141416]"
            />
          </label>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#d0d5dd] bg-white px-3 py-1.5 text-xs font-medium text-[#141416] hover:bg-[#f4f5f7]"
        >
          <Download className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          Export CSV
        </button>
      </search>

      {/* Recovery Strategy Performance */}
      <section className="rounded-xl border border-[#e6e6eb] bg-white p-5">
        <h2 className="text-sm font-semibold text-[#141416]">
          Recovery Strategy Performance
        </h2>
        <p className="mt-0.5 text-xs text-[#757882]">
          Illustrative historical benchmark of recovery rate and resolution duration by approach
        </p>

        <ul className="mt-4 space-y-3.5">
          {STRATEGY_PERFORMANCE_DATA.map((item) => (
            <li key={item.strategy} className="grid items-center gap-3 sm:grid-cols-12">
              <div className="sm:col-span-4">
                <p className="text-xs font-medium text-[#141416]">{item.strategy}</p>
                <p className="text-[11px] text-[#757882]">
                  {item.cases} cases · Avg {item.avgDurationDays} days
                </p>
              </div>
              <div className="sm:col-span-6">
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#eef0f3]">
                  <div
                    className={`h-full rounded-full ${
                      item.avgRecoveryPct >= 85 ? "bg-[#16a34a]" : "bg-[#475467]"
                    }`}
                    style={{ width: `${item.avgRecoveryPct}%` }}
                  />
                </div>
              </div>
              <div className="text-right text-xs font-semibold tabular-nums text-[#141416] sm:col-span-2">
                {item.avgRecoveryPct}% recovered
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Historical Defaults Table */}
      <section className="rounded-xl border border-[#e6e6eb] bg-white">
        <div className="border-b border-[#e6e6eb] px-5 py-4">
          <h2 className="text-sm font-semibold text-[#141416]">
            Resolved & Historical Defaults
          </h2>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="historical-defaults-caption"
          className="overflow-x-auto"
        >
          <table className="min-w-[820px] w-full border-collapse text-left text-xs">
            <caption id="historical-defaults-caption" className="visually-hidden">
              Historical resolved defaults and recovery outcomes
            </caption>
            <thead className="border-b border-[#e6e6eb] bg-[#f8f9fb] text-[#5c5f66]">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">Deal ID</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Deal Name</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Strategy</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Resolved Date</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Duration</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Outstanding</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Recovered</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef0f3]">
              {filteredHistory.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-[#5c5f66]">
                    No historical defaults match the current filters.
                  </td>
                </tr>
              ) : (
                filteredHistory.map((row) => (
                  <tr key={row.id} className="hover:bg-[#f8f9fb]">
                    <th scope="row" className="whitespace-nowrap px-4 py-3 font-mono font-medium text-[#141416]">
                      {row.dealId}
                    </th>
                    <td className="px-4 py-3 font-medium text-[#141416]">{row.dealName}</td>
                    <td className="px-4 py-3 text-[#5c5f66]">{row.strategy}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-[#5c5f66]">
                      {formatShortDate(row.resolvedDate)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-[#5c5f66]">
                      {row.durationDays}d
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-[#141416]">
                      {formatMoney(row.outstandingAtDefault)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums text-[#16794c]">
                      {formatMoney(row.recoveredAmount)}
                    </td>
                    <td className="px-4 py-3">
                      <RecoveryBadge status={row.recoveryStatus} size="xs" />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Chronological Audit Log */}
      <section className="rounded-xl border border-[#e6e6eb] bg-white">
        <div className="flex items-center gap-2 border-b border-[#e6e6eb] px-5 py-4">
          <History className="h-4 w-4 text-[#5c5f66]" strokeWidth={1.75} aria-hidden="true" />
          <div>
            <h2 className="text-sm font-semibold text-[#141416]">
              Chronological Audit Log
            </h2>
            <p className="text-xs text-[#757882]">
              Admin actions, timestamps, and recorded state changes
            </p>
          </div>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="audit-log-caption"
          className="overflow-x-auto"
        >
          <table className="min-w-[700px] w-full border-collapse text-left text-xs">
            <caption id="audit-log-caption" className="visually-hidden">
              Recovery administration audit log
            </caption>
            <thead className="border-b border-[#e6e6eb] bg-[#f8f9fb] text-[#5c5f66]">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">Timestamp</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Actor</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Deal ID</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Action</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Recorded Change</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef0f3]">
              {filteredAudit.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-[#5c5f66]">
                    No audit entries match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredAudit.map((entry) => (
                  <tr key={entry.id} className="hover:bg-[#f8f9fb]">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] tabular-nums text-[#5c5f66]">
                      {entry.timestamp}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-[#141416]">
                      {entry.actor}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[#5c5f66]">
                      {entry.dealId}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-[#344054]">
                      {entry.action}
                    </td>
                    <td className="px-4 py-3 text-[#5c5f66]">{entry.changes}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
