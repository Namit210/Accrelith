"use client";

import { Download, Receipt, RotateCcw } from "lucide-react";
import { EmptyState, StatusPill } from "@/components/dashboard/DashboardPrimitives";
import {
  downloadTransactionReceipt,
  formatMoneyByCurrency,
} from "@/lib/razorpay";
import { formatCurrencyExact, formatDateTime, formatLabel } from "@/lib/formatters";

function getStatusTone(status) {
  if (status === "captured") return "green";
  if (status === "failed") return "red";
  if (status === "refunded") return "amber";
  if (status === "authorized") return "blue";
  return "neutral";
}

function getTypeTone(type) {
  if (type === "investment") return "blue";
  if (type === "repayment") return "green";
  if (type === "disbursement") return "teal";
  if (type === "payout") return "bronze";
  return "amber";
}

export default function TransactionLedgerTable({
  transactions = [],
  showUser = false,
  onRefund,
  emptyTitle = "No transactions yet",
  emptyDescription = "Razorpay investment, repayment, and payout records will appear here once initiated.",
}) {
  if (transactions.length === 0) {
    return (
      <EmptyState
        icon={Receipt}
        title={emptyTitle}
        description={emptyDescription}
      />
    );
  }

  return (
    <div className="dash-card overflow-hidden">
      <div
        tabIndex={0}
        role="region"
        aria-label="Payment transactions ledger"
        className="dash-table-wrap"
      >
        <table className="dash-table">
          <thead>
            <tr className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              <th scope="col" className="px-5 py-3">Receipt &amp; Reference</th>
              {showUser && <th scope="col" className="px-4 py-3">Account</th>}
              <th scope="col" className="px-4 py-3">Type</th>
              <th scope="col" className="px-4 py-3">Deal</th>
              <th scope="col" className="px-4 py-3">Amount</th>
              <th scope="col" className="px-4 py-3">Gateway</th>
              <th scope="col" className="px-4 py-3">Status</th>
              <th scope="col" className="px-4 py-3">Date</th>
              <th scope="col" className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {transactions.map((tx) => (
              <tr key={tx._id}>
                <th scope="row" className="px-5 py-3.5 font-normal">
                  <p className="font-mono text-xs font-semibold text-[var(--ink-primary)]">
                    {tx.receipt}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-[var(--ink-muted)]">
                    {tx.razorpayPaymentId || tx.razorpayOrderId || "—"}
                  </p>
                </th>

                {showUser && (
                  <td data-label="Account" className="px-4 py-3.5">
                    <p className="text-xs font-medium text-[var(--ink-primary)]">
                      {tx.user?.name || "—"}
                    </p>
                    <p className="text-[11px] capitalize text-[var(--ink-muted)]">
                      {tx.user?.role || tx.role}
                    </p>
                  </td>
                )}

                <td data-label="Type" className="px-4 py-3.5">
                  <StatusPill tone={getTypeTone(tx.type)} className="capitalize">
                    {tx.type}
                  </StatusPill>
                </td>

                <td data-label="Deal" className="px-4 py-3.5">
                  <p className="font-mono text-xs font-semibold text-[var(--ink-primary)]">
                    {tx.deal?.dealCode || tx.metadata?.dealCode || "—"}
                  </p>
                  {tx.installmentNumber ? (
                    <p className="text-[11px] text-[var(--ink-muted)]">
                      Installment #{tx.installmentNumber}
                    </p>
                  ) : tx.deal?.title ? (
                    <p className="max-w-[180px] truncate text-[11px] text-[var(--ink-muted)]">
                      {tx.deal.title}
                    </p>
                  ) : null}
                </td>

                <td data-label="Amount" className="px-4 py-3.5 tabular-nums">
                  <p className="text-sm font-semibold text-[var(--ink-primary)]">
                    {formatMoneyByCurrency(tx.amount, tx.currency)}
                  </p>
                  {tx.currency !== "USD" && tx.dealAmount !== null && tx.dealAmount !== undefined && (
                    <p className="text-[11px] text-[var(--ink-muted)]">
                      {formatCurrencyExact(tx.dealAmount, "USD")}
                    </p>
                  )}
                </td>

                <td data-label="Gateway" className="px-4 py-3.5">
                  <p className="text-xs font-medium text-[var(--ink-primary)]">
                    {tx.provider === "razorpay"
                      ? "Razorpay"
                      : tx.provider === "razorpay_sandbox"
                        ? "Razorpay Sandbox"
                        : formatLabel(tx.provider)}
                  </p>
                  {tx.method && (
                    <p className="text-[11px] uppercase text-[var(--ink-muted)]">{tx.method}</p>
                  )}
                </td>

                <td data-label="Status" className="px-4 py-3.5">
                  <StatusPill tone={getStatusTone(tx.status)} className="capitalize">
                    {tx.status}
                  </StatusPill>
                  {tx.failureReason && tx.status === "failed" && (
                    <p
                      className="mt-1 max-w-[160px] truncate text-[10.5px] text-[var(--accent-negative-text)]"
                      title={tx.failureReason}
                    >
                      {tx.failureReason}
                    </p>
                  )}
                </td>

                <td data-label="Date" className="px-4 py-3.5 whitespace-nowrap text-xs text-[var(--ink-muted)]">
                  {formatDateTime(tx.capturedAt || tx.createdAt)}
                </td>

                <td data-label="Actions" className="px-5 py-3.5 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => downloadTransactionReceipt(tx)}
                      title="Download receipt JSON"
                      className="btn-m3-outlined px-2.5 py-1 text-[11px]"
                    >
                      <Download className="h-3 w-3" aria-hidden="true" />
                      Receipt
                    </button>

                    {onRefund && tx.status === "captured" && tx.type === "investment" && (
                      <button
                        type="button"
                        onClick={() => onRefund(tx)}
                        className="btn-m3-outlined px-2.5 py-1 text-[11px] text-[var(--accent-negative-text)] hover:border-[var(--accent-negative-text)] hover:bg-[var(--accent-negative-bg)]"
                      >
                        <RotateCcw className="h-3 w-3" aria-hidden="true" />
                        Refund
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
