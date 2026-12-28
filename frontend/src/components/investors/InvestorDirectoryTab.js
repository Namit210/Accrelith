"use client";

import { useMemo, useState } from "react";
import { RotateCcw, Search } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/formatters";
import {
  ACCOUNT_FILTER_OPTIONS,
  ACCOUNT_STATUS_META,
  DATE_FILTER_OPTIONS,
  INVESTOR_TYPE_BADGE,
  INVESTOR_TYPE_LABELS,
  KYC_FILTER_OPTIONS,
  KYC_STATUS_META,
  TYPE_FILTER_OPTIONS,
  computeInvestmentSummary,
  matchesRegistrationDateFilter,
} from "./investorUtils";
import { PaginationBar, SortableHeader, StatusBadge } from "./InvestorPrimitives";

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

export default function InvestorDirectoryTab({
  investors,
  search,
  onSearchChange,
  kycFilter,
  onKycFilterChange,
  typeFilter,
  onTypeFilterChange,
  accountFilter,
  onAccountFilterChange,
  dateFilter,
  onDateFilterChange,
  onClearFilters,
  onViewInvestor,
}) {
  const [sortKey, setSortKey] = useState("registeredAt");
  const [sortDir, setSortDir] = useState("desc");
  const [sortAnnouncement, setSortAnnouncement] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);

  const hasActiveFilters =
    Boolean(search.trim()) ||
    kycFilter !== "all" ||
    typeFilter !== "all" ||
    accountFilter !== "all" ||
    dateFilter !== "all";

  const enrichedInvestors = useMemo(
    () =>
      investors.map((inv) => {
        const summary = computeInvestmentSummary(inv);
        return {
          ...inv,
          totalInvested: summary.totalInvested,
          activeDeals: summary.activeInvestments,
          defaultAffected: summary.defaultAffected,
        };
      }),
    [investors]
  );

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = enrichedInvestors.filter((inv) => {
      if (kycFilter === "open_queue") {
        if (!["pending", "under_review", "action_required"].includes(inv.kycStatus)) {
          return false;
        }
      } else if (kycFilter !== "all" && inv.kycStatus !== kycFilter) {
        return false;
      }
      if (typeFilter !== "all" && inv.investorType !== typeFilter) return false;
      if (accountFilter !== "all" && inv.accountStatus !== accountFilter) return false;
      if (!matchesRegistrationDateFilter(inv.registeredAt, dateFilter)) return false;
      if (!q) return true;
      return [inv.id, inv.name, inv.email, inv.country, inv.contactPerson].some((val) =>
        String(val ?? "")
          .toLowerCase()
          .includes(q)
      );
    });

    const dir = sortDir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      if (sortKey === "totalInvested" || sortKey === "activeDeals") {
        return dir * (Number(a[sortKey] || 0) - Number(b[sortKey] || 0));
      }
      if (sortKey === "registeredAt") {
        return dir * (new Date(a.registeredAt).getTime() - new Date(b.registeredAt).getTime());
      }
      return dir * collator.compare(String(a[sortKey] ?? ""), String(b[sortKey] ?? ""));
    });
  }, [enrichedInvestors, search, kycFilter, typeFilter, accountFilter, dateFilter, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const visibleRows = filteredAndSorted.slice((safePage - 1) * pageSize, safePage * pageSize);

  function handleSort(key) {
    const labelMap = {
      id: "Investor ID",
      name: "Investor Name",
      email: "Email",
      investorType: "Investor Type",
      kycStatus: "KYC Status",
      totalInvested: "Total Invested",
      activeDeals: "Active Deals",
      accountStatus: "Account Status",
      registeredAt: "Registered",
    };
    const nextDir = sortKey === key ? (sortDir === "asc" ? "desc" : "asc") : key === "totalInvested" || key === "activeDeals" || key === "registeredAt" ? "desc" : "asc";
    setSortKey(key);
    setSortDir(nextDir);
    setPage(1);
    setSortAnnouncement(
      `Sorted by ${labelMap[key] || key}, ${nextDir === "asc" ? "ascending" : "descending"}, ${filteredAndSorted.length} investors`
    );
  }

  return (
    <div className="rounded-2xl border border-[#e6e6eb] bg-white">
      {/* Search & Filter Toolbar */}
      <div className="border-b border-[#e6e6eb] p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-sm">
            <label htmlFor="inv-dir-search" className="visually-hidden">
              Search investors
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#757882]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <input
              id="inv-dir-search"
              type="search"
              value={search}
              onChange={(e) => {
                onSearchChange(e.target.value);
                setPage(1);
              }}
              placeholder="Search by ID, name, email, or country..."
              className="w-full rounded-lg border border-[#d0d5dd] bg-[#f8f9fb] py-2 pl-9 pr-3 text-sm text-[#141416] placeholder:text-[#757882] transition focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="inv-filter-kyc" className="visually-hidden">
              Filter by KYC status
            </label>
            <select
              id="inv-filter-kyc"
              value={kycFilter}
              onChange={(e) => {
                onKycFilterChange(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs font-medium text-[#344054]"
            >
              {KYC_FILTER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <label htmlFor="inv-filter-type" className="visually-hidden">
              Filter by investor type
            </label>
            <select
              id="inv-filter-type"
              value={typeFilter}
              onChange={(e) => {
                onTypeFilterChange(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs font-medium text-[#344054]"
            >
              {TYPE_FILTER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <label htmlFor="inv-filter-account" className="visually-hidden">
              Filter by account status
            </label>
            <select
              id="inv-filter-account"
              value={accountFilter}
              onChange={(e) => {
                onAccountFilterChange(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs font-medium text-[#344054]"
            >
              {ACCOUNT_FILTER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <label htmlFor="inv-filter-date" className="visually-hidden">
              Filter by registration date
            </label>
            <select
              id="inv-filter-date"
              value={dateFilter}
              onChange={(e) => {
                onDateFilterChange(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs font-medium text-[#344054]"
            >
              {DATE_FILTER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  onClearFilters();
                  setPage(1);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#e6e6eb] bg-[#f8f9fb] px-2.5 py-2 text-xs font-medium text-[#5c5f66] transition hover:bg-[#f1f3f5] hover:text-[#141416]"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Screen reader status for sort changes */}
      <div role="status" aria-live="polite" className="visually-hidden">
        {sortAnnouncement}
      </div>

      {/* Directory Table */}
      {filteredAndSorted.length === 0 ? (
        <div className="px-6 py-14 text-center">
          <p className="text-sm font-medium text-[#141416]">No investors match these filters</p>
          <p className="mt-1 text-xs text-[#5c5f66]">
            Adjust your search query or reset filters to view all registered accounts.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                onClearFilters();
                setPage(1);
              }}
              className="mt-4 rounded-lg border border-[#d0d5dd] bg-white px-3.5 py-2 text-xs font-medium text-[#344054] hover:bg-[#f4f5f7]"
            >
              Clear all filters
            </button>
          )}
        </div>
      ) : (
        <>
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="investor-directory-caption"
            className="overflow-x-auto"
          >
            <table className="min-w-[920px] w-full border-collapse text-left text-sm">
              <caption id="investor-directory-caption" className="visually-hidden">
                Accrelith investor directory with KYC status, investment volume, and account status
              </caption>
              <thead className="border-b border-[#e6e6eb] bg-[#f8f9fb]">
                <tr>
                  <SortableHeader label="ID" sortKey="id" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                  <SortableHeader label="Investor Name" sortKey="name" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                  <SortableHeader label="Email" sortKey="email" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                  <SortableHeader label="Type" sortKey="investorType" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                  <SortableHeader label="KYC Status" sortKey="kycStatus" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                  <SortableHeader label="Total Invested" sortKey="totalInvested" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} align="right" />
                  <SortableHeader label="Active Deals" sortKey="activeDeals" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} align="right" />
                  <SortableHeader label="Account" sortKey="accountStatus" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                  <th scope="col" className="whitespace-nowrap px-3.5 py-2.5 text-right text-xs font-medium text-[#5c5f66]">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ececf1]">
                {visibleRows.map((inv) => {
                  const needsAccredAttention =
                    inv.investorType !== "retail" &&
                    inv.kycStatus === "verified" &&
                    inv.compliance.accreditation.status !== "verified";

                  return (
                    <tr
                      key={inv.id}
                      onClick={() => onViewInvestor(inv.id, filteredAndSorted.map((item) => item.id))}
                      className="cursor-pointer transition hover:bg-[#faf9fd]"
                    >
                      <td className="whitespace-nowrap px-3.5 py-3.5 font-mono text-xs text-[#5c5f66]">
                        {inv.id}
                      </td>
                      <th scope="row" className="whitespace-nowrap px-3.5 py-3.5 font-medium text-[#141416]">
                        <div className="flex flex-col">
                          <span className="text-[13px]">{inv.name}</span>
                          <span className="text-[11px] font-normal text-[#757882]">
                            {inv.country} · Joined {formatDate(inv.registeredAt)}
                          </span>
                        </div>
                      </th>
                      <td className="whitespace-nowrap px-3.5 py-3.5 text-xs text-[#5c5f66]">
                        {inv.email}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3.5">
                        <span
                          className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                            INVESTOR_TYPE_BADGE[inv.investorType] || INVESTOR_TYPE_BADGE.retail
                          }`}
                        >
                          {INVESTOR_TYPE_LABELS[inv.investorType] || inv.investorType}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3.5">
                        <div className="flex flex-col items-start gap-1">
                          <StatusBadge meta={KYC_STATUS_META[inv.kycStatus]} size="xs" />
                          {needsAccredAttention && (
                            <span className="text-[10px] font-medium text-[#9a5b00]">
                              Accreditation {inv.compliance.accreditation.status.replace("_", " ")}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3.5 text-right text-xs font-medium text-[#141416] tabular-nums">
                        {formatCurrency(inv.totalInvested)}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3.5 text-right text-xs text-[#344054] tabular-nums">
                        <span>{inv.activeDeals}</span>
                        {inv.defaultAffected > 0 && (
                          <span className="ml-1.5 inline-block rounded bg-[#fce8e6] px-1.5 py-0.5 text-[10px] font-medium text-[#b42318]">
                            {inv.defaultAffected} def.
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3.5">
                        <StatusBadge meta={ACCOUNT_STATUS_META[inv.accountStatus]} size="xs" />
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onViewInvestor(inv.id, filteredAndSorted.map((item) => item.id));
                          }}
                          className="rounded-lg border border-[#d0d5dd] bg-white px-2.5 py-1.5 text-xs font-medium text-[#141416] transition hover:bg-[#f4f5f7]"
                        >
                          View Details
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <PaginationBar
            page={safePage}
            pageSize={pageSize}
            totalItems={filteredAndSorted.length}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        </>
      )}
    </div>
  );
}
