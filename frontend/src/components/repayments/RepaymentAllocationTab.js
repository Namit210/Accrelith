"use client";

import { useState } from "react";
import {
  LifecycleStatuses,
  RepaymentModal,
  StatusBadge,
} from "./RepaymentPrimitives";
import { formatMoney } from "./repaymentUtils";

export default function RepaymentAllocationTab({
  allocations,
  onFinalizeAllocation,
}) {
  const [selectedId, setSelectedId] = useState(allocations[0]?.id || "");
  const [previewOpen, setPreviewOpen] = useState(false);

  const current =
    allocations.find((a) => a.id === selectedId) || allocations[0];

  if (!current) return null;

  const totalDeductions = current.applicableFees + current.otherDeductions;
  const distributableAmount = current.totalRepaymentReceived - totalDeductions;
  const sumNetPayable = current.investors.reduce((s, inv) => s + inv.netPayable, 0);
  const reconciledDelta = distributableAmount - sumNetPayable;

  return (
    <div className="space-y-5">
      {/* Selector & Waterfall Header */}
      <div className="rounded-3xl border border-[#ececf1] bg-white p-5 shadow-[0_6px_20px_rgba(20,20,22,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#141416]">
              Contractual Repayment Allocation
            </h2>
            <p className="mt-0.5 text-xs text-[#5c5f66]">
              All distributions follow each deal&apos;s contractual repayment waterfall — not assumed
              pro-rata splits.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label htmlFor="alloc-deal-select" className="text-xs font-medium text-[#5c5f66]">
              Select Repayment:
            </label>
            <select
              id="alloc-deal-select"
              value={current.id}
              onChange={(e) => setSelectedId(e.target.value)}
              className="rounded-full border border-[#e2e2ea] bg-[#faf9fd] px-4 py-2 text-xs font-medium text-[#141416]"
            >
              {allocations.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.dealId} — {formatMoney(a.totalRepaymentReceived)} (
                  {a.waterfallType === "senior_mezz_waterfall"
                    ? "Senior/Mezz Waterfall"
                    : "Fees + 60/40 Example"}
                  )
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4">
          <LifecycleStatuses
            borrowerStatus={current.borrowerPaymentStatus}
            allocationStatus={current.allocationStatus}
            payoutStatus={current.investorPayoutStatus}
          />
        </div>

        {/* Summary Breakdown Strip */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-3.5">
            <p className="text-[11px] text-[#757882]">Total Received</p>
            <p className="mt-1 text-lg font-semibold text-[#141416] tabular-nums">
              {formatMoney(current.totalRepaymentReceived, true)}
            </p>
          </div>
          <div className="rounded-2xl border border-[#ececf1] p-3.5">
            <p className="text-[11px] text-[#757882]">Principal Component</p>
            <p className="mt-1 text-lg font-semibold text-[#141416] tabular-nums">
              {formatMoney(current.principalComponent, true)}
            </p>
          </div>
          <div className="rounded-2xl border border-[#ececf1] p-3.5">
            <p className="text-[11px] text-[#757882]">Interest Component</p>
            <p className="mt-1 text-lg font-semibold text-[#141416] tabular-nums">
              {formatMoney(current.interestComponent, true)}
            </p>
          </div>
          <div className="rounded-2xl border border-[#ececf1] p-3.5">
            <p className="text-[11px] text-[#757882]">Applicable Fees</p>
            <p className="mt-1 text-lg font-semibold text-[#b45309] tabular-nums">
              -{formatMoney(current.applicableFees, true)}
            </p>
          </div>
          <div className="rounded-2xl border border-[#ececf1] p-3.5">
            <p className="text-[11px] text-[#757882]">Other Deductions</p>
            <p className="mt-1 text-lg font-semibold text-[#b45309] tabular-nums">
              -{formatMoney(current.otherDeductions, true)}
            </p>
          </div>
          <div className="rounded-2xl border border-[#ccebd8] bg-[#e8f6ee] p-3.5">
            <p className="text-[11px] font-medium text-[#16794c]">Distributable Pool</p>
            <p className="mt-1 text-lg font-semibold text-[#16794c] tabular-nums">
              {formatMoney(distributableAmount, true)}
            </p>
          </div>
        </div>
      </div>

      {/* Contractual Waterfall Priority Tiers */}
      <div className="rounded-3xl border border-[#ececf1] bg-white p-5 shadow-[0_6px_20px_rgba(20,20,22,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#141416]">
              Contractual Repayment Waterfall
            </h3>
            <p className="mt-0.5 text-xs text-[#5c5f66]">{current.waterfallLabel}</p>
          </div>
          <span className="rounded-full border border-[#dfd3ff] bg-[#f2ecff] px-3 py-1 text-[11px] font-medium text-[#4b29d6]">
            {current.waterfallType === "senior_mezz_waterfall"
              ? "Tiered Non-Proportional"
              : "Fee-Priority Contractual Split"}
          </span>
        </div>

        <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {current.waterfallTiers.map((tier) => (
            <li
              key={tier.step}
              className="rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#4b29d6] ring-1 ring-[#e2dcf8]">
                  Tier {tier.step}
                </span>
                <span className="font-mono text-xs font-semibold text-[#141416] tabular-nums">
                  {formatMoney(tier.amount, true)}
                </span>
              </div>
              <p className="mt-2 text-xs font-semibold text-[#141416]">{tier.name}</p>
              <p className="mt-0.5 text-[11px] text-[#757882]">{tier.rule}</p>
            </li>
          ))}
        </ol>
      </div>

      {/* Investor Allocation Table */}
      <div className="rounded-3xl border border-[#ececf1] bg-white p-5 shadow-[0_6px_20px_rgba(20,20,22,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-[#141416]">
              Investor-Wise Allocation ({current.dealId})
            </h3>
            <p className="mt-0.5 text-xs text-[#5c5f66]">
              Linked transaction: <span className="font-mono">{current.transactionId}</span> •{" "}
              {current.borrowerName}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {current.allocationStatus === "allocated" ? (
              <StatusBadge status="allocated" labelOverride="Allocation Finalized" />
            ) : (
              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                className="rounded-full bg-[#141416] px-4 py-2 text-xs font-medium text-white hover:bg-[#2a2a30]"
              >
                Preview &amp; Finalize Allocation
              </button>
            )}
          </div>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="investor-allocation-caption"
          className="mt-5 overflow-x-auto"
        >
          <table className="min-w-[960px] w-full border-collapse text-left text-xs">
            <caption id="investor-allocation-caption" className="visually-hidden">
              Investor-wise contractual repayment allocation table
            </caption>
            <thead>
              <tr className="border-b border-[#ececf1] bg-[#faf9fd] text-[#5c5f66]">
                <th scope="col" className="px-3 py-2.5 font-medium">Investor Name</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Investor ID</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Investment</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Allocation %</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Principal Due</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Interest Due</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Fee Share*</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Net Payable</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1f3f4]">
              {current.investors.map((inv) => (
                <tr key={inv.investorId} className="hover:bg-[#f9f7ff]">
                  <th scope="row" className="px-3 py-3.5 font-medium text-[#141416]">
                    {inv.investorName}
                    <p className="text-[11px] font-normal text-[#757882]">{inv.tranche}</p>
                  </th>
                  <td className="whitespace-nowrap px-3 py-3.5 font-mono text-[#4b29d6]">
                    {inv.investorId}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3.5 text-right text-[#444746] tabular-nums">
                    {formatMoney(inv.investmentAmount)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3.5 text-right text-[#444746] tabular-nums">
                    {inv.allocationPct}%
                  </td>
                  <td className="whitespace-nowrap px-3 py-3.5 text-right text-[#141416] tabular-nums">
                    {formatMoney(inv.principalDue, true)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3.5 text-right text-[#141416] tabular-nums">
                    {formatMoney(inv.interestDue, true)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3.5 text-right text-[#b45309] tabular-nums">
                    {formatMoney(inv.feesDeduction, true)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3.5 text-right font-semibold text-[#16794c] tabular-nums">
                    {formatMoney(inv.netPayable, true)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3.5">
                    <StatusBadge status={inv.status} size="xs" />
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-[#ececf1] bg-[#faf9fd] font-semibold text-[#141416]">
                <td colSpan={4} className="px-3 py-3">
                  Total Allocated ({current.investors.length} investors)
                </td>
                <td className="px-3 py-3 text-right tabular-nums">
                  {formatMoney(
                    current.investors.reduce((s, i) => s + i.principalDue, 0),
                    true
                  )}
                </td>
                <td className="px-3 py-3 text-right tabular-nums">
                  {formatMoney(
                    current.investors.reduce((s, i) => s + i.interestDue, 0),
                    true
                  )}
                </td>
                <td className="px-3 py-3 text-right text-[#b45309] tabular-nums">
                  {formatMoney(
                    current.investors.reduce((s, i) => s + i.feesDeduction, 0),
                    true
                  )}
                </td>
                <td className="px-3 py-3 text-right text-[#16794c] tabular-nums">
                  {formatMoney(sumNetPayable, true)}
                </td>
                <td className="px-3 py-3 text-[11px] font-medium text-[#16794c]">
                  {reconciledDelta === 0 ? "Balanced ✓" : `Delta ${formatMoney(reconciledDelta, true)}`}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
        <p className="mt-3 text-[11px] text-[#757882]">
          *Contractual fees and deductions are withheld in Tier 1–2 before computing the
          distributable pool; the Fee Share column shows each investor&apos;s informational
          allocation of those deductions.
        </p>
      </div>

      {/* Allocation Preview & Finalize Modal */}
      <RepaymentModal
        open={previewOpen}
        title={`Allocation Preview — ${current.dealId}`}
        subtitle="Review waterfall reconciliation before finalizing (UI Prototype)"
        onClose={() => setPreviewOpen(false)}
        footer={
          <>
            <button
              type="button"
              autoFocus
              onClick={() => setPreviewOpen(false)}
              className="rounded-full border border-[#e2e2ea] bg-white px-4 py-2 text-xs font-medium text-[#444746] hover:bg-[#f7f5fc]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onFinalizeAllocation(current.id);
                setPreviewOpen(false);
              }}
              className="rounded-full bg-[#141416] px-4 py-2 text-xs font-medium text-white hover:bg-[#2a2a30]"
            >
              Finalize Allocation (Simulated)
            </button>
          </>
        }
      >
        <div className="space-y-4 text-xs">
          <div className="rounded-2xl border border-[#ccebd8] bg-[#e8f6ee] px-4 py-3 text-[#16794c]">
            <p className="font-semibold">
              Waterfall Reconciliation Check: {reconciledDelta === 0 ? "Exact Match ($0.00 variance)" : "Variance Detected"}
            </p>
            <p className="mt-0.5">
              Total received ({formatMoney(current.totalRepaymentReceived, true)}) − Tier 1–2 deductions (
              {formatMoney(totalDeductions, true)}) = Distributable pool (
              {formatMoney(distributableAmount, true)}).
            </p>
          </div>

          <ul className="divide-y divide-[#ececf1] rounded-2xl border border-[#ececf1]">
            {current.investors.map((inv) => (
              <li key={inv.investorId} className="flex items-center justify-between px-4 py-3">
                <div>
                  <p className="font-medium text-[#141416]">
                    {inv.investorName} ({inv.allocationPct}%)
                  </p>
                  <p className="text-[11px] text-[#757882]">
                    Principal {formatMoney(inv.principalDue, true)} + Interest{" "}
                    {formatMoney(inv.interestDue, true)}
                  </p>
                </div>
                <span className="text-sm font-semibold text-[#16794c] tabular-nums">
                  {formatMoney(inv.netPayable, true)}
                </span>
              </li>
            ))}
          </ul>

          <p className="text-[11px] text-[#5c5f66]">
            Finalizing marks <strong>Repayment Allocation Status</strong> as{" "}
            <strong>Allocated</strong>. Investor Payout Status remains separate (
            <strong>Pending</strong>) until payouts are individually approved and initiated.
          </p>
        </div>
      </RepaymentModal>
    </div>
  );
}
