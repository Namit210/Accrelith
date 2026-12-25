"use client";

import { useMemo, useState } from "react";
import {
  LifecycleStatuses,
  RepaymentModal,
  StatusBadge,
} from "./RepaymentPrimitives";
import {
  downloadCsvFile,
  formatMoney,
  openPrintableReport,
} from "./repaymentUtils";

export default function RepaymentHistoryTab({ history, onExportNotice }) {
  const [search, setSearch] = useState("");
  const [dealFilter, setDealFilter] = useState("all");
  const [verStatusFilter, setVerStatusFilter] = useState("all");
  const [distStatusFilter, setDistStatusFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [selectedTx, setSelectedTx] = useState(null);

  const deals = useMemo(
    () => Array.from(new Set(history.map((h) => h.dealId))).sort(),
    [history]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return history.filter((row) => {
      if (dealFilter !== "all" && row.dealId !== dealFilter) return false;
      if (verStatusFilter !== "all" && row.verificationStatus !== verStatusFilter) return false;
      if (distStatusFilter !== "all" && row.distributionStatus !== distStatusFilter) return false;
      if (dateFrom && row.repaymentDate < dateFrom) return false;
      if (dateTo && row.repaymentDate > dateTo) return false;
      if (!q) return true;
      return [
        row.transactionId,
        row.dealId,
        row.borrowerName,
        row.transactionRef,
      ].some((v) => String(v ?? "").toLowerCase().includes(q));
    });
  }, [history, search, dealFilter, verStatusFilter, distStatusFilter, dateFrom, dateTo]);

  function handleExportCsv() {
    const headers = [
      "Transaction ID",
      "Deal ID",
      "Borrower",
      "Repayment Date",
      "Expected Amount",
      "Actual Amount",
      "Principal",
      "Interest",
      "Verification Status",
      "Investor Distribution Status",
      "Transaction Reference",
    ];
    const rows = filtered.map((r) => [
      r.transactionId,
      r.dealId,
      r.borrowerName,
      r.repaymentDate,
      r.expectedAmount,
      r.actualAmount,
      r.principal,
      r.interest,
      r.verificationStatus,
      r.distributionStatus,
      r.transactionRef,
    ]);
    downloadCsvFile("accrelith_repayment_history.csv", headers, rows);
    onExportNotice("CSV exported", `Downloaded ${filtered.length} historical transactions.`);
  }

  function handleExportPdf() {
    const headers = [
      "Transaction ID",
      "Deal ID",
      "Borrower",
      "Date",
      "Expected",
      "Actual",
      "Principal",
      "Interest",
      "Verification",
      "Distribution",
      "Reference",
    ];
    const rows = filtered.map((r) => [
      r.transactionId,
      r.dealId,
      r.borrowerName,
      r.repaymentDate,
      formatMoney(r.expectedAmount, true),
      formatMoney(r.actualAmount, true),
      formatMoney(r.principal, true),
      formatMoney(r.interest, true),
      r.verificationStatus,
      r.distributionStatus,
      r.transactionRef,
    ]);
    const opened = openPrintableReport(
      "Accrelith Repayment History Ledger",
      `Filtered records: ${filtered.length}`,
      headers,
      rows
    );
    if (opened) {
      onExportNotice("PDF view opened", "Use your browser Print dialog to save as PDF.");
    } else {
      onExportNotice(
        "Pop-up blocked",
        "Allow pop-ups for this site to open the printable PDF report.",
        "warning"
      );
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-3xl border border-[#ececf1] bg-white p-5 shadow-[0_6px_20px_rgba(20,20,22,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#141416]">
              Repayment History &amp; Audit Ledger
            </h2>
            <p className="mt-0.5 text-xs text-[#5c5f66]">
              Click any transaction row to inspect its full lifecycle and event audit trail
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="rounded-full border border-[#e2e2ea] bg-white px-4 py-2 text-xs font-medium text-[#141416] hover:bg-[#f7f5fc]"
            >
              Export CSV
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              className="rounded-full bg-[#141416] px-4 py-2 text-xs font-medium text-white hover:bg-[#2a2a30]"
            >
              Export PDF
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <div className="w-full sm:w-56">
            <label htmlFor="hist-search" className="mb-1 block text-[11px] font-medium text-[#5c5f66]">
              Search
            </label>
            <input
              id="hist-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tx ID, deal, borrower, ref..."
              className="w-full rounded-full border border-[#e2e2ea] bg-[#faf9fd] px-4 py-2 text-xs text-[#141416]"
            />
          </div>
          <div>
            <label htmlFor="hist-deal" className="mb-1 block text-[11px] font-medium text-[#5c5f66]">
              Deal
            </label>
            <select
              id="hist-deal"
              value={dealFilter}
              onChange={(e) => setDealFilter(e.target.value)}
              className="rounded-full border border-[#e2e2ea] bg-white px-3.5 py-2 text-xs text-[#141416]"
            >
              <option value="all">All deals</option>
              {deals.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="hist-ver" className="mb-1 block text-[11px] font-medium text-[#5c5f66]">
              Verification
            </label>
            <select
              id="hist-ver"
              value={verStatusFilter}
              onChange={(e) => setVerStatusFilter(e.target.value)}
              className="rounded-full border border-[#e2e2ea] bg-white px-3.5 py-2 text-xs text-[#141416]"
            >
              <option value="all">All</option>
              <option value="pending">Pending</option>
              <option value="verified">Verified</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>
          <div>
            <label htmlFor="hist-dist" className="mb-1 block text-[11px] font-medium text-[#5c5f66]">
              Distribution
            </label>
            <select
              id="hist-dist"
              value={distStatusFilter}
              onChange={(e) => setDistStatusFilter(e.target.value)}
              className="rounded-full border border-[#e2e2ea] bg-white px-3.5 py-2 text-xs text-[#141416]"
            >
              <option value="all">All</option>
              <option value="not_started">Not Started</option>
              <option value="pending">Pending</option>
              <option value="processing">Processing</option>
              <option value="completed">Completed</option>
            </select>
          </div>
          <div>
            <label htmlFor="hist-from" className="mb-1 block text-[11px] font-medium text-[#5c5f66]">
              From
            </label>
            <input
              id="hist-from"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="rounded-full border border-[#e2e2ea] bg-white px-3 py-2 text-xs text-[#141416]"
            />
          </div>
          <div>
            <label htmlFor="hist-to" className="mb-1 block text-[11px] font-medium text-[#5c5f66]">
              To
            </label>
            <input
              id="hist-to"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="rounded-full border border-[#e2e2ea] bg-white px-3 py-2 text-xs text-[#141416]"
            />
          </div>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="repayment-history-caption"
          className="mt-5 overflow-x-auto"
        >
          <table className="min-w-[1120px] w-full border-collapse text-left text-xs">
            <caption id="repayment-history-caption" className="visually-hidden">
              Historical repayment transactions and distribution ledger
            </caption>
            <thead>
              <tr className="border-b border-[#ececf1] bg-[#faf9fd] text-[#5c5f66]">
                <th scope="col" className="px-3 py-2.5 font-medium">Transaction ID</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Deal ID</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Borrower</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Date</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Expected</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Actual</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Principal</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Interest</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Verification</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Distribution</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Reference</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1f3f4]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-4 py-10 text-center text-sm text-[#757882]">
                    No transactions match your filters.
                  </td>
                </tr>
              ) : (
                filtered.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() => setSelectedTx(row)}
                    className="cursor-pointer transition hover:bg-[#f9f7ff]"
                  >
                    <th scope="row" className="whitespace-nowrap px-3 py-3.5 font-mono font-medium text-[#141416]">
                      {row.transactionId}
                    </th>
                    <td className="whitespace-nowrap px-3 py-3.5 font-mono font-medium text-[#4b29d6]">
                      {row.dealId}
                    </td>
                    <td className="px-3 py-3.5 font-medium text-[#141416]">
                      {row.borrowerName}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-[#5c5f66] tabular-nums">
                      {row.repaymentDate}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-right text-[#444746] tabular-nums">
                      {formatMoney(row.expectedAmount, true)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-right font-semibold text-[#16794c] tabular-nums">
                      {formatMoney(row.actualAmount, true)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-right text-[#444746] tabular-nums">
                      {formatMoney(row.principal, true)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-right text-[#444746] tabular-nums">
                      {formatMoney(row.interest, true)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5">
                      <StatusBadge status={row.verificationStatus} size="xs" />
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5">
                      <StatusBadge status={row.distributionStatus} size="xs" />
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 font-mono text-[11px] text-[#5c5f66]">
                      {row.transactionRef}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Transaction History & Audit Trail Modal */}
      <RepaymentModal
        open={Boolean(selectedTx)}
        title={selectedTx ? `Audit Trail — ${selectedTx.transactionId}` : ""}
        subtitle={selectedTx ? `${selectedTx.dealId} • ${selectedTx.borrowerName} • ${selectedTx.paymentMethod}` : ""}
        onClose={() => setSelectedTx(null)}
        footer={
          <button
            type="button"
            onClick={() => setSelectedTx(null)}
            className="rounded-full border border-[#e2e2ea] bg-white px-4 py-2 text-xs font-medium text-[#444746] hover:bg-[#f7f5fc]"
          >
            Close
          </button>
        }
      >
        {selectedTx && (
          <div className="space-y-5 text-xs">
            <LifecycleStatuses
              borrowerStatus={selectedTx.borrowerPaymentStatus}
              allocationStatus={selectedTx.allocationStatus}
              payoutStatus={selectedTx.distributionStatus}
            />

            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-[#ececf1] p-3">
                <dt className="text-[#757882]">Expected</dt>
                <dd className="mt-0.5 font-semibold text-[#141416] tabular-nums">
                  {formatMoney(selectedTx.expectedAmount, true)}
                </dd>
              </div>
              <div className="rounded-xl border border-[#ececf1] p-3">
                <dt className="text-[#757882]">Actual</dt>
                <dd className="mt-0.5 font-semibold text-[#16794c] tabular-nums">
                  {formatMoney(selectedTx.actualAmount, true)}
                </dd>
              </div>
              <div className="rounded-xl border border-[#ececf1] p-3">
                <dt className="text-[#757882]">Principal / Interest</dt>
                <dd className="mt-0.5 font-medium text-[#141416] tabular-nums">
                  {formatMoney(selectedTx.principal)} / {formatMoney(selectedTx.interest)}
                </dd>
              </div>
              <div className="rounded-xl border border-[#ececf1] p-3">
                <dt className="text-[#757882]">Bank Reference</dt>
                <dd className="mt-0.5 font-mono font-medium text-[#141416]">
                  {selectedTx.transactionRef}
                </dd>
              </div>
            </dl>

            <div>
              <h3 className="font-semibold text-[#141416]">Chronological Audit Trail</h3>
              <ol className="mt-3 space-y-3 border-l-2 border-[#e6e1fa] pl-4">
                {selectedTx.auditTrail.map((entry, idx) => (
                  <li key={`${entry.ts}-${idx}`} className="relative">
                    <span
                      aria-hidden="true"
                      className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#623cea]"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[#141416]">{entry.actor}</span>
                      <span className="font-mono text-[11px] text-[#757882] tabular-nums">
                        {entry.ts}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[#444746]">{entry.event}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </RepaymentModal>
    </div>
  );
}
