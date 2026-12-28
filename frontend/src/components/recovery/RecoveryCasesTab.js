"use client";

import { useMemo, useState } from "react";
import { Search, UserCheck } from "lucide-react";
import { PaginationBar, RecoveryBadge } from "./RecoveryPrimitives";
import { RECOVERY_STATUS_OPTIONS, formatShortDate } from "./recoveryUtils";

export default function RecoveryCasesTab({
  cases,
  officers,
  onViewCase,
  onOpenUpdateStatus,
  onOpenAssignOfficer,
}) {
  const [search, setSearch] = useState("");
  const [officerFilter, setOfficerFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const activeCases = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cases
      .filter((c) => c.recoveryStatus !== "recovered" && c.recoveryStatus !== "written_off")
      .filter((c) => {
        if (officerFilter !== "all" && c.assignedOfficer !== officerFilter) return false;
        if (statusFilter !== "all" && c.recoveryStatus !== statusFilter) return false;
        if (!q) return true;
        return [
          c.id,
          c.dealId,
          c.borrowerSpv,
          c.selectedStrategy,
          c.assignedOfficer,
          c.nextAction,
        ].some((v) => String(v ?? "").toLowerCase().includes(q));
      });
  }, [cases, search, officerFilter, statusFilter]);

  const safePage = Math.min(page, Math.max(1, Math.ceil(activeCases.length / pageSize)));
  const pagedRows = activeCases.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="rounded-xl border border-[#e6e6eb] bg-white">
      <search className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e6e6eb] px-4 py-3.5">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative w-full max-w-xs">
            <label htmlFor="recovery-cases-search" className="visually-hidden">
              Search active recovery cases
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#757882]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <input
              id="recovery-cases-search"
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search case ID, borrower, strategy..."
              className="w-full rounded-lg border border-[#d0d5dd] bg-white py-2 pl-9 pr-3 text-xs text-[#141416] placeholder:text-[#757882]"
            />
          </div>

          <select
            aria-label="Filter by assigned officer"
            value={officerFilter}
            onChange={(e) => {
              setOfficerFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#344054]"
          >
            <option value="all">All officers</option>
            {officers.map((off) => (
              <option key={off.id} value={off.name}>
                {off.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by recovery status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#344054]"
          >
            <option value="all">All active statuses</option>
            {RECOVERY_STATUS_OPTIONS.filter(
              (o) => o.value !== "recovered" && o.value !== "written_off"
            ).map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <span className="text-xs text-[#5c5f66] tabular-nums">
          {activeCases.length} active case{activeCases.length === 1 ? "" : "s"}
        </span>
      </search>

      <div
        tabIndex={0}
        role="region"
        aria-labelledby="recovery-cases-caption"
        className="overflow-x-auto"
      >
        <table className="min-w-[960px] w-full border-collapse text-left text-xs">
          <caption id="recovery-cases-caption" className="visually-hidden">
            Active recovery cases management table
          </caption>
          <thead className="border-b border-[#e6e6eb] bg-[#f8f9fb] text-[#5c5f66]">
            <tr>
              <th scope="col" className="px-3.5 py-2.5 font-medium">Case ID</th>
              <th scope="col" className="px-3.5 py-2.5 font-medium">Deal ID</th>
              <th scope="col" className="px-3.5 py-2.5 font-medium">Borrower</th>
              <th scope="col" className="px-3.5 py-2.5 font-medium">Recovery Strategy</th>
              <th scope="col" className="px-3.5 py-2.5 font-medium">Assigned Officer</th>
              <th scope="col" className="px-3.5 py-2.5 font-medium">Recovery Status</th>
              <th scope="col" className="px-3.5 py-2.5 font-medium">Last Updated</th>
              <th scope="col" className="px-3.5 py-2.5 font-medium">Next Action</th>
              <th scope="col" className="px-3.5 py-2.5 text-right font-medium">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eef0f3]">
            {pagedRows.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-10 text-center text-xs text-[#5c5f66]">
                  No active recovery cases match the current filters.
                </td>
              </tr>
            ) : (
              pagedRows.map((row) => (
                <tr key={row.id} className="align-top transition hover:bg-[#f8f9fb]">
                  <th scope="row" className="whitespace-nowrap px-3.5 py-3.5 font-mono font-medium text-[#141416]">
                    {row.id}
                  </th>
                  <td className="whitespace-nowrap px-3.5 py-3.5 font-mono text-[#5c5f66]">
                    {row.dealId}
                  </td>
                  <td className="px-3.5 py-3.5 text-[#141416]">{row.borrowerSpv}</td>
                  <td className="px-3.5 py-3.5 text-[#344054]">{row.selectedStrategy}</td>
                  <td className="whitespace-nowrap px-3.5 py-3.5">
                    <button
                      type="button"
                      onClick={() => onOpenAssignOfficer(row)}
                      className="inline-flex items-center gap-1.5 text-left text-xs font-medium text-[#344054] hover:text-[#141416] hover:underline"
                    >
                      <UserCheck className="h-3.5 w-3.5 text-[#757882]" strokeWidth={1.75} aria-hidden="true" />
                      {row.assignedOfficer}
                    </button>
                  </td>
                  <td className="px-3.5 py-3.5">
                    <RecoveryBadge status={row.recoveryStatus} size="xs" />
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-3.5 text-[#5c5f66]">
                    {formatShortDate(row.lastUpdated)}
                  </td>
                  <td className="max-w-[220px] px-3.5 py-3.5 text-[#5c5f66]">
                    <p className="line-clamp-2">{row.nextAction}</p>
                    <p className="mt-0.5 text-[11px] text-[#757882]">
                      Due {formatShortDate(row.targetActionDate)}
                    </p>
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onViewCase(row)}
                        className="rounded-lg border border-[#d0d5dd] bg-white px-2.5 py-1.5 text-xs font-medium text-[#344054] transition hover:bg-[#f4f5f7]"
                      >
                        Open
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenUpdateStatus(row)}
                        className="rounded-lg bg-[#141416] px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-[#2a2a30]"
                      >
                        Update
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <PaginationBar
        page={safePage}
        pageSize={pageSize}
        totalItems={activeCases.length}
        onPageChange={setPage}
      />
    </div>
  );
}
