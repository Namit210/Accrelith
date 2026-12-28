"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Info,
  Plus,
  Receipt,
  Scale,
  Wallet,
} from "lucide-react";
import {
  ConfirmDialog,
  DocumentUploadField,
  RecoveryBadge,
  RecoveryModal,
  RecoveryStatCard,
} from "./RecoveryPrimitives";
import {
  calculateWaterfallDistribution,
  formatMoney,
  formatShortDate,
  todayIsoDate,
} from "./recoveryUtils";

export default function RecoveredFundsTab({
  cases,
  transactions,
  onRecordTransaction,
  onVerifyTransaction,
}) {
  const [selectedDealId, setSelectedDealId] = useState(
    transactions[0]?.dealId || cases[0]?.dealId || ""
  );
  const [recordOpen, setRecordOpen] = useState(false);
  const [confirmTx, setConfirmTx] = useState(null);
  const [form, setForm] = useState({
    dealId: cases[0]?.dealId || "",
    source: "Collateral Sale Proceeds",
    grossAmount: "",
    expenses: "0",
    trusteeFee: "0",
    recoveryDate: todayIsoDate(),
    reference: "",
    notes: "",
    documents: [],
  });

  const totals = useMemo(() => {
    const grossRecovered = transactions.reduce((s, t) => s + Number(t.grossAmount || 0), 0);
    const totalExpenses = transactions.reduce(
      (s, t) => s + Number(t.expenses || 0) + Number(t.trusteeFee || 0),
      0
    );
    const netRecoverable = Math.max(0, grossRecovered - totalExpenses);
    const distributed = transactions.reduce(
      (s, t) => s + Number(t.distributedAmount || 0),
      0
    );
    const totalOutstanding = cases.reduce(
      (s, c) => s + Number(c.outstandingPrincipal || 0),
      0
    );
    const remainingOutstanding = Math.max(0, totalOutstanding - netRecoverable);
    return {
      grossRecovered,
      totalExpenses,
      netRecoverable,
      distributed,
      remainingOutstanding,
    };
  }, [transactions, cases]);

  const selectedDeal = useMemo(
    () => cases.find((c) => c.dealId === selectedDealId) || cases[0],
    [cases, selectedDealId]
  );

  const dealWaterfall = useMemo(() => {
    const dealTxs = transactions.filter((t) => t.dealId === selectedDeal?.dealId);
    const gross = dealTxs.reduce((s, t) => s + Number(t.grossAmount || 0), 0);
    const exp = dealTxs.reduce((s, t) => s + Number(t.expenses || 0), 0);
    const fees = dealTxs.reduce((s, t) => s + Number(t.trusteeFee || 0), 0);
    return calculateWaterfallDistribution(selectedDeal, gross, exp, fees);
  }, [transactions, selectedDeal]);

  const previewNet = Math.max(
    0,
    (Number(form.grossAmount) || 0) -
      (Number(form.expenses) || 0) -
      (Number(form.trusteeFee) || 0)
  );

  function handleSubmitTransaction(e) {
    e.preventDefault();
    const gross = Number(form.grossAmount);
    const exp = Math.max(0, Number(form.expenses) || 0);
    const fee = Math.max(0, Number(form.trusteeFee) || 0);
    if (!form.dealId || !Number.isFinite(gross) || gross <= 0) return;

    onRecordTransaction({
      dealId: form.dealId,
      source: form.source,
      grossAmount: gross,
      expenses: exp,
      trusteeFee: fee,
      netAmount: Math.max(0, gross - exp - fee),
      distributedAmount: 0,
      recoveryDate: form.recoveryDate,
      reference: form.reference.trim() || `SIM-REC-${Date.now().toString().slice(-6)}`,
      notes: form.notes.trim(),
    });
    setSelectedDealId(form.dealId);
    setRecordOpen(false);
    setForm({
      dealId: cases[0]?.dealId || "",
      source: "Collateral Sale Proceeds",
      grossAmount: "",
      expenses: "0",
      trusteeFee: "0",
      recoveryDate: todayIsoDate(),
      reference: "",
      notes: "",
      documents: [],
    });
  }

  return (
    <div className="space-y-6">
      {/* Waterfall & Prototype Safeguard Banner */}
      <div
        role="note"
        className="flex items-start gap-3 rounded-xl border border-[#e6e6eb] bg-[#f8f9fb] px-4 py-3 text-xs leading-relaxed text-[#344054]"
      >
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#5c5f66]" strokeWidth={1.75} aria-hidden="true" />
        <p>
          <strong className="font-semibold text-[#141416]">
            Contractual Payment Waterfall:
          </strong>{" "}
          Actual investor distributions must strictly follow the loan agreement&apos;s payment
          waterfall (1. documented legal & recovery expenses → 2. trustee/servicing fees →
          3. accrued default interest → 4. principal). All figures below are simulated
          prototype records; no live bank transfers or on-chain settlements occur here.
        </p>
      </div>

      {/* 5 Financial Summary Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <RecoveryStatCard
          label="Total Recovered"
          value={formatMoney(totals.grossRecovered)}
          sublabel="Gross logged receipts"
          icon={Wallet}
          tone="green"
        />
        <RecoveryStatCard
          label="Recovery Expenses"
          value={formatMoney(totals.totalExpenses)}
          sublabel="Legal, receiver & trustee fees"
          icon={Receipt}
          tone="neutral"
        />
        <RecoveryStatCard
          label="Net Recoverable Funds"
          value={formatMoney(totals.netRecoverable)}
          sublabel="After expenses & fees"
          icon={Scale}
          tone="neutral"
        />
        <RecoveryStatCard
          label="Distributed to Investors"
          value={formatMoney(totals.distributed)}
          sublabel="Simulated settled payouts"
          icon={CheckCircle2}
          tone="green"
        />
        <RecoveryStatCard
          label="Remaining Outstanding"
          value={formatMoney(totals.remainingOutstanding)}
          sublabel="Estimated unpaid principal"
          tone="red"
        />
      </div>

      {/* Recovered Transactions Table */}
      <section className="rounded-xl border border-[#e6e6eb] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e6e6eb] px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-[#141416]">
              Recovered Transactions
            </h2>
            <p className="text-xs text-[#757882]">
              Track gross receipts, deductible expenses, and verification status
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRecordOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#141416] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-[#2a2a30]"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            Record Recovery Transaction
          </button>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="recovered-tx-caption"
          className="overflow-x-auto"
        >
          <table className="min-w-[880px] w-full border-collapse text-left text-xs">
            <caption id="recovered-tx-caption" className="visually-hidden">
              Recovered funds transactions table
            </caption>
            <thead className="border-b border-[#e6e6eb] bg-[#f8f9fb] text-[#5c5f66]">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">Transaction ID</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Deal ID</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Recovery Source</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Gross Amount</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Recovery Expenses</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Net Amount</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Recovery Date</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Verification Status</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef0f3]">
              {transactions.map((tx) => (
                <tr key={tx.id} className="transition hover:bg-[#f8f9fb]">
                  <th scope="row" className="whitespace-nowrap px-4 py-3.5 font-mono font-medium text-[#141416]">
                    {tx.id}
                  </th>
                  <td className="whitespace-nowrap px-4 py-3.5 font-mono text-[#5c5f66]">
                    {tx.dealId}
                  </td>
                  <td className="px-4 py-3.5 text-[#141416]">
                    <p className="font-medium">{tx.source}</p>
                    <p className="mt-0.5 text-[11px] text-[#757882]">Ref: {tx.reference}</p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-right font-medium tabular-nums text-[#141416]">
                    {formatMoney(tx.grossAmount)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-right tabular-nums text-[#5c5f66]">
                    {formatMoney(Number(tx.expenses || 0) + Number(tx.trusteeFee || 0))}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold tabular-nums text-[#16794c]">
                    {formatMoney(tx.netAmount)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-[#5c5f66]">
                    {formatShortDate(tx.recoveryDate)}
                  </td>
                  <td className="px-4 py-3.5">
                    <RecoveryBadge status={tx.verificationStatus} size="xs" />
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-right">
                    {tx.verificationStatus === "pending_verification" ? (
                      <button
                        type="button"
                        onClick={() => setConfirmTx(tx)}
                        className="rounded-lg border border-[#ccebd8] bg-[#e8f6ee] px-2.5 py-1.5 text-xs font-medium text-[#16794c] hover:bg-[#d3f0df]"
                      >
                        Verify Receipt
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setSelectedDealId(tx.dealId)}
                        className="rounded-lg border border-[#d0d5dd] bg-white px-2.5 py-1.5 text-xs font-medium text-[#344054] hover:bg-[#f4f5f7]"
                      >
                        View Waterfall
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Distribution Breakdown (Waterfall Entitlements) */}
      <section className="rounded-xl border border-[#e6e6eb] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e6e6eb] px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-[#141416]">
              Investor Distribution Breakdown
            </h2>
            <p className="text-xs text-[#757882]">
              Illustrative waterfall entitlements calculated from verified & logged proceeds
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="waterfall-deal-select" className="text-xs text-[#5c5f66]">
              Deal:
            </label>
            <select
              id="waterfall-deal-select"
              value={selectedDealId}
              onChange={(e) => setSelectedDealId(e.target.value)}
              className="rounded-lg border border-[#d0d5dd] bg-white px-3 py-1.5 text-xs text-[#141416]"
            >
              {cases.map((c) => (
                <option key={c.id} value={c.dealId}>
                  {c.dealId} — {c.dealName}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Waterfall Tier Summary */}
        <div className="grid gap-3 border-b border-[#e6e6eb] bg-[#f8f9fb] px-5 py-3.5 text-xs sm:grid-cols-4">
          <div>
            <span className="text-[#757882]">1. Gross Recovery</span>
            <p className="mt-0.5 text-sm font-semibold tabular-nums text-[#141416]">
              {formatMoney(dealWaterfall.gross)}
            </p>
          </div>
          <div>
            <span className="text-[#757882]">2. Expenses & Fees</span>
            <p className="mt-0.5 text-sm font-semibold tabular-nums text-[#5c5f66]">
              −{formatMoney(dealWaterfall.expenses + dealWaterfall.trusteeFee)}
            </p>
          </div>
          <div>
            <span className="text-[#757882]">3. Interest Tier</span>
            <p className="mt-0.5 text-sm font-semibold tabular-nums text-[#141416]">
              {formatMoney(dealWaterfall.interestAllocation)}
            </p>
          </div>
          <div>
            <span className="text-[#757882]">4. Principal Tier</span>
            <p className="mt-0.5 text-sm font-semibold tabular-nums text-[#16794c]">
              {formatMoney(dealWaterfall.principalAllocation)}
            </p>
          </div>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="distribution-breakdown-caption"
          className="overflow-x-auto"
        >
          <table className="min-w-[680px] w-full border-collapse text-left text-xs">
            <caption id="distribution-breakdown-caption" className="visually-hidden">
              Investor ownership percentages and calculated recovery entitlements
            </caption>
            <thead className="border-b border-[#e6e6eb] bg-white text-[#5c5f66]">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">Investor Name</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Investment Amount</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Ownership %</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Interest Entitlement</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Principal Entitlement</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Total Calculated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef0f3]">
              {dealWaterfall.entitlements.map((inv) => (
                <tr key={inv.id} className="hover:bg-[#f8f9fb]">
                  <th scope="row" className="px-4 py-3 font-medium text-[#141416]">
                    {inv.name}
                    <span className="ml-2 font-mono text-[11px] font-normal text-[#757882]">
                      {inv.id}
                    </span>
                  </th>
                  <td className="px-4 py-3 text-right tabular-nums text-[#5c5f66]">
                    {formatMoney(inv.investedAmount)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-[#344054]">
                    {inv.ownershipPct.toFixed(2)}%
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-[#5c5f66]">
                    {formatMoney(inv.interestEntitlement, true)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-[#5c5f66]">
                    {formatMoney(inv.principalEntitlement, true)}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums text-[#141416]">
                    {formatMoney(inv.totalEntitlement, true)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Record Recovery Transaction Modal */}
      <RecoveryModal
        open={recordOpen}
        onClose={() => setRecordOpen(false)}
        title="Record Recovery Transaction"
        subtitle="New entries are logged as Pending Verification until treasury confirms bank receipt."
        footer={
          <>
            <button
              type="button"
              onClick={() => setRecordOpen(false)}
              className="rounded-lg border border-[#d0d5dd] bg-white px-4 py-2 text-xs font-medium text-[#344054]"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="record-recovery-tx-form"
              className="rounded-lg bg-[#141416] px-4 py-2 text-xs font-medium text-white hover:bg-[#2a2a30]"
            >
              Log Recovery Entry
            </button>
          </>
        }
      >
        <form
          id="record-recovery-tx-form"
          onSubmit={handleSubmitTransaction}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tx-deal" className="block text-xs font-medium text-[#344054]">
                Deal *
              </label>
              <select
                id="tx-deal"
                required
                value={form.dealId}
                onChange={(e) => setForm((p) => ({ ...p, dealId: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
              >
                {cases.map((c) => (
                  <option key={c.id} value={c.dealId}>
                    {c.dealId} — {c.dealName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="tx-source" className="block text-xs font-medium text-[#344054]">
                Recovery Source *
              </label>
              <select
                id="tx-source"
                value={form.source}
                onChange={(e) => setForm((p) => ({ ...p, source: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
              >
                <option value="Collateral Sale Proceeds">Collateral Sale Proceeds</option>
                <option value="Borrower Settlement Payment">Borrower Settlement Payment</option>
                <option value="Escrow Cash Sweep">Escrow Cash Sweep</option>
                <option value="Assigned Receivables Lockbox">Assigned Receivables Lockbox</option>
                <option value="Guarantor Recovery">Guarantor Recovery</option>
                <option value="Component Salvage Sale">Component Salvage Sale</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="tx-gross" className="block text-xs font-medium text-[#344054]">
                Gross Amount (USD) *
              </label>
              <input
                id="tx-gross"
                type="number"
                min="1"
                step="0.01"
                required
                value={form.grossAmount}
                onChange={(e) => setForm((p) => ({ ...p, grossAmount: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
              />
            </div>
            <div>
              <label htmlFor="tx-exp" className="block text-xs font-medium text-[#344054]">
                Legal / Recovery Expenses
              </label>
              <input
                id="tx-exp"
                type="number"
                min="0"
                step="0.01"
                value={form.expenses}
                onChange={(e) => setForm((p) => ({ ...p, expenses: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
              />
            </div>
            <div>
              <label htmlFor="tx-fee" className="block text-xs font-medium text-[#344054]">
                Trustee / Servicing Fee
              </label>
              <input
                id="tx-fee"
                type="number"
                min="0"
                step="0.01"
                value={form.trusteeFee}
                onChange={(e) => setForm((p) => ({ ...p, trusteeFee: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-[#e6e6eb] bg-[#f8f9fb] px-3.5 py-2.5 text-xs">
            <span className="text-[#5c5f66]">Estimated Net Recoverable Proceeds</span>
            <span className="text-sm font-semibold tabular-nums text-[#16794c]">
              {formatMoney(previewNet, true)}
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tx-date" className="block text-xs font-medium text-[#344054]">
                Recovery Date *
              </label>
              <input
                id="tx-date"
                type="date"
                required
                value={form.recoveryDate}
                onChange={(e) => setForm((p) => ({ ...p, recoveryDate: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
              />
            </div>
            <div>
              <label htmlFor="tx-ref" className="block text-xs font-medium text-[#344054]">
                Bank / Escrow Reference
              </label>
              <input
                id="tx-ref"
                type="text"
                placeholder="e.g., ESC-20261226-09"
                value={form.reference}
                onChange={(e) => setForm((p) => ({ ...p, reference: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="tx-notes" className="block text-xs font-medium text-[#344054]">
              Notes
            </label>
            <textarea
              id="tx-notes"
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
            />
          </div>

          <DocumentUploadField
            id="tx-docs"
            label="Proof of Receipt / Escrow Statement"
            documents={form.documents}
            onAddFiles={(files) =>
              setForm((p) => ({ ...p, documents: [...p.documents, ...files] }))
            }
            onRemove={(idx) =>
              setForm((p) => ({ ...p, documents: p.documents.filter((_, i) => i !== idx) }))
            }
          />
        </form>
      </RecoveryModal>

      <ConfirmDialog
        open={Boolean(confirmTx)}
        title="Verify recovery receipt (prototype)?"
        message={
          confirmTx
            ? `Mark ${confirmTx.id} (${formatMoney(confirmTx.grossAmount)} gross from ${confirmTx.source}) as Verified? Actual investor payouts remain separate pending treasury settlement.`
            : ""
        }
        confirmLabel="Confirm Verification"
        tone="green"
        onCancel={() => setConfirmTx(null)}
        onConfirm={() => {
          onVerifyTransaction(confirmTx.id);
          setConfirmTx(null);
        }}
      />
    </div>
  );
}
