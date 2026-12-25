"use client";

import { useMemo, useState } from "react";
import {
  LifecycleStatuses,
  RepaymentModal,
  StatusBadge,
} from "./RepaymentPrimitives";
import { downloadPayoutStatement, formatMoney } from "./repaymentUtils";

const PAYOUT_STATUS_OPTIONS = [
  { id: "all", label: "All" },
  { id: "pending", label: "Pending" },
  { id: "approved", label: "Approved" },
  { id: "processing", label: "Processing" },
  { id: "completed", label: "Completed" },
  { id: "failed", label: "Failed" },
];

export default function InvestorPayoutsTab({
  payouts,
  onUpdatePayoutStatus,
  onCopyRef,
  onDownloadStatement,
}) {
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [detailPayout, setDetailPayout] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payouts.filter((p) => {
      if (statusFilter !== "all" && p.payoutStatus !== statusFilter) return false;
      if (!q) return true;
      return [p.investorName, p.investorId, p.dealId, p.transactionRef].some((v) =>
        String(v ?? "").toLowerCase().includes(q)
      );
    });
  }, [payouts, statusFilter, search]);

  function openConfirm(payout, action) {
    setConfirmAction({ payout, action });
  }

  function executeConfirm() {
    if (!confirmAction) return;
    const { payout, action } = confirmAction;
    if (action === "approve") onUpdatePayoutStatus(payout.id, "approved");
    if (action === "initiate") onUpdatePayoutStatus(payout.id, "processing");
    if (action === "complete") onUpdatePayoutStatus(payout.id, "completed");
    if (action === "retry") onUpdatePayoutStatus(payout.id, "processing", true);
    setConfirmAction(null);
  }

  return (
    <div className="space-y-5">
      <div className="rounded-3xl border border-[#ececf1] bg-white p-5 shadow-[0_6px_20px_rgba(20,20,22,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#141416]">
              Investor Payout Management
            </h2>
            <p className="mt-0.5 text-xs text-[#5c5f66]">
              Approve, initiate, retry, and download disbursement statements (simulated UI workflow)
            </p>
          </div>
          <input
            type="search"
            aria-label="Search payouts"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search investor, deal, reference..."
            className="w-full rounded-full border border-[#e2e2ea] bg-[#faf9fd] px-4 py-2 text-xs text-[#141416] sm:w-64"
          />
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {PAYOUT_STATUS_OPTIONS.map((opt) => {
            const count =
              opt.id === "all"
                ? payouts.length
                : payouts.filter((p) => p.payoutStatus === opt.id).length;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  statusFilter === opt.id
                    ? "bg-[#f2ecff] text-[#4b29d6]"
                    : "border border-[#e2e2ea] bg-white text-[#5c5f66] hover:bg-[#faf9fd]"
                }`}
              >
                {opt.label} ({count})
              </button>
            );
          })}
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="investor-payouts-caption"
          className="mt-5 overflow-x-auto"
        >
          <table className="min-w-[1100px] w-full border-collapse text-left text-xs">
            <caption id="investor-payouts-caption" className="visually-hidden">
              Investor payout disbursement queue and status table
            </caption>
            <thead>
              <tr className="border-b border-[#ececf1] bg-[#faf9fd] text-[#5c5f66]">
                <th scope="col" className="px-3 py-2.5 font-medium">Investor</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Deal ID</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Principal</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Interest</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Fee Share*</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Total Payout</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Method &amp; Ref</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Date</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Status</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1f3f4]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-sm text-[#757882]">
                    No investor payouts match your filter.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id} className="align-top hover:bg-[#f9f7ff]">
                    <th scope="row" className="px-3 py-3.5 font-medium text-[#141416]">
                      <p>{p.investorName}</p>
                      <p className="font-mono text-[11px] font-normal text-[#757882]">
                        {p.investorId}
                      </p>
                    </th>
                    <td className="whitespace-nowrap px-3 py-3.5 font-mono font-medium text-[#4b29d6]">
                      {p.dealId}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-right text-[#444746] tabular-nums">
                      {formatMoney(p.principalAmount, true)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-right text-[#444746] tabular-nums">
                      {formatMoney(p.interestAmount, true)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-right text-[#b45309] tabular-nums">
                      {formatMoney(p.deduction, true)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-right font-semibold text-[#16794c] tabular-nums">
                      {formatMoney(p.totalPayout, true)}
                    </td>
                    <td className="px-3 py-3.5">
                      <p className="text-[#141416]">{p.payoutMethod}</p>
                      <button
                        type="button"
                        onClick={() => onCopyRef(p.transactionRef)}
                        className="mt-0.5 font-mono text-[11px] text-[#4b29d6] hover:underline"
                        title="Copy transaction reference"
                      >
                        {p.transactionRef}
                      </button>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-[#5c5f66] tabular-nums">
                      {p.payoutDate}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5">
                      <StatusBadge status={p.payoutStatus} size="xs" />
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-right">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailPayout(p)}
                          className="rounded-full border border-[#e2e2ea] bg-white px-2.5 py-1 text-[11px] font-medium text-[#444746] hover:bg-[#f7f5fc]"
                        >
                          Details
                        </button>
                        {p.payoutStatus === "pending" && (
                          <button
                            type="button"
                            onClick={() => openConfirm(p, "approve")}
                            className="rounded-full bg-[#1a56db] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#1e40af]"
                          >
                            Approve
                          </button>
                        )}
                        {p.payoutStatus === "approved" && (
                          <button
                            type="button"
                            onClick={() => openConfirm(p, "initiate")}
                            className="rounded-full bg-[#141416] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#2a2a30]"
                          >
                            Initiate
                          </button>
                        )}
                        {p.payoutStatus === "processing" && (
                          <button
                            type="button"
                            onClick={() => openConfirm(p, "complete")}
                            className="rounded-full bg-[#16794c] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#146540]"
                          >
                            Confirm Settled
                          </button>
                        )}
                        {p.payoutStatus === "failed" && (
                          <button
                            type="button"
                            onClick={() => openConfirm(p, "retry")}
                            className="rounded-full bg-[#c5221f] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#a61b19]"
                          >
                            Retry
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            downloadPayoutStatement(p);
                            onDownloadStatement(p);
                          }}
                          className="rounded-full border border-[#e2e2ea] bg-white px-2.5 py-1 text-[11px] font-medium text-[#444746] hover:bg-[#f7f5fc]"
                        >
                          Statement
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[11px] text-[#757882]">
          *Contractual fees are deducted upstream at Tier 1 of the waterfall prior to computing
          the net distributable payout (`Total Payout = Principal + Interest`).
        </p>
      </div>

      {/* Payout Detail Modal */}
      <RepaymentModal
        open={Boolean(detailPayout)}
        title={detailPayout ? `Payout Details — ${detailPayout.id}` : ""}
        subtitle={detailPayout ? `${detailPayout.investorName} • ${detailPayout.dealId}` : ""}
        onClose={() => setDetailPayout(null)}
        footer={
          detailPayout && (
            <>
              <button
                type="button"
                onClick={() => {
                  downloadPayoutStatement(detailPayout);
                  onDownloadStatement(detailPayout);
                }}
                className="rounded-full bg-[#141416] px-4 py-2 text-xs font-medium text-white hover:bg-[#2a2a30]"
              >
                Download Statement
              </button>
              <button
                type="button"
                onClick={() => setDetailPayout(null)}
                className="rounded-full border border-[#e2e2ea] bg-white px-4 py-2 text-xs font-medium text-[#444746] hover:bg-[#f7f5fc]"
              >
                Close
              </button>
            </>
          )
        }
      >
        {detailPayout && (
          <div className="space-y-4 text-xs">
            <LifecycleStatuses
              borrowerStatus={detailPayout.borrowerPaymentStatus}
              allocationStatus={detailPayout.allocationStatus}
              payoutStatus={detailPayout.payoutStatus}
            />

            {detailPayout.failureReason && (
              <div className="rounded-2xl border border-[#f8ccc8] bg-[#fef4f3] px-4 py-3 text-[#991b1b]">
                <p className="font-semibold">Failure Reason</p>
                <p className="mt-0.5">{detailPayout.failureReason}</p>
              </div>
            )}

            <dl className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[#ececf1] p-3">
                <dt className="text-[#757882]">Receiving Account</dt>
                <dd className="mt-0.5 font-medium text-[#141416]">
                  {detailPayout.bankAccountMasked}
                </dd>
              </div>
              <div className="rounded-xl border border-[#ececf1] p-3">
                <dt className="text-[#757882]">Transaction Reference</dt>
                <dd className="mt-0.5 font-mono font-medium text-[#141416]">
                  {detailPayout.transactionRef}
                </dd>
              </div>
              <div className="rounded-xl border border-[#ececf1] p-3">
                <dt className="text-[#757882]">Principal + Interest</dt>
                <dd className="mt-0.5 font-medium text-[#141416] tabular-nums">
                  {formatMoney(detailPayout.principalAmount, true)} +{" "}
                  {formatMoney(detailPayout.interestAmount, true)}
                </dd>
              </div>
              <div className="rounded-xl border border-[#ccebd8] bg-[#e8f6ee] p-3">
                <dt className="text-[#16794c]">Net Total Payout</dt>
                <dd className="mt-0.5 text-sm font-semibold text-[#16794c] tabular-nums">
                  {formatMoney(detailPayout.totalPayout, true)}
                </dd>
              </div>
            </dl>
          </div>
        )}
      </RepaymentModal>

      {/* Payout Action Confirmation Modal */}
      <RepaymentModal
        open={Boolean(confirmAction)}
        title={
          confirmAction?.action === "approve"
            ? "Approve Investor Payout"
            : confirmAction?.action === "initiate"
              ? "Initiate Payout Disbursement"
              : confirmAction?.action === "retry"
                ? "Retry Failed Payout"
                : "Confirm Payout Settlement"
        }
        subtitle="UI Prototype Action — No real funds are moved."
        onClose={() => setConfirmAction(null)}
        maxWidth="max-w-lg"
        footer={
          <>
            <button
              type="button"
              autoFocus
              onClick={() => setConfirmAction(null)}
              className="rounded-full border border-[#e2e2ea] bg-white px-4 py-2 text-xs font-medium text-[#444746] hover:bg-[#f7f5fc]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={executeConfirm}
              className={`rounded-full px-4 py-2 text-xs font-medium text-white ${
                confirmAction?.action === "retry"
                  ? "bg-[#c5221f] hover:bg-[#a61b19]"
                  : "bg-[#141416] hover:bg-[#2a2a30]"
              }`}
            >
              Confirm (Simulated)
            </button>
          </>
        }
      >
        {confirmAction && (
          <div className="space-y-3 text-xs text-[#444746]">
            <p>
              You are about to{" "}
              <strong className="text-[#141416]">
                {confirmAction.action === "approve"
                  ? "approve"
                  : confirmAction.action === "initiate"
                    ? "initiate"
                    : confirmAction.action === "retry"
                      ? "retry"
                      : "mark as completed"}
              </strong>{" "}
              the following payout:
            </p>
            <div className="rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-4 space-y-1.5">
              <p className="font-semibold text-[#141416]">
                {confirmAction.payout.investorName} ({confirmAction.payout.investorId})
              </p>
              <p>
                Deal: <span className="font-mono">{confirmAction.payout.dealId}</span> •{" "}
                {confirmAction.payout.payoutMethod}
              </p>
              <p className="text-sm font-semibold text-[#16794c] tabular-nums">
                Amount: {formatMoney(confirmAction.payout.totalPayout, true)}
              </p>
            </div>
            {confirmAction.action === "retry" && (
              <p className="text-[#92400e]">
                A new simulated transaction reference will be issued and status moved to{" "}
                <strong>Processing</strong>.
              </p>
            )}
          </div>
        )}
      </RepaymentModal>
    </div>
  );
}
