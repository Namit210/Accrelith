"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";

export default function InvestorAuditLogTab({ auditLog, onSelectInvestor }) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return auditLog;
    return auditLog.filter((entry) =>
      [entry.investorId, entry.investorName, entry.action, entry.actor, entry.details].some((val) =>
        String(val ?? "")
          .toLowerCase()
          .includes(q)
      )
    );
  }, [auditLog, query]);

  return (
    <div className="rounded-2xl border border-[#e6e6eb] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e6e6eb] p-4">
        <div>
          <h2 className="text-sm font-semibold text-[#141416]">Compliance & Admin Audit Trail</h2>
          <p className="mt-0.5 text-xs text-[#5c5f66]">
            Immutable log of sensitive investor actions taken in this workspace session.
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <label htmlFor="inv-audit-search" className="visually-hidden">
            Search audit trail
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#757882]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <input
            id="inv-audit-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by investor or action..."
            className="w-full rounded-lg border border-[#d0d5dd] bg-[#f8f9fb] py-1.5 pl-8 pr-3 text-xs text-[#141416] placeholder:text-[#757882] focus:bg-white"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="px-6 py-10 text-center text-xs text-[#5c5f66]">
          No audit events match your search.
        </p>
      ) : (
        <div tabIndex={0} role="region" aria-labelledby="investor-audit-caption" className="overflow-x-auto">
          <table className="min-w-[760px] w-full border-collapse text-left text-xs">
            <caption id="investor-audit-caption" className="visually-hidden">
              Investor administration audit trail
            </caption>
            <thead className="border-b border-[#e6e6eb] bg-[#f8f9fb] text-[#5c5f66]">
              <tr>
                <th scope="col" className="whitespace-nowrap px-4 py-2.5 font-medium">Timestamp</th>
                <th scope="col" className="whitespace-nowrap px-4 py-2.5 font-medium">Investor</th>
                <th scope="col" className="whitespace-nowrap px-4 py-2.5 font-medium">Action</th>
                <th scope="col" className="whitespace-nowrap px-4 py-2.5 font-medium">State Change</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Details</th>
                <th scope="col" className="whitespace-nowrap px-4 py-2.5 font-medium">Actor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ececf1]">
              {filtered.map((entry) => (
                <tr key={entry.id} className="align-top hover:bg-[#faf9fd]">
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-[#5c5f66] tabular-nums">
                    {entry.timestamp}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <button
                      type="button"
                      onClick={() => onSelectInvestor(entry.investorId)}
                      className="text-left font-medium text-[#141416] hover:underline"
                    >
                      {entry.investorName}
                    </button>
                    <p className="font-mono text-[10px] text-[#757882]">{entry.investorId}</p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-medium text-[#141416]">
                    {entry.action}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-[#5c5f66]">
                    <span className="inline-block rounded-md border border-[#e6e6eb] bg-[#f8f9fb] px-2 py-0.5 text-[11px] text-[#344054]">
                      {entry.change}
                    </span>
                  </td>
                  <td className="max-w-xs px-4 py-3 leading-relaxed text-[#5c5f66]">
                    {entry.details}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-[#344054]">
                    {entry.actor}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
