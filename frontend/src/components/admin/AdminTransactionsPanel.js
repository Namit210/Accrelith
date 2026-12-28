"use client";

import { useEffect, useState } from "react";
import { Plus, RefreshCw, Search, ShieldCheck } from "lucide-react";
import {
  KpiStrip,
  ModalDialog,
  StatusPill,
} from "@/components/dashboard/DashboardPrimitives";
import TransactionLedgerTable from "@/components/payments/TransactionLedgerTable";
import { useToast } from "@/context/ToastContext";
import { apiFetch } from "@/lib/api";
import { formatCurrency } from "@/lib/formatters";

const INPUT_CLASS =
  "w-full rounded-xl border border-[#e2e2ea] bg-white px-3.5 py-2 text-sm text-[#141416] placeholder:text-[#9ca3af] transition focus:border-[#5e3bee]";

export default function AdminTransactionsPanel({ onUpdated }) {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  // Refund dialog
  const [refundTarget, setRefundTarget] = useState(null);
  const [refundReason, setRefundReason] = useState("");
  const [refunding, setRefunding] = useState(false);

  // Payout dialog
  const [payoutOpen, setPayoutOpen] = useState(false);
  const [payoutForm, setPayoutForm] = useState({
    investorId: "",
    dealId: "",
    amount: "250",
    currency: "INR",
    method: "razorpayx_bank_transfer",
    note: "",
  });
  const [creatingPayout, setCreatingPayout] = useState(false);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (typeFilter !== "all") params.set("type", typeFilter);
    if (statusFilter !== "all") params.set("status", statusFilter);
    if (search.trim()) params.set("q", search.trim());

    apiFetch(`/admin/transactions?${params.toString()}`)
      .then((res) => {
        if (!active) return;
        setData(res);
        setPayoutForm((prev) => ({
          ...prev,
          investorId: prev.investorId || res.options?.investors?.[0]?._id || "",
          dealId: prev.dealId || res.options?.deals?.[0]?._id || "",
        }));
      })
      .catch((err) => {
        if (!active) return;
        toast.error(err.message || "Unable to load transactions", { title: "Ledger error" });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [typeFilter, statusFilter, search, reloadKey, toast]);

  const summary = data?.summary || {};
  const transactions = data?.transactions || [];
  const config = data?.config || {};
  const investors = data?.options?.investors || [];
  const deals = data?.options?.deals || [];

  async function handleConfirmRefund(e) {
    e.preventDefault();
    if (!refundTarget) return;
    setRefunding(true);
    try {
      await apiFetch(`/admin/transactions/${refundTarget._id}/refund`, {
        method: "POST",
        body: JSON.stringify({ reason: refundReason }),
      });
      toast.success(`Refund processed for ${refundTarget.receipt}.`, { title: "Refund completed" });
      setRefundTarget(null);
      setRefundReason("");
      setReloadKey((k) => k + 1);
      if (onUpdated) onUpdated();
    } catch (err) {
      toast.error(err.message || "Refund failed", { title: "Refund error" });
    } finally {
      setRefunding(false);
    }
  }

  async function handleCreatePayout(e) {
    e.preventDefault();
    setCreatingPayout(true);
    try {
      await apiFetch("/admin/payouts", {
        method: "POST",
        body: JSON.stringify({
          ...payoutForm,
          amount: Number(payoutForm.amount),
        }),
      });
      toast.payout("Investor payout recorded in the Razorpay ledger.", { title: "Payout recorded" });
      setPayoutOpen(false);
      setPayoutForm((prev) => ({ ...prev, note: "" }));
      setReloadKey((k) => k + 1);
      if (onUpdated) onUpdated();
    } catch (err) {
      toast.error(err.message || "Failed to record payout", { title: "Payout error" });
    } finally {
      setCreatingPayout(false);
    }
  }

  const kpiItems = [
    {
      label: "Captured Volume",
      value: formatCurrency(summary.capturedVolumeUsd ?? 0),
      subtext: `${summary.capturedCount ?? 0} verified transactions`,
      valueClassName: "text-[#4b29d6]",
    },
    {
      label: "Investor Inflows",
      value: formatCurrency(summary.investmentInflowUsd ?? 0),
      subtext: "Deal allocations via Razorpay",
    },
    {
      label: "Borrower Repayments",
      value: formatCurrency(summary.repaymentInflowUsd ?? 0),
      subtext: "Installments collected",
      valueClassName: "text-[#146c43]",
    },
    {
      label: "Investor Payouts",
      value: formatCurrency(summary.payoutOutflowUsd ?? 0),
      subtext: `${summary.refundedCount ?? 0} refunded · ${summary.failedCount ?? 0} failed`,
      valueClassName: "text-[#9a5700]",
    },
  ];

  return (
    <div className="space-y-5">
      {/* Gateway Mode Banner */}
      <div className="m3-card flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#f2ecff] text-[#5e3bee]">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold text-[#141416]">
                Razorpay Payment Gateway
              </p>
              <StatusPill tone={config.isLive ? "green" : "bronze"}>
                {config.isLive ? "Live Mode" : "Sandbox Mode"}
              </StatusPill>
            </div>
            <p className="text-xs text-[#757882]">
              {config.isLive
                ? `Connected · Default currency ${config.currency}`
                : "HMAC-SHA256 verified sandbox active. Set RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET in backend/.env for live checkouts."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="btn-m3-outlined px-3.5 py-2 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setPayoutOpen(true)}
            className="btn-m3-primary px-4 py-2 text-xs font-semibold"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Record Payout
          </button>
        </div>
      </div>

      <KpiStrip items={kpiItems} ariaLabel="Razorpay transaction summary" />

      {/* Filter Toolbar */}
      <search className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <label htmlFor="admin-tx-search" className="visually-hidden">
            Search transactions
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9ca3af]"
            aria-hidden="true"
          />
          <input
            id="admin-tx-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Receipt, order ID, payment ID, deal..."
            className="w-full rounded-full border border-[#e2e2ea] bg-white py-2 pl-9 pr-3 text-sm text-[#141416] placeholder:text-[#9ca3af] focus:border-[#5e3bee]"
          />
        </div>

        <select
          aria-label="Filter by transaction type"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-full border border-[#e2e2ea] bg-white px-4 py-2 text-xs font-medium text-[#141416]"
        >
          <option value="all">All types</option>
          <option value="investment">Investments</option>
          <option value="repayment">Repayments</option>
          <option value="payout">Payouts</option>
        </select>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-full border border-[#e2e2ea] bg-white px-4 py-2 text-xs font-medium text-[#141416]"
        >
          <option value="all">All statuses</option>
          <option value="captured">Captured</option>
          <option value="created">Pending</option>
          <option value="failed">Failed</option>
          <option value="refunded">Refunded</option>
        </select>

        <span className="ml-auto text-xs tabular-nums text-[#757882]">
          {transactions.length} shown
        </span>
      </search>

      {loading ? (
        <div className="m3-card h-48 animate-pulse bg-white" />
      ) : (
        <TransactionLedgerTable
          transactions={transactions}
          showUser
          onRefund={(tx) => {
            setRefundTarget(tx);
            setRefundReason("");
          }}
        />
      )}

      {/* Refund Dialog */}
      <ModalDialog
        open={Boolean(refundTarget)}
        onClose={() => setRefundTarget(null)}
        title="Refund Transaction"
        subtitle={refundTarget ? `${refundTarget.receipt} · ${refundTarget.razorpayPaymentId || ""}` : ""}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleConfirmRefund} className="space-y-4">
          <p className="text-xs leading-relaxed text-[#5c5f66]">
            Refunding this investment will call Razorpay&apos;s refund endpoint (in live
            mode) or record a sandbox refund, mark the investment refunded, and decrement
            the deal&apos;s funded balance.
          </p>
          <div>
            <label htmlFor="refund-reason" className="mb-1.5 block text-xs font-medium text-[#5c5f66]">
              Refund Reason *
            </label>
            <textarea
              id="refund-reason"
              required
              minLength={3}
              rows={3}
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              placeholder="e.g. Investor requested withdrawal before close"
              className={INPUT_CLASS}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRefundTarget(null)} className="btn-m3-outlined px-4 py-2 text-xs">
              Cancel
            </button>
            <button
              type="submit"
              disabled={refunding}
              className="btn-m3-bronze px-5 py-2 text-xs font-semibold"
            >
              {refunding ? "Processing..." : "Confirm Refund"}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Record Investor Payout Dialog */}
      <ModalDialog
        open={payoutOpen}
        onClose={() => setPayoutOpen(false)}
        title="Record Investor Payout"
        subtitle="Disburse yield or principal distribution into the Razorpay ledger"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleCreatePayout} className="space-y-4">
          <div>
            <label htmlFor="payout-investor" className="mb-1.5 block text-xs font-medium text-[#5c5f66]">
              Investor Account *
            </label>
            <select
              id="payout-investor"
              required
              value={payoutForm.investorId}
              onChange={(e) => setPayoutForm((p) => ({ ...p, investorId: e.target.value }))}
              className={INPUT_CLASS}
            >
              {investors.map((inv) => (
                <option key={inv._id} value={inv._id}>
                  {inv.name} ({inv.email})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="payout-deal" className="mb-1.5 block text-xs font-medium text-[#5c5f66]">
              Deal *
            </label>
            <select
              id="payout-deal"
              required
              value={payoutForm.dealId}
              onChange={(e) => setPayoutForm((p) => ({ ...p, dealId: e.target.value }))}
              className={INPUT_CLASS}
            >
              {deals.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.dealCode} — {d.title}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="payout-amount" className="mb-1.5 block text-xs font-medium text-[#5c5f66]">
                Amount (USD eq.) *
              </label>
              <input
                id="payout-amount"
                type="number"
                min="1"
                step="0.01"
                required
                value={payoutForm.amount}
                onChange={(e) => setPayoutForm((p) => ({ ...p, amount: e.target.value }))}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="payout-currency" className="mb-1.5 block text-xs font-medium text-[#5c5f66]">
                Settlement Currency
              </label>
              <select
                id="payout-currency"
                value={payoutForm.currency}
                onChange={(e) => setPayoutForm((p) => ({ ...p, currency: e.target.value }))}
                className={INPUT_CLASS}
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="payout-note" className="mb-1.5 block text-xs font-medium text-[#5c5f66]">
              Distribution Note
            </label>
            <input
              id="payout-note"
              type="text"
              maxLength={240}
              value={payoutForm.note}
              onChange={(e) => setPayoutForm((p) => ({ ...p, note: e.target.value }))}
              placeholder="e.g. Monthly interest distribution"
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setPayoutOpen(false)} className="btn-m3-outlined px-4 py-2 text-xs">
              Cancel
            </button>
            <button type="submit" disabled={creatingPayout} className="btn-m3-primary px-5 py-2 text-xs font-semibold">
              {creatingPayout ? "Recording..." : "Record Payout"}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
