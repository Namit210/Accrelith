"use client";

import { useState } from "react";
import {
  LifecycleStatuses,
  RepaymentModal,
  StatusBadge,
} from "./RepaymentPrimitives";
import { formatMoney } from "./repaymentUtils";

const GRACE_STYLES = {
  active: { label: "Grace Active", className: "bg-[#e8f6ee] text-[#16794c] border-[#ccebd8]" },
  expires_today: { label: "Expires Today", className: "bg-[#fff4e5] text-[#b45309] border-[#fde2b8]" },
  expired: { label: "Grace Expired", className: "bg-[#fce8e6] text-[#c5221f] border-[#f8ccc8]" },
};

export default function PartialRepaymentsTab({
  partials,
  onRecordPartialPayment,
  onUpdateRemarks,
  onOpenRecovery,
}) {
  const [recordTarget, setRecordTarget] = useState(null);
  const [amountInput, setAmountInput] = useState("");
  const [methodInput, setMethodInput] = useState("Wire Transfer");
  const [refInput, setRefInput] = useState("");
  const [noteInput, setNoteInput] = useState("");
  const [formError, setFormError] = useState("");
  const [remarkDrafts, setRemarkDrafts] = useState({});

  function openRecordModal(item) {
    setRecordTarget(item);
    setAmountInput("");
    setMethodInput("Wire Transfer");
    setRefInput("");
    setNoteInput("");
    setFormError("");
  }

  function submitPartial(e) {
    e.preventDefault();
    if (!recordTarget) return;
    const amt = Number(amountInput);
    if (!Number.isFinite(amt) || amt <= 0) {
      setFormError("Enter a valid positive payment amount.");
      return;
    }
    if (!refInput.trim()) {
      setFormError("Bank transaction reference is required.");
      return;
    }
    onRecordPartialPayment(recordTarget.id, {
      amount: amt,
      method: methodInput,
      reference: refInput.trim(),
      note: noteInput.trim() || "Additional partial installment logged",
    });
    setRecordTarget(null);
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#ececf1] bg-white px-5 py-3.5 text-xs text-[#444746]">
        <p className="font-semibold text-[#141416]">
          Partial Repayment Settlement Safeguard
        </p>
        <p className="mt-0.5 text-[#5c5f66]">
          Partially paid installments are <strong>never</strong> automatically marked as fully
          settled. Recording additional funds updates the outstanding balance and moves fully
          covered installments to <strong>Under Verification</strong> pending bank reconciliation.
        </p>
      </div>

      <div className="grid gap-5">
        {partials.map((item) => {
          const pct = Math.min(
            100,
            Math.round((item.receivedAmount / Math.max(1, item.expectedAmount)) * 100)
          );
          const graceMeta = GRACE_STYLES[item.gracePeriodStatus] || GRACE_STYLES.active;
          const draftVal =
            remarkDrafts[item.id] !== undefined ? remarkDrafts[item.id] : item.adminRemarks;

          return (
            <div
              key={item.id}
              className="rounded-3xl border border-[#ececf1] bg-white p-5 shadow-[0_6px_20px_rgba(20,20,22,0.03)]"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[#4b29d6]">
                      {item.dealId}
                    </span>
                    <span className="text-sm font-semibold text-[#141416]">
                      {item.borrowerName}
                    </span>
                    <span className="text-xs text-[#757882]">
                      • Installment #{item.installmentNumber}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#5c5f66]">
                    {item.dealTitle} • Due {item.dueDate} ({item.gracePeriodDays}-day grace, ends{" "}
                    {item.gracePeriodEnds})
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${graceMeta.className}`}
                  >
                    {graceMeta.label}
                  </span>
                  <StatusBadge status={item.status} />
                </div>
              </div>

              {/* Financial Progress Bar */}
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-3.5">
                  <p className="text-[11px] text-[#757882]">Expected Repayment</p>
                  <p className="mt-1 text-lg font-semibold text-[#141416] tabular-nums">
                    {formatMoney(item.expectedAmount, true)}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#ccebd8] bg-[#e8f6ee] p-3.5">
                  <p className="text-[11px] text-[#16794c]">Actual Received</p>
                  <p className="mt-1 text-lg font-semibold text-[#16794c] tabular-nums">
                    {formatMoney(item.receivedAmount, true)}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#fde2b8] bg-[#fffaf0] p-3.5">
                  <p className="text-[11px] text-[#b45309]">Remaining Outstanding</p>
                  <p className="mt-1 text-lg font-semibold text-[#b45309] tabular-nums">
                    {formatMoney(item.outstandingAmount, true)}
                  </p>
                </div>
              </div>

              <div className="mt-3">
                <div className="flex items-center justify-between text-[11px] text-[#5c5f66]">
                  <span>{pct}% of expected installment received</span>
                  <span className="tabular-nums">
                    {formatMoney(item.outstandingAmount, true)} shortfall remaining
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#f1f3f4]">
                  <div
                    className={`h-full rounded-full ${
                      item.outstandingAmount === 0 ? "bg-[#16a34a]" : "bg-[#ea580c]"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              <div className="mt-4">
                <LifecycleStatuses
                  borrowerStatus={item.status}
                  allocationStatus={item.allocationStatus}
                  payoutStatus={item.payoutStatus}
                  compact
                />
              </div>

              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                <div className="rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-3.5 text-xs">
                  <p className="font-semibold text-[#141416]">Borrower&apos;s Explanation</p>
                  <p className="mt-1 text-[#444746]">{item.borrowerExplanation}</p>
                  <p className="mt-3 font-semibold text-[#141416]">Logged Payments</p>
                  <ul className="mt-1.5 space-y-1.5">
                    {item.paymentsLogged.map((pl, idx) => (
                      <li key={`${pl.reference}-${idx}`} className="flex items-center justify-between text-[11px]">
                        <span className="text-[#5c5f66]">
                          {pl.date} • {pl.method} (<span className="font-mono">{pl.reference}</span>)
                        </span>
                        <strong className="font-medium text-[#16794c] tabular-nums">
                          {formatMoney(pl.amount, true)}
                        </strong>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#ececf1] p-3.5 text-xs">
                  <div>
                    <label
                      htmlFor={`partial-remark-${item.id}`}
                      className="mb-1 block font-semibold text-[#141416]"
                    >
                      Admin Remarks
                    </label>
                    <textarea
                      id={`partial-remark-${item.id}`}
                      rows={3}
                      value={draftVal}
                      onChange={(e) =>
                        setRemarkDrafts((prev) => ({
                          ...prev,
                          [item.id]: e.target.value,
                        }))
                      }
                      className="w-full rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs text-[#141416]"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onUpdateRemarks(item.id, draftVal.trim())}
                        className="rounded-full border border-[#e2e2ea] bg-white px-3.5 py-1.5 font-medium text-[#444746] hover:bg-[#f7f5fc]"
                      >
                        Save Remarks
                      </button>
                      {item.gracePeriodStatus === "expired" && (
                        <button
                          type="button"
                          onClick={() => onOpenRecovery(item.dealId)}
                          className="rounded-full border border-[#f0a8a2] bg-[#fce8e6] px-3.5 py-1.5 font-medium text-[#c5221f] hover:bg-[#f9d5d2]"
                        >
                          Recovery Module →
                        </button>
                      )}
                    </div>

                    {item.outstandingAmount > 0 && (
                      <button
                        type="button"
                        onClick={() => openRecordModal(item)}
                        className="rounded-full bg-[#141416] px-4 py-1.5 font-medium text-white hover:bg-[#2a2a30]"
                      >
                        + Record Partial Payment
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Record Partial Payment Modal */}
      <RepaymentModal
        open={Boolean(recordTarget)}
        title={recordTarget ? `Record Partial Payment — ${recordTarget.dealId}` : ""}
        subtitle={
          recordTarget
            ? `Remaining outstanding balance: ${formatMoney(recordTarget.outstandingAmount, true)}`
            : ""
        }
        onClose={() => setRecordTarget(null)}
        maxWidth="max-w-lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setRecordTarget(null)}
              className="rounded-full border border-[#e2e2ea] bg-white px-4 py-2 text-xs font-medium text-[#444746] hover:bg-[#f7f5fc]"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="record-partial-form"
              className="rounded-full bg-[#141416] px-4 py-2 text-xs font-medium text-white hover:bg-[#2a2a30]"
            >
              Log Payment (Simulated)
            </button>
          </>
        }
      >
        {recordTarget && (
          <form id="record-partial-form" onSubmit={submitPartial} className="space-y-4 text-xs">
            <div className="rounded-xl border border-[#fde2b8] bg-[#fffaf0] px-3.5 py-2.5 text-[#92400e]">
              Payments logged below the remaining balance keep the status{" "}
              <strong>Partially Paid</strong>. Reaching the expected amount queues the installment{" "}
              <strong>Under Verification</strong> for bank reconciliation.
            </div>

            <div>
              <label htmlFor="prt-amount" className="mb-1 block font-medium text-[#141416]">
                Amount received (USD) <span className="text-[#c5221f]">*</span>
              </label>
              <input
                id="prt-amount"
                type="number"
                min="1"
                step="0.01"
                value={amountInput}
                onChange={(e) => {
                  setAmountInput(e.target.value);
                  setFormError("");
                }}
                placeholder={`Up to ${recordTarget.outstandingAmount}`}
                className="w-full rounded-xl border border-[#e2e2ea] bg-white px-3.5 py-2 text-xs text-[#141416] tabular-nums"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="prt-method" className="mb-1 block font-medium text-[#141416]">
                  Payment method
                </label>
                <select
                  id="prt-method"
                  value={methodInput}
                  onChange={(e) => setMethodInput(e.target.value)}
                  className="w-full rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs text-[#141416]"
                >
                  <option>Wire Transfer</option>
                  <option>ACH Transfer</option>
                  <option>Fedwire</option>
                </select>
              </div>
              <div>
                <label htmlFor="prt-ref" className="mb-1 block font-medium text-[#141416]">
                  Bank reference <span className="text-[#c5221f]">*</span>
                </label>
                <input
                  id="prt-ref"
                  type="text"
                  value={refInput}
                  onChange={(e) => {
                    setRefInput(e.target.value);
                    setFormError("");
                  }}
                  placeholder="e.g. JPM-20261225-99104"
                  className="w-full rounded-xl border border-[#e2e2ea] bg-white px-3.5 py-2 font-mono text-xs text-[#141416]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="prt-note" className="mb-1 block font-medium text-[#141416]">
                Note (optional)
              </label>
              <input
                id="prt-note"
                type="text"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Reason or source of partial payment..."
                className="w-full rounded-xl border border-[#e2e2ea] bg-white px-3.5 py-2 text-xs text-[#141416]"
              />
            </div>

            {formError && (
              <p role="alert" className="text-xs font-medium text-[#c5221f]">
                {formError}
              </p>
            )}
          </form>
        )}
      </RepaymentModal>
    </div>
  );
}
