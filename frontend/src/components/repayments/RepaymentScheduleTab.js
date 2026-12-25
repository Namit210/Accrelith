"use client";

import { useMemo, useState } from "react";
import {
  LifecycleStatuses,
  PaginationControls,
  RepaymentModal,
  SortableHeader,
  StatusBadge,
} from "./RepaymentPrimitives";
import { formatMoney, getOutstandingAmount } from "./repaymentUtils";

const SCHEDULE_STATUS_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "upcoming", label: "Upcoming" },
  { value: "due_today", label: "Due Today" },
  { value: "paid", label: "Paid" },
  { value: "partially_paid", label: "Partially Paid" },
  { value: "overdue", label: "Overdue" },
  { value: "under_verification", label: "Under Verification" },
];

export default function RepaymentScheduleTab({
  schedule,
  onNavigateTab,
  onOpenRecovery,
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortKey, setSortKey] = useState("dueDate");
  const [sortDir, setSortDir] = useState("asc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);
  const [selectedRow, setSelectedRow] = useState(null);
  const [sortAnnouncement, setSortAnnouncement] = useState("");

  function handleSort(key) {
    let nextDir = "asc";
    if (sortKey === key) {
      nextDir = sortDir === "asc" ? "desc" : "asc";
    }
    setSortKey(key);
    setSortDir(nextDir);
    setPage(1);
    setSortAnnouncement(`Sorted by ${key}, ${nextDir === "asc" ? "ascending" : "descending"}`);
  }

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = schedule.filter((row) => {
      if (statusFilter !== "all" && row.paymentStatus !== statusFilter) return false;
      if (dateFrom && row.dueDate < dateFrom) return false;
      if (dateTo && row.dueDate > dateTo) return false;
      if (!q) return true;
      return [row.dealId, row.borrowerName, row.dealTitle, row.bankRef].some((v) =>
        String(v ?? "").toLowerCase().includes(q)
      );
    });

    const factor = sortDir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortKey === "dueDate") return factor * a.dueDate.localeCompare(b.dueDate);
      if (sortKey === "expectedAmount") return factor * (a.expectedAmount - b.expectedAmount);
      if (sortKey === "receivedAmount") return factor * (a.receivedAmount - b.receivedAmount);
      if (sortKey === "outstandingAmount") {
        return factor * (getOutstandingAmount(a) - getOutstandingAmount(b));
      }
      if (sortKey === "loanAmount") return factor * (a.loanAmount - b.loanAmount);
      return 0;
    });
  }, [schedule, search, statusFilter, dateFrom, dateTo, sortKey, sortDir]);

  const pagedRows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [filteredRows, page, pageSize]);

  return (
    <div className="space-y-5">
      <div className="rounded-3xl border border-[#ececf1] bg-white p-5 shadow-[0_6px_20px_rgba(20,20,22,0.03)]">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-1 flex-wrap items-end gap-3">
            <div className="w-full sm:w-64">
              <label
                htmlFor="sched-search"
                className="mb-1 block text-[11px] font-medium text-[#5c5f66]"
              >
                Search borrower or Deal ID
              </label>
              <input
                id="sched-search"
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="e.g. ACC-0051 or Piedmont"
                className="w-full rounded-full border border-[#e2e2ea] bg-[#faf9fd] px-4 py-2 text-xs text-[#141416] placeholder:text-[#8c9099]"
              />
            </div>

            <div>
              <label
                htmlFor="sched-status"
                className="mb-1 block text-[11px] font-medium text-[#5c5f66]"
              >
                Repayment status
              </label>
              <select
                id="sched-status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded-full border border-[#e2e2ea] bg-white px-4 py-2 text-xs text-[#141416]"
              >
                {SCHEDULE_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="sched-from"
                className="mb-1 block text-[11px] font-medium text-[#5c5f66]"
              >
                Due date from
              </label>
              <input
                id="sched-from"
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(1);
                }}
                className="rounded-full border border-[#e2e2ea] bg-white px-3.5 py-2 text-xs text-[#141416]"
              />
            </div>

            <div>
              <label
                htmlFor="sched-to"
                className="mb-1 block text-[11px] font-medium text-[#5c5f66]"
              >
                Due date to
              </label>
              <input
                id="sched-to"
                type="date"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setPage(1);
                }}
                className="rounded-full border border-[#e2e2ea] bg-white px-3.5 py-2 text-xs text-[#141416]"
              />
            </div>

            {(search || statusFilter !== "all" || dateFrom || dateTo) && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("all");
                  setDateFrom("");
                  setDateTo("");
                  setPage(1);
                }}
                className="rounded-full border border-[#e2e2ea] px-3.5 py-2 text-xs font-medium text-[#5c5f66] hover:bg-[#f7f5fc] hover:text-[#141416]"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        <p role="status" className="visually-hidden">
          {sortAnnouncement}
        </p>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="repayment-schedule-caption"
          className="mt-5 overflow-x-auto"
        >
          <table className="min-w-[980px] w-full border-collapse text-left text-xs">
            <caption id="repayment-schedule-caption" className="visually-hidden">
              Borrower repayment schedule across active deals
            </caption>
            <thead>
              <tr className="border-b border-[#ececf1] bg-[#faf9fd] text-[#5c5f66]">
                <th scope="col" className="px-3 py-2.5 font-medium">Deal ID</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Borrower Name</th>
                <SortableHeader
                  label="Loan Amount"
                  sortKey="loanAmount"
                  activeSortKey={sortKey}
                  sortDir={sortDir}
                  onSort={handleSort}
                  align="right"
                />
                <th scope="col" className="px-3 py-2.5 font-medium">Installment</th>
                <SortableHeader
                  label="Due Date"
                  sortKey="dueDate"
                  activeSortKey={sortKey}
                  sortDir={sortDir}
                  onSort={handleSort}
                />
                <SortableHeader
                  label="Expected"
                  sortKey="expectedAmount"
                  activeSortKey={sortKey}
                  sortDir={sortDir}
                  onSort={handleSort}
                  align="right"
                />
                <SortableHeader
                  label="Received"
                  sortKey="receivedAmount"
                  activeSortKey={sortKey}
                  sortDir={sortDir}
                  onSort={handleSort}
                  align="right"
                />
                <SortableHeader
                  label="Outstanding"
                  sortKey="outstandingAmount"
                  activeSortKey={sortKey}
                  sortDir={sortDir}
                  onSort={handleSort}
                  align="right"
                />
                <th scope="col" className="px-3 py-2.5 font-medium">Repayment Status</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1f3f4]">
              {pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-sm text-[#757882]">
                    No scheduled installments match your current filters.
                  </td>
                </tr>
              ) : (
                pagedRows.map((row) => {
                  const outstanding = getOutstandingAmount(row);
                  return (
                    <tr
                      key={row.id}
                      onClick={() => setSelectedRow(row)}
                      className="cursor-pointer transition hover:bg-[#f9f7ff]"
                    >
                      <th scope="row" className="whitespace-nowrap px-3 py-3.5 font-mono font-medium text-[#4b29d6]">
                        {row.dealId}
                      </th>
                      <td className="px-3 py-3.5">
                        <p className="font-medium text-[#141416]">{row.borrowerName}</p>
                        <p className="max-w-[200px] truncate text-[11px] text-[#757882]">
                          {row.dealTitle}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-right text-[#444746] tabular-nums">
                        {formatMoney(row.loanAmount)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-[#5c5f66] tabular-nums">
                        #{row.installmentNumber}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-[#444746] tabular-nums">
                        {row.dueDate}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-right font-medium text-[#141416] tabular-nums">
                        {formatMoney(row.expectedAmount)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-right font-medium text-[#16794c] tabular-nums">
                        {formatMoney(row.receivedAmount)}
                      </td>
                      <td
                        className={`whitespace-nowrap px-3 py-3.5 text-right font-medium tabular-nums ${
                          outstanding > 0 && row.paymentStatus === "overdue"
                            ? "text-[#c5221f]"
                            : outstanding > 0
                              ? "text-[#b45309]"
                              : "text-[#757882]"
                        }`}
                      >
                        {formatMoney(outstanding)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5">
                        <StatusBadge status={row.paymentStatus} size="xs" />
                      </td>
                      <td
                        className="whitespace-nowrap px-3 py-3.5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedRow(row)}
                          className="rounded-full border border-[#e2e2ea] bg-white px-3 py-1 text-[11px] font-medium text-[#444746] hover:border-[#cfc6f7] hover:bg-[#f2ecff] hover:text-[#4b29d6]"
                        >
                          View details
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <PaginationControls
          page={page}
          pageSize={pageSize}
          totalItems={filteredRows.length}
          onPageChange={setPage}
          onPageSizeChange={(sz) => {
            setPageSize(sz);
            setPage(1);
          }}
        />
      </div>

      {/* Detailed Repayment Modal */}
      <RepaymentModal
        open={Boolean(selectedRow)}
        title={selectedRow ? `${selectedRow.dealId} — Installment #${selectedRow.installmentNumber}` : ""}
        subtitle={selectedRow ? `${selectedRow.borrowerName} • ${selectedRow.dealTitle}` : ""}
        onClose={() => setSelectedRow(null)}
        footer={
          selectedRow && (
            <>
              {selectedRow.paymentStatus === "under_verification" && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedRow(null);
                    onNavigateTab("verification");
                  }}
                  className="rounded-full bg-[#141416] px-4 py-2 text-xs font-medium text-white hover:bg-[#2a2a30]"
                >
                  Open Payment Verification
                </button>
              )}
              {selectedRow.paymentStatus === "partially_paid" && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedRow(null);
                    onNavigateTab("partials");
                  }}
                  className="rounded-full bg-[#141416] px-4 py-2 text-xs font-medium text-white hover:bg-[#2a2a30]"
                >
                  Manage Partial Repayment
                </button>
              )}
              {selectedRow.paymentStatus === "overdue" && (
                <button
                  type="button"
                  onClick={() => {
                    const dealId = selectedRow.dealId;
                    setSelectedRow(null);
                    onOpenRecovery(dealId);
                  }}
                  className="rounded-full border border-[#f0a8a2] bg-[#fce8e6] px-4 py-2 text-xs font-medium text-[#b31b18] hover:bg-[#f9d5d2]"
                >
                  Default Management &amp; Recovery →
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedRow(null)}
                className="rounded-full border border-[#e2e2ea] bg-white px-4 py-2 text-xs font-medium text-[#444746] hover:bg-[#f7f5fc]"
              >
                Close
              </button>
            </>
          )
        }
      >
        {selectedRow && (
          <div className="space-y-5 text-xs">
            <LifecycleStatuses
              borrowerStatus={selectedRow.paymentStatus}
              allocationStatus={selectedRow.allocationStatus}
              payoutStatus={selectedRow.payoutStatus}
            />

            {selectedRow.paymentStatus === "overdue" && (
              <div className="rounded-2xl border border-[#f8ccc8] bg-[#fef4f3] px-4 py-3 text-[#991b1b]">
                <p className="font-semibold">
                  Overdue by {selectedRow.daysPastDue} days — Grace period ({selectedRow.gracePeriodDays} days) expired.
                </p>
                <p className="mt-0.5">
                  Do not execute recovery actions in Repayment Management. Use the Default
                  Management &amp; Recovery module for collections, notices, or restructuring.
                </p>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-[#ececf1] p-3.5">
                <p className="text-[11px] text-[#757882]">Expected Amount</p>
                <p className="mt-1 text-lg font-semibold text-[#141416] tabular-nums">
                  {formatMoney(selectedRow.expectedAmount, true)}
                </p>
              </div>
              <div className="rounded-2xl border border-[#ececf1] p-3.5">
                <p className="text-[11px] text-[#757882]">Received Amount</p>
                <p className="mt-1 text-lg font-semibold text-[#16794c] tabular-nums">
                  {formatMoney(selectedRow.receivedAmount, true)}
                </p>
              </div>
              <div className="rounded-2xl border border-[#ececf1] p-3.5">
                <p className="text-[11px] text-[#757882]">Outstanding Balance</p>
                <p className="mt-1 text-lg font-semibold text-[#b45309] tabular-nums">
                  {formatMoney(getOutstandingAmount(selectedRow), true)}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-4">
              <p className="font-semibold text-[#141416]">Contractual Component Breakdown</p>
              <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <dt className="text-[#757882]">Principal</dt>
                  <dd className="mt-0.5 font-medium text-[#141416] tabular-nums">
                    {formatMoney(selectedRow.principalComponent, true)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#757882]">Interest</dt>
                  <dd className="mt-0.5 font-medium text-[#141416] tabular-nums">
                    {formatMoney(selectedRow.interestComponent, true)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#757882]">Servicing Fees</dt>
                  <dd className="mt-0.5 font-medium text-[#141416] tabular-nums">
                    {formatMoney(selectedRow.feesComponent, true)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#757882]">Other Deductions</dt>
                  <dd className="mt-0.5 font-medium text-[#141416] tabular-nums">
                    {formatMoney(selectedRow.deductionsComponent, true)}
                  </dd>
                </div>
              </dl>
            </div>

            <dl className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[#ececf1] p-3">
                <dt className="text-[#757882]">Payment Channel</dt>
                <dd className="mt-0.5 font-medium text-[#141416]">{selectedRow.paymentMethod}</dd>
              </div>
              <div className="rounded-xl border border-[#ececf1] p-3">
                <dt className="text-[#757882]">Bank Reference</dt>
                <dd className="mt-0.5 font-mono font-medium text-[#141416]">{selectedRow.bankRef}</dd>
              </div>
              <div className="rounded-xl border border-[#ececf1] p-3">
                <dt className="text-[#757882]">Due Date / Grace Period</dt>
                <dd className="mt-0.5 font-medium text-[#141416]">
                  {selectedRow.dueDate} ({selectedRow.gracePeriodDays}-day grace)
                </dd>
              </div>
              <div className="rounded-xl border border-[#ececf1] p-3">
                <dt className="text-[#757882]">Original Loan Amount</dt>
                <dd className="mt-0.5 font-medium text-[#141416] tabular-nums">
                  {formatMoney(selectedRow.loanAmount)}
                </dd>
              </div>
            </dl>

            <div className="rounded-xl border border-[#ececf1] p-3.5">
              <p className="text-[#757882]">Operational Notes</p>
              <p className="mt-1 text-[#141416]">{selectedRow.notes}</p>
            </div>
          </div>
        )}
      </RepaymentModal>
    </div>
  );
}
