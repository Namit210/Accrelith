"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { PaginationBar, RecoveryBadge, SortableTh } from "./RecoveryPrimitives";
import {
  RECOVERY_STATUS_OPTIONS,
  formatMoney,
  formatShortDate,
  matchesDurationBucket,
} from "./recoveryUtils";

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

export default function DefaultedDealsTab({ cases, onViewCase, highlightedDealId }) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [durationFilter, setDurationFilter] = useState("all");
  const [sortKey, setSortKey] = useState("daysOverdue");
  const [sortDir, setSortDir] = useState("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  function handleSort(key) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "dealId" || key === "dealName" ? "asc" : "desc");
    }
    setPage(1);
  }

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = cases.filter((c) => {
      if (statusFilter !== "all" && c.recoveryStatus !== statusFilter) return false;
      if (!matchesDurationBucket(c.daysOverdue, durationFilter)) return false;
      if (!q) return true;
      return [c.dealId, c.dealName, c.borrowerSpv, c.id, c.assignedOfficer].some((val) =>
        String(val ?? "")
          .toLowerCase()
          .includes(q)
      );
    });

    const factor = sortDir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      if (
        sortKey === "outstandingPrincipal" ||
        sortKey === "overdueAmount" ||
        sortKey === "daysOverdue"
      ) {
        return factor * (Number(a[sortKey]) - Number(b[sortKey]));
      }
      return factor * collator.compare(String(a[sortKey] ?? ""), String(b[sortKey] ?? ""));
    });
  }, [cases, search, statusFilter, durationFilter, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRows = filteredAndSorted.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="rounded-xl border border-[#e6e6eb] bg-white">
      {/* Toolbar */}
      <search className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e6e6eb] px-4 py-3.5">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative w-full max-w-xs">
            <label htmlFor="defaulted-deals-search" className="visually-hidden">
              Search defaulted deals
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#757882]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <input
              id="defaulted-deals-search"
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search deal ID, name, borrower..."
              className="w-full rounded-lg border border-[#d0d5dd] bg-white py-2 pl-9 pr-3 text-xs text-[#141416] placeholder:text-[#757882]"
            />
          </div>

          <div>
            <label htmlFor="defaulted-status-filter" className="visually-hidden">
              Filter by recovery status
            </label>
            <select
              id="defaulted-status-filter"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#344054]"
            >
              <option value="all">All statuses</option>
              {RECOVERY_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="defaulted-duration-filter" className="visually-hidden">
              Filter by default duration
            </label>
            <select
              id="defaulted-duration-filter"
              value={durationFilter}
              onChange={(e) => {
                setDurationFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#344054]"
            >
              <option value="all">All durations</option>
              <option value="under_30">&lt; 30 days</option>
              <option value="30_90">30–90 days</option>
              <option value="91_180">91–180 days</option>
              <option value="over_180">&gt; 180 days</option>
            </select>
          </div>
        </div>

        <span className="text-xs text-[#5c5f66] tabular-nums">
          {filteredAndSorted.length} defaulted loan
          {filteredAndSorted.length === 1 ? "" : "s"}
        </span>
      </search>

      {/* Accessible Live Region for Sort Announcements */}
      <div role="status" aria-live="polite" className="visually-hidden">
        Sorted by {sortKey}, {sortDir === "asc" ? "ascending" : "descending"},{" "}
        {filteredAndSorted.length} rows
      </div>

      {/* Table */}
      <div
        tabIndex={0}
        role="region"
        aria-labelledby="defaulted-deals-caption"
        className="overflow-x-auto"
      >
        <table className="min-w-[920px] w-full border-collapse text-left text-xs">
          <caption id="defaulted-deals-caption" className="visually-hidden">
            Defaulted deals and recovery status table
          </caption>
          <thead className="border-b border-[#e6e6eb] bg-[#f8f9fb]">
            <tr>
              <SortableTh
                label="Deal ID"
                sortKey="dealId"
                activeSortKey={sortKey}
                sortDir={sortDir}
                onSort={handleSort}
              />
              <SortableTh
                label="Deal Name"
                sortKey="dealName"
                activeSortKey={sortKey}
                sortDir={sortDir}
                onSort={handleSort}
              />
              <th scope="col" className="px-3.5 py-2.5 font-medium text-[#5c5f66]">
                Borrower / SPV
              </th>
              <SortableTh
                label="Outstanding Principal"
                sortKey="outstandingPrincipal"
                activeSortKey={sortKey}
                sortDir={sortDir}
                onSort={handleSort}
                align="right"
              />
              <SortableTh
                label="Overdue Amount"
                sortKey="overdueAmount"
                activeSortKey={sortKey}
                sortDir={sortDir}
                onSort={handleSort}
                align="right"
              />
              <SortableTh
                label="Days Overdue"
                sortKey="daysOverdue"
                activeSortKey={sortKey}
                sortDir={sortDir}
                onSort={handleSort}
                align="right"
              />
              <SortableTh
                label="Default Date"
                sortKey="defaultDate"
                activeSortKey={sortKey}
                sortDir={sortDir}
                onSort={handleSort}
              />
              <th scope="col" className="px-3.5 py-2.5 font-medium text-[#5c5f66]">
                Recovery Status
              </th>
              <th scope="col" className="px-3.5 py-2.5 text-right font-medium text-[#5c5f66]">
                Action
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eef0f3]">
            {pagedRows.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-10 text-center text-xs text-[#5c5f66]">
                  No defaulted deals match the selected filters.
                </td>
              </tr>
            ) : (
              pagedRows.map((row) => {
                const isHighlighted = highlightedDealId === row.dealId;
                return (
                  <tr
                    key={row.id}
                    className={`transition hover:bg-[#f8f9fb] ${
                      isHighlighted ? "bg-[#fff8f7]" : "bg-white"
                    }`}
                  >
                    <th scope="row" className="whitespace-nowrap px-3.5 py-3.5 font-mono font-medium text-[#141416]">
                      {row.dealId}
                    </th>
                    <td className="px-3.5 py-3.5 font-medium text-[#141416]">
                      {row.dealName}
                    </td>
                    <td className="px-3.5 py-3.5 text-[#5c5f66]">
                      {row.borrowerSpv}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3.5 text-right font-medium tabular-nums text-[#141416]">
                      {formatMoney(row.outstandingPrincipal)}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3.5 text-right font-medium tabular-nums text-[#b42318]">
                      {formatMoney(row.overdueAmount)}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3.5 text-right font-semibold tabular-nums text-[#b42318]">
                      {row.daysOverdue}d
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3.5 text-[#5c5f66]">
                      {formatShortDate(row.defaultDate)}
                    </td>
                    <td className="px-3.5 py-3.5">
                      <RecoveryBadge status={row.recoveryStatus} size="xs" />
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => onViewCase(row)}
                        className="rounded-lg border border-[#d0d5dd] bg-white px-3 py-1.5 text-xs font-medium text-[#141416] transition hover:bg-[#f4f5f7]"
                      >
                        View Case
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <PaginationBar
        page={safePage}
        pageSize={pageSize}
        totalItems={filteredAndSorted.length}
        onPageChange={setPage}
        onPageSizeChange={(next) => {
          setPageSize(next);
          setPage(1);
        }}
      />
    </div>
  );
}
