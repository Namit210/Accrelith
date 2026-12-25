"use client";

import { useMemo } from "react";
import { CollectionTrendChart, StatusDistributionChart } from "./RepaymentCharts";
import { StatusBadge, SummaryCard } from "./RepaymentPrimitives";
import { formatMoney, getOutstandingAmount } from "./repaymentUtils";

const LIFECYCLE_STEPS = [
  { step: 1, title: "Due", desc: "Per loan agreement" },
  { step: 2, title: "Initiated", desc: "Borrower sends funds" },
  { step: 3, title: "Received", desc: "Escrow / payment rail" },
  { step: 4, title: "Verified", desc: "Bank feed reconciled" },
  { step: 5, title: "Allocated", desc: "Contractual waterfall" },
  { step: 6, title: "Approved", desc: "Payout queued" },
  { step: 7, title: "Paid Out", desc: "Investor confirmed" },
  { step: 8, title: "Updated", desc: "Ledger & portfolio" },
];

export default function RepaymentOverviewTab({
  schedule,
  verifications,
  payouts,
  partials,
  trendData,
  activities,
  onNavigateTab,
  onOpenRecovery,
}) {
  const metrics = useMemo(() => {
    const totalExpected = schedule.reduce((sum, r) => sum + r.expectedAmount, 0);
    const totalReceived = schedule.reduce((sum, r) => sum + r.receivedAmount, 0);

    const upcomingRows = schedule.filter(
      (r) => r.paymentStatus === "upcoming" || r.paymentStatus === "due_today"
    );
    const upcomingAmount = upcomingRows.reduce((sum, r) => sum + r.expectedAmount, 0);

    const overdueRows = schedule.filter((r) => r.paymentStatus === "overdue");
    const overdueAmount = overdueRows.reduce((sum, r) => sum + getOutstandingAmount(r), 0);

    const pendingPayoutRows = payouts.filter((p) =>
      ["pending", "approved", "processing"].includes(p.payoutStatus)
    );
    const pendingPayoutAmount = pendingPayoutRows.reduce((sum, p) => sum + p.totalPayout, 0);

    const completedPayoutRows = payouts.filter((p) => p.payoutStatus === "completed");
    const completedPayoutAmount = completedPayoutRows.reduce((sum, p) => sum + p.totalPayout, 0);

    return {
      totalExpected,
      expectedCount: schedule.length,
      totalReceived,
      receivedCount: schedule.filter((r) => r.receivedAmount > 0).length,
      upcomingAmount,
      upcomingCount: upcomingRows.length,
      overdueAmount,
      overdueCount: overdueRows.length,
      pendingPayoutAmount,
      pendingPayoutCount: pendingPayoutRows.length,
      completedPayoutAmount,
      completedPayoutCount: completedPayoutRows.length,
    };
  }, [schedule, payouts]);

  const upcomingAlerts = useMemo(
    () =>
      schedule
        .filter((r) => r.paymentStatus === "due_today" || r.paymentStatus === "upcoming")
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
        .slice(0, 4),
    [schedule]
  );

  const attentionItems = useMemo(() => {
    const items = [];
    verifications
      .filter((v) => v.verificationStatus === "pending")
      .forEach((v) => {
        items.push({
          id: `att-ver-${v.id}`,
          severity: v.providerFeedStatus === "amount_mismatch" ? "red" : "orange",
          title: `Verify ${v.dealId} payment (${formatMoney(v.actualAmountReceived)})`,
          detail: `${v.borrowerName} • ${
            v.providerFeedStatus === "amount_mismatch"
              ? "Amount mismatch vs expected"
              : v.providerFeedStatus === "awaiting_feed"
                ? "Awaiting bank feed settlement"
                : "Provisional feed match"
          }`,
          actionLabel: "Verify",
          onAction: () => onNavigateTab("verification"),
        });
      });

    schedule
      .filter((r) => r.paymentStatus === "overdue")
      .forEach((r) => {
        items.push({
          id: `att-ovd-${r.id}`,
          severity: "red",
          title: `Overdue ${r.dealId} (${formatMoney(getOutstandingAmount(r))})`,
          detail: `${r.borrowerName} • ${r.daysPastDue} days past due — hand off to Default Management`,
          actionLabel: "Recovery Module",
          onAction: () => onOpenRecovery(r.dealId),
        });
      });

    payouts
      .filter((p) => p.payoutStatus === "failed")
      .forEach((p) => {
        items.push({
          id: `att-pay-${p.id}`,
          severity: "red",
          title: `Failed payout ${p.dealId} (${formatMoney(p.totalPayout)})`,
          detail: `${p.investorName} • ${p.failureReason || "Bank return requires retry"}`,
          actionLabel: "Retry Payout",
          onAction: () => onNavigateTab("payouts"),
        });
      });

    partials
      .filter((pt) => pt.outstandingAmount > 0 && pt.gracePeriodStatus !== "active")
      .forEach((pt) => {
        items.push({
          id: `att-prt-${pt.id}`,
          severity: pt.gracePeriodStatus === "expired" ? "red" : "orange",
          title: `Partial balance ${pt.dealId} (${formatMoney(pt.outstandingAmount)})`,
          detail: `${pt.borrowerName} • Grace period ${
            pt.gracePeriodStatus === "expired" ? "expired" : "expires today"
          }`,
          actionLabel: "Review",
          onAction: () => onNavigateTab("partials"),
        });
      });

    return items.slice(0, 6);
  }, [verifications, schedule, payouts, partials, onNavigateTab, onOpenRecovery]);

  return (
    <div className="space-y-6">
      {/* 6 Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <SummaryCard
          label="Total Expected Repayments"
          value={formatMoney(metrics.totalExpected)}
          countText={`${metrics.expectedCount} installments`}
          sublabel="Scheduled borrower obligations in current cycle"
          onClick={() => onNavigateTab("schedule")}
        />
        <SummaryCard
          label="Total Amount Received"
          value={formatMoney(metrics.totalReceived)}
          countText={`${metrics.receivedCount} payments`}
          sublabel={`${Math.round(
            (metrics.totalReceived / Math.max(1, metrics.totalExpected)) * 100
          )}% collected against expected total`}
          tone="green"
          onClick={() => onNavigateTab("history")}
        />
        <SummaryCard
          label="Upcoming Repayments"
          value={formatMoney(metrics.upcomingAmount)}
          countText={`${metrics.upcomingCount} due`}
          sublabel="Includes installments due today and scheduled ahead"
          tone="orange"
          onClick={() => onNavigateTab("schedule")}
        />
        <SummaryCard
          label="Overdue Repayments"
          value={formatMoney(metrics.overdueAmount)}
          countText={`${metrics.overdueCount} overdue`}
          sublabel="Escalated outside Repayment Mgmt for recovery"
          tone={metrics.overdueCount > 0 ? "red" : "green"}
          onClick={() => onNavigateTab("schedule")}
        />
        <SummaryCard
          label="Pending Investor Payouts"
          value={formatMoney(metrics.pendingPayoutAmount)}
          countText={`${metrics.pendingPayoutCount} payouts`}
          sublabel="Pending approval, approved, or processing"
          tone="violet"
          onClick={() => onNavigateTab("payouts")}
        />
        <SummaryCard
          label="Completed Investor Payouts"
          value={formatMoney(metrics.completedPayoutAmount)}
          countText={`${metrics.completedPayoutCount} settled`}
          sublabel="Confirmed investor disbursements"
          tone="green"
          onClick={() => onNavigateTab("payouts")}
        />
      </div>

      {/* Overdue Recovery Handoff Alert */}
      {metrics.overdueCount > 0 && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#f8ccc8] bg-[#fef4f3] px-5 py-4"
        >
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#b31b18]">
              {metrics.overdueCount} overdue repayment
              {metrics.overdueCount === 1 ? "" : "s"} totaling{" "}
              <span className="tabular-nums">{formatMoney(metrics.overdueAmount)}</span>
            </p>
            <p className="mt-0.5 text-xs text-[#7f1d1d]">
              Recovery actions, default notices, and workouts are handled outside this module in
              Default Management &amp; Recovery.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onOpenRecovery(schedule.find((r) => r.paymentStatus === "overdue")?.dealId)
            }
            className="shrink-0 rounded-full border border-[#f0a8a2] bg-white px-4 py-2 text-xs font-medium text-[#b31b18] hover:bg-[#fce8e6]"
          >
            Open Default Management &amp; Recovery →
          </button>
        </div>
      )}

      {/* Charts */}
      <div className="grid gap-5 lg:grid-cols-2">
        <CollectionTrendChart data={trendData} />
        <StatusDistributionChart schedule={schedule} />
      </div>

      {/* Financial Transaction Lifecycle Strip */}
      <div className="rounded-3xl border border-[#ececf1] bg-white p-5 shadow-[0_6px_20px_rgba(20,20,22,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#141416]">
              Financial Transaction Lifecycle
            </h2>
            <p className="mt-0.5 text-xs text-[#5c5f66]">
              Borrower Payment, Repayment Allocation, and Investor Payout are tracked as three
              independent statuses.
            </p>
          </div>
          <span className="rounded-full border border-[#dfd3ff] bg-[#f2ecff] px-3 py-1 text-[11px] font-medium text-[#4b29d6]">
            3 Independent Status Tracks
          </span>
        </div>

        <ol className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
          {LIFECYCLE_STEPS.map((s) => (
            <li
              key={s.step}
              className="rounded-xl border border-[#ececf1] bg-[#faf9fd] px-3 py-2.5"
            >
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-white text-[10px] font-semibold text-[#4b29d6] ring-1 ring-[#e2dcf8]">
                {s.step}
              </span>
              <p className="mt-1.5 text-xs font-semibold text-[#141416]">{s.title}</p>
              <p className="text-[11px] text-[#757882]">{s.desc}</p>
            </li>
          ))}
        </ol>
      </div>

      {/* Operational Panels */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Payments Requiring Admin Attention */}
        <div className="rounded-3xl border border-[#ececf1] bg-white p-5 shadow-[0_6px_20px_rgba(20,20,22,0.03)] lg:col-span-2">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#141416]">
                Payments Requiring Admin Attention
              </h2>
              <p className="mt-0.5 text-xs text-[#5c5f66]">
                Exceptions, pending verifications, failed payouts, and partial shortfalls
              </p>
            </div>
            <span className="rounded-full border border-[#fde2b8] bg-[#fff4e5] px-2.5 py-0.5 text-xs font-medium text-[#b45309] tabular-nums">
              {attentionItems.length} open
            </span>
          </div>

          {attentionItems.length === 0 ? (
            <p className="mt-4 rounded-2xl bg-[#e8f6ee] p-4 text-xs font-medium text-[#16794c]">
              All queues are clear. No payments currently require admin intervention.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-[#ececf1]">
              {attentionItems.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      aria-hidden="true"
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                        item.severity === "red" ? "bg-[#dc2626]" : "bg-[#d97706]"
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#141416]">
                        {item.title}
                      </p>
                      <p className="text-xs text-[#5c5f66]">{item.detail}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={item.onAction}
                    className="shrink-0 rounded-full border border-[#e2e2ea] bg-white px-3.5 py-1.5 text-xs font-medium text-[#444746] hover:border-[#cfc6f7] hover:bg-[#f2ecff] hover:text-[#4b29d6]"
                  >
                    {item.actionLabel}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Upcoming Alerts */}
        <div className="rounded-3xl border border-[#ececf1] bg-white p-5 shadow-[0_6px_20px_rgba(20,20,22,0.03)]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[#141416]">
              Upcoming Alerts
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab("schedule")}
              className="text-xs font-medium text-[#4b29d6] hover:underline"
            >
              View schedule
            </button>
          </div>
          <p className="mt-0.5 text-xs text-[#5c5f66]">
            Next scheduled borrower due dates
          </p>

          <ul className="mt-4 space-y-3">
            {upcomingAlerts.map((item) => (
              <li
                key={item.id}
                className="rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-medium text-[#4b29d6]">
                    {item.dealId}
                  </span>
                  <StatusBadge status={item.paymentStatus} size="xs" />
                </div>
                <p className="mt-1 truncate text-xs font-medium text-[#141416]">
                  {item.borrowerName}
                </p>
                <div className="mt-2 flex items-center justify-between text-xs text-[#5c5f66] tabular-nums">
                  <span>Due {item.dueDate}</span>
                  <strong className="font-semibold text-[#141416]">
                    {formatMoney(item.expectedAmount)}
                  </strong>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Recent Repayment Activities */}
      <div className="rounded-3xl border border-[#ececf1] bg-white p-5 shadow-[0_6px_20px_rgba(20,20,22,0.03)]">
        <h2 className="text-base font-semibold text-[#141416]">
          Recent Repayment Activities
        </h2>
        <p className="mt-0.5 text-xs text-[#5c5f66]">
          Latest operational updates across verification, allocation, and payouts
        </p>

        <ul className="mt-4 divide-y divide-[#ececf1]">
          {activities.slice(0, 8).map((act) => {
            const dotClass =
              act.tone === "green"
                ? "bg-[#16a34a]"
                : act.tone === "red"
                  ? "bg-[#dc2626]"
                  : act.tone === "orange"
                    ? "bg-[#d97706]"
                    : "bg-[#623cea]";
            return (
              <li
                key={act.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
              >
                <div className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${dotClass}`}
                  />
                  <div>
                    <p className="font-medium text-[#141416]">{act.title}</p>
                    <p className="text-[#5c5f66]">{act.detail}</p>
                  </div>
                </div>
                <span className="font-mono text-[11px] text-[#757882] tabular-nums">
                  {act.timestamp}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
