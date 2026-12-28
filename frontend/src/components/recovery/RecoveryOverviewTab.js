"use client";

import { useMemo } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CircleDollarSign,
  Clock,
  FileText,
  Scale,
  TrendingUp,
} from "lucide-react";
import { RecoveryBadge, RecoveryStatCard } from "./RecoveryPrimitives";
import { formatMoney, formatShortDate } from "./recoveryUtils";

const STATUS_BUCKETS = [
  { key: "defaulted", label: "Defaulted", bar: "bg-[#d92d20]" },
  { key: "notice_sent", label: "Notice Sent", bar: "bg-[#d97706]" },
  { key: "in_negotiation", label: "In Negotiation", bar: "bg-[#d97706]" },
  { key: "restructuring", label: "Restructuring", bar: "bg-[#475467]" },
  { key: "collateral_enforcement", label: "Collateral Enforcement", bar: "bg-[#b42318]" },
  { key: "legal_action", label: "Legal Action", bar: "bg-[#b42318]" },
  { key: "partial_recovery", label: "Partial Recovery", bar: "bg-[#16a34a]" },
];

export default function RecoveryOverviewTab({
  cases,
  transactions,
  auditLog,
  onNavigateTab,
  onViewCase,
}) {
  const summary = useMemo(() => {
    const activeCases = cases.filter(
      (c) => c.recoveryStatus !== "recovered" && c.recoveryStatus !== "written_off"
    );
    const totalOutstanding = activeCases.reduce(
      (sum, c) => sum + Number(c.outstandingPrincipal || 0),
      0
    );
    const amountUnderRecovery = activeCases.reduce(
      (sum, c) => sum + Number(c.amountUnderRecovery || 0),
      0
    );
    const amountRecovered = transactions.reduce(
      (sum, t) => sum + Number(t.grossAmount || 0),
      0
    );
    const verifiedRecovered = transactions
      .filter((t) => t.verificationStatus === "verified")
      .reduce((sum, t) => sum + Number(t.grossAmount || 0), 0);
    const totalDistributed = transactions.reduce(
      (sum, t) => sum + Number(t.distributedAmount || 0),
      0
    );
    const recoveryRatio =
      totalOutstanding + amountRecovered > 0
        ? (amountRecovered / (totalOutstanding + amountRecovered)) * 100
        : 0;

    return {
      activeCount: activeCases.length,
      criticalCount: activeCases.filter((c) => c.priority === "critical").length,
      totalOutstanding,
      amountUnderRecovery,
      amountRecovered,
      verifiedRecovered,
      totalDistributed,
      recoveryRatio,
    };
  }, [cases, transactions]);

  const statusCounts = useMemo(() => {
    const total = Math.max(1, cases.length);
    return STATUS_BUCKETS.map((bucket) => {
      const count = cases.filter((c) => c.recoveryStatus === bucket.key).length;
      return { ...bucket, count, pct: (count / total) * 100 };
    }).filter((b) => b.count > 0);
  }, [cases]);

  const immediateAttention = useMemo(() => {
    return [...cases]
      .filter((c) => c.recoveryStatus !== "recovered" && c.recoveryStatus !== "written_off")
      .filter(
        (c) =>
          c.priority === "critical" ||
          c.communicationStatus === "overdue_update" ||
          c.collateral.securityStatus === "deficiency_flagged" ||
          c.daysOverdue >= 90
      )
      .sort((a, b) => b.daysOverdue - a.daysOverdue)
      .slice(0, 4);
  }, [cases]);

  const recentActivities = useMemo(() => auditLog.slice(0, 5), [auditLog]);

  const totalExposureBase = Math.max(
    1,
    summary.totalOutstanding + summary.amountRecovered
  );
  const recoveredPct = Math.min(100, (summary.amountRecovered / totalExposureBase) * 100);
  const pendingPct = Math.max(0, 100 - recoveredPct);

  return (
    <div className="space-y-6">
      {/* 4 Compact Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <RecoveryStatCard
          label="Active Defaults"
          value={summary.activeCount}
          sublabel={`${summary.criticalCount} critical priority`}
          icon={AlertTriangle}
          tone="red"
          onClick={() => onNavigateTab("defaulted")}
        />
        <RecoveryStatCard
          label="Total Outstanding"
          value={formatMoney(summary.totalOutstanding)}
          sublabel="Unpaid principal across active cases"
          icon={CircleDollarSign}
          tone="neutral"
          onClick={() => onNavigateTab("defaulted")}
        />
        <RecoveryStatCard
          label="Amount Under Recovery"
          value={formatMoney(summary.amountUnderRecovery)}
          sublabel="Principal + accrued default interest"
          icon={Scale}
          tone="amber"
          onClick={() => onNavigateTab("cases")}
        />
        <RecoveryStatCard
          label="Amount Recovered"
          value={formatMoney(summary.amountRecovered)}
          sublabel={`${formatMoney(summary.totalDistributed)} distributed (simulated)`}
          icon={CheckCircle2}
          tone="green"
          onClick={() => onNavigateTab("funds")}
        />
      </div>

      {/* Middle Row: Status Breakdown & Recovery Progress */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Default Cases by Status */}
        <section className="rounded-xl border border-[#e6e6eb] bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#141416]">
                Default Cases by Status
              </h2>
              <p className="mt-0.5 text-xs text-[#757882]">
                Distribution across {cases.length} tracked default cases
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab("cases")}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#344054] hover:text-[#141416]"
            >
              View cases
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>

          <ul className="mt-5 space-y-3">
            {statusCounts.map((item) => (
              <li key={item.key} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#344054]">{item.label}</span>
                  <span className="tabular-nums text-[#5c5f66]">
                    <strong className="font-semibold text-[#141416]">{item.count}</strong>{" "}
                    ({Math.round(item.pct)}%)
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#eef0f3]">
                  <div
                    className={`h-full rounded-full ${item.bar}`}
                    style={{ width: `${Math.max(4, item.pct)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Recovery Progress Overview */}
        <section className="flex flex-col justify-between rounded-xl border border-[#e6e6eb] bg-white p-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-[#141416]">
                  Recovery Progress Overview
                </h2>
                <p className="mt-0.5 text-xs text-[#757882]">
                  Gross recoveries vs. remaining outstanding principal
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#ccebd8] bg-[#e8f6ee] px-2.5 py-0.5 text-xs font-medium tabular-nums text-[#16794c]">
                <TrendingUp className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                {summary.recoveryRatio.toFixed(1)}%
              </span>
            </div>

            {/* Minimal stacked progress bar */}
            <div className="mt-6">
              <div
                role="img"
                aria-label={`${summary.recoveryRatio.toFixed(1)}% recovered of total default exposure`}
                className="flex h-3 w-full overflow-hidden rounded-full bg-[#eef0f3]"
              >
                <div
                  className="h-full bg-[#16a34a]"
                  style={{ width: `${Math.max(2, recoveredPct)}%` }}
                />
                <div
                  className="h-full bg-[#d0d5dd]"
                  style={{ width: `${pendingPct}%` }}
                />
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5c5f66]">
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#16a34a]" />
                  Gross Recovered: {formatMoney(summary.amountRecovered)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#d0d5dd]" />
                  Remaining Principal: {formatMoney(summary.totalOutstanding)}
                </span>
              </div>
            </div>
          </div>

          <dl className="mt-6 grid grid-cols-3 gap-3 border-t border-[#e6e6eb] pt-4 text-xs">
            <div>
              <dt className="text-[#757882]">Verified Funds</dt>
              <dd className="mt-1 text-sm font-semibold tabular-nums text-[#16794c]">
                {formatMoney(summary.verifiedRecovered)}
              </dd>
            </div>
            <div>
              <dt className="text-[#757882]">Pending Verify</dt>
              <dd className="mt-1 text-sm font-semibold tabular-nums text-[#9a5b00]">
                {formatMoney(summary.amountRecovered - summary.verifiedRecovered)}
              </dd>
            </div>
            <div>
              <dt className="text-[#757882]">Distributed</dt>
              <dd className="mt-1 text-sm font-semibold tabular-nums text-[#141416]">
                {formatMoney(summary.totalDistributed)}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      {/* Bottom Row: Attention Needed & Recent Recovery Activities */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Cases Requiring Immediate Attention */}
        <section className="rounded-xl border border-[#e6e6eb] bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#141416]">
                Cases Requiring Immediate Attention
              </h2>
              <p className="mt-0.5 text-xs text-[#757882]">
                Escalated overdue loans, lien flags, or overdue investor updates
              </p>
            </div>
            <span className="rounded-full border border-[#f6c9c5] bg-[#fce8e6] px-2 py-0.5 text-[11px] font-medium tabular-nums text-[#b42318]">
              {immediateAttention.length} urgent
            </span>
          </div>

          <ul className="mt-4 divide-y divide-[#eef0f3]">
            {immediateAttention.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-0"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-medium text-[#141416]">
                      {item.dealId}
                    </span>
                    <RecoveryBadge status={item.recoveryStatus} size="xs" />
                  </div>
                  <p className="mt-1 truncate text-xs font-medium text-[#141416]">
                    {item.dealName}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#5c5f66]">
                    <span className="font-medium text-[#b42318]">
                      {item.daysOverdue}d overdue
                    </span>{" "}
                    · {formatMoney(item.outstandingPrincipal)} outstanding ·{" "}
                    {item.communicationStatus === "overdue_update"
                      ? "Investor update overdue"
                      : item.collateral.securityStatus === "deficiency_flagged"
                        ? "Security deficiency flagged"
                        : `Target: ${formatShortDate(item.targetActionDate)}`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onViewCase(item)}
                  className="shrink-0 rounded-lg border border-[#d0d5dd] bg-white px-3 py-1.5 text-xs font-medium text-[#141416] transition hover:bg-[#f4f5f7]"
                >
                  View Case
                </button>
              </li>
            ))}
          </ul>
        </section>

        {/* Recent Recovery Activities */}
        <section className="rounded-xl border border-[#e6e6eb] bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#141416]">
                Recent Recovery Activities
              </h2>
              <p className="mt-0.5 text-xs text-[#757882]">
                Latest officer actions, approvals, and communications
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab("history")}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#344054] hover:text-[#141416]"
            >
              Audit log
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>

          <ul className="mt-4 divide-y divide-[#eef0f3]">
            {recentActivities.map((entry) => (
              <li key={entry.id} className="flex items-start gap-3 py-3 first:pt-1 last:pb-0">
                <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#e6e6eb] bg-[#f8f9fb] text-[#5c5f66]">
                  <FileText className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-medium text-[#141416]">
                      {entry.action}{" "}
                      <span className="font-mono text-[11px] font-normal text-[#5c5f66]">
                        · {entry.dealId}
                      </span>
                    </p>
                    <span className="inline-flex items-center gap-1 text-[11px] tabular-nums text-[#757882]">
                      <Clock className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                      {entry.timestamp}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#5c5f66]">{entry.changes}</p>
                  <p className="mt-0.5 text-[11px] text-[#757882]">By {entry.actor}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
