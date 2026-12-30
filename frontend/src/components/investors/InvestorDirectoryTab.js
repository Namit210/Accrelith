"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  Globe,
  LayoutGrid,
  List,
  Mail,
  RotateCcw,
  Search,
} from "lucide-react";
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

const SORT_OPTIONS = [
  { value: "registeredAt:desc", label: "Newest Joined" },
  { value: "totalInvested:desc", label: "Highest Invested" },
  { value: "activeDeals:desc", label: "Most Active Deals" },
  { value: "name:asc", label: "Name (A–Z)" },
  { value: "kycStatus:asc", label: "KYC Status" },
];

function getInitials(name = "") {
  return (
    String(name)
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "IN"
  );
}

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
  const [viewMode, setViewMode] = useState("cards");
  const [sortKey, setSortKey] = useState("registeredAt");
  const [sortDir, setSortDir] = useState("desc");
  const [sortAnnouncement, setSortAnnouncement] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(9);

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
    const nextDir =
      sortKey === key
        ? sortDir === "asc"
          ? "desc"
          : "asc"
        : key === "totalInvested" || key === "activeDeals" || key === "registeredAt"
          ? "desc"
          : "asc";
    setSortKey(key);
    setSortDir(nextDir);
    setPage(1);
    setSortAnnouncement(
      `Sorted by ${labelMap[key] || key}, ${nextDir === "asc" ? "ascending" : "descending"}, ${filteredAndSorted.length} investors`
    );
  }

  function openProfile(invId) {
    onViewInvestor(
      invId,
      filteredAndSorted.map((item) => item.id)
    );
  }

  return (
    <div className="space-y-5">
      {/* Search, Filters & View Toggle Toolbar */}
      <div className="dash-card p-4 sm:p-5">
        <div className="flex flex-col gap-3.5 xl:flex-row xl:items-center xl:justify-between">
          <div className="relative flex-1 xl:max-w-md">
            <label htmlFor="inv-dir-search" className="visually-hidden">
              Search investors
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]"
              strokeWidth={1.9}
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
              className="w-full rounded-full border border-[var(--border-subtle)] bg-[var(--surface-inset)] py-2.5 pl-10 pr-4 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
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
              className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface)] px-3.5 py-2 text-sm font-medium text-[var(--ink-primary)]"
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
              className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface)] px-3.5 py-2 text-sm font-medium text-[var(--ink-primary)]"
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
              className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface)] px-3.5 py-2 text-sm font-medium text-[var(--ink-primary)]"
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
              className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface)] px-3.5 py-2 text-sm font-medium text-[var(--ink-primary)]"
            >
              {DATE_FILTER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <label htmlFor="inv-sort-select" className="visually-hidden">
              Sort investors
            </label>
            <select
              id="inv-sort-select"
              value={`${sortKey}:${sortDir}`}
              onChange={(e) => {
                const [nextKey, nextDir] = e.target.value.split(":");
                setSortKey(nextKey);
                setSortDir(nextDir);
                setPage(1);
              }}
              className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface)] px-3.5 py-2 text-sm font-medium text-[var(--ink-primary)]"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  Sort: {opt.label}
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
                className="btn-m3-outlined px-3.5 py-2 text-sm"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.9} aria-hidden="true" />
                Reset
              </button>
            )}

            {/* Cards / Table Switcher */}
            <div
              role="group"
              aria-label="View layout"
              className="inline-flex items-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-1"
            >
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                aria-pressed={viewMode === "cards"}
                title="Card view"
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  viewMode === "cards"
                    ? "bg-[var(--pill-active-bg)] text-[var(--pill-active-ink)]"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                Cards
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                aria-pressed={viewMode === "table"}
                title="Table view"
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  viewMode === "table"
                    ? "bg-[var(--pill-active-bg)] text-[var(--pill-active-ink)]"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                }`}
              >
                <List className="h-3.5 w-3.5" aria-hidden="true" />
                List
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Screen reader status for sort changes */}
      <div role="status" aria-live="polite" className="visually-hidden">
        {sortAnnouncement}
      </div>

      {filteredAndSorted.length === 0 ? (
        <div className="dash-card px-6 py-14 text-center">
          <p className="text-base font-semibold text-[var(--ink-primary)]">
            No investors match these filters
          </p>
          <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">
            Adjust your search query or reset filters to view all registered accounts.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                onClearFilters();
                setPage(1);
              }}
              className="btn-m3-primary mt-5 px-5 py-2.5 text-sm"
            >
              Clear all filters
            </button>
          )}
        </div>
      ) : viewMode === "cards" ? (
        <>
          {/* Spacious, High-Clarity Investor Cards Grid */}
          <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
            {visibleRows.map((inv) => {
              const needsAccredAttention =
                inv.investorType !== "retail" &&
                inv.kycStatus === "verified" &&
                inv.compliance.accreditation.status !== "verified";

              return (
                <article
                  key={inv.id}
                  onClick={() => openProfile(inv.id)}
                  className="dash-card dash-card-interactive flex cursor-pointer flex-col p-6"
                >
                  {/* Header: Avatar, Name, ID & Type */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3.5">
                      <span
                        aria-hidden="true"
                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--nav-active-bg)] text-sm font-bold text-[var(--nav-active-ink)]"
                      >
                        {getInitials(inv.name)}
                      </span>
                      <div className="min-w-0">
                        <h3 className="truncate text-lg font-bold leading-snug text-[var(--ink-primary)]">
                          {inv.name}
                        </h3>
                        <p className="mt-0.5 font-mono text-xs font-medium text-[var(--ink-muted)]">
                          {inv.id}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold ${
                        INVESTOR_TYPE_BADGE[inv.investorType] || INVESTOR_TYPE_BADGE.retail
                      }`}
                    >
                      {INVESTOR_TYPE_LABELS[inv.investorType] || inv.investorType}
                    </span>
                  </div>

                  {/* Contact & Location */}
                  <div className="mt-4 space-y-1.5 text-sm text-[var(--ink-secondary)]">
                    <p className="flex items-center gap-2 truncate">
                      <Mail className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
                      <span className="truncate">{inv.email}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Globe className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
                      <span>
                        {inv.country} · Joined {formatDate(inv.registeredAt)}
                      </span>
                    </p>
                  </div>

                  {/* Key Metrics Box */}
                  <div className="mt-5 grid grid-cols-2 gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-4">
                    <div>
                      <p className="text-xs font-medium text-[var(--ink-muted)]">
                        Total Invested
                      </p>
                      <p className="mt-1 text-xl font-bold tabular-nums text-[var(--ink-primary)]">
                        {formatCurrency(inv.totalInvested)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-[var(--ink-muted)]">
                        Active Deals
                      </p>
                      <p className="mt-1 flex items-baseline gap-2 text-xl font-bold tabular-nums text-[var(--ink-primary)]">
                        <span>{inv.activeDeals}</span>
                        {inv.defaultAffected > 0 && (
                          <span className="rounded-full bg-[var(--accent-negative-bg)] px-2 py-0.5 text-xs font-semibold text-[var(--accent-negative-text)]">
                            {inv.defaultAffected} def.
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Status Pills */}
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <StatusBadge meta={KYC_STATUS_META[inv.kycStatus]} size="sm" />
                    <StatusBadge meta={ACCOUNT_STATUS_META[inv.accountStatus]} size="sm" />
                    {needsAccredAttention && (
                      <span className="rounded-full bg-[var(--accent-amber-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-amber-text)]">
                        Accreditation {inv.compliance.accreditation.status.replace("_", " ")}
                      </span>
                    )}
                  </div>

                  {/* Footer CTA */}
                  <div className="mt-auto pt-5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openProfile(inv.id);
                      }}
                      className="btn-m3-outlined w-full py-2.5 text-sm font-semibold"
                    >
                      View Full Profile
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="dash-card overflow-hidden">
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
          </div>
        </>
      ) : (
        <div className="dash-card overflow-hidden">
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
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--surface-inset)]">
                <tr>
                  <SortableHeader label="ID" sortKey="id" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                  <SortableHeader label="Investor Name" sortKey="name" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                  <SortableHeader label="Email" sortKey="email" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                  <SortableHeader label="Type" sortKey="investorType" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                  <SortableHeader label="KYC Status" sortKey="kycStatus" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                  <SortableHeader label="Total Invested" sortKey="totalInvested" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} align="right" />
                  <SortableHeader label="Active Deals" sortKey="activeDeals" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} align="right" />
                  <SortableHeader label="Account" sortKey="accountStatus" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                  <th scope="col" className="whitespace-nowrap px-4 py-3 text-right text-sm font-semibold text-[var(--ink-secondary)]">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {visibleRows.map((inv) => {
                  const needsAccredAttention =
                    inv.investorType !== "retail" &&
                    inv.kycStatus === "verified" &&
                    inv.compliance.accreditation.status !== "verified";

                  return (
                    <tr
                      key={inv.id}
                      onClick={() => openProfile(inv.id)}
                      className="cursor-pointer transition hover:bg-[var(--surface-hover)]"
                    >
                      <td className="whitespace-nowrap px-4 py-4 font-mono text-xs text-[var(--ink-muted)]">
                        {inv.id}
                      </td>
                      <th scope="row" className="whitespace-nowrap px-4 py-4 font-semibold text-[var(--ink-primary)]">
                        <div className="flex flex-col">
                          <span className="text-[15px]">{inv.name}</span>
                          <span className="text-xs font-normal text-[var(--ink-muted)]">
                            {inv.country} · Joined {formatDate(inv.registeredAt)}
                          </span>
                        </div>
                      </th>
                      <td className="whitespace-nowrap px-4 py-4 text-sm text-[var(--ink-secondary)]">
                        {inv.email}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                            INVESTOR_TYPE_BADGE[inv.investorType] || INVESTOR_TYPE_BADGE.retail
                          }`}
                        >
                          {INVESTOR_TYPE_LABELS[inv.investorType] || inv.investorType}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4">
                        <div className="flex flex-col items-start gap-1">
                          <StatusBadge meta={KYC_STATUS_META[inv.kycStatus]} size="sm" />
                          {needsAccredAttention && (
                            <span className="text-xs font-medium text-[var(--accent-amber-text)]">
                              Accreditation {inv.compliance.accreditation.status.replace("_", " ")}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-right text-sm font-bold text-[var(--ink-primary)] tabular-nums">
                        {formatCurrency(inv.totalInvested)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-right text-sm text-[var(--ink-secondary)] tabular-nums">
                        <span>{inv.activeDeals}</span>
                        {inv.defaultAffected > 0 && (
                          <span className="ml-1.5 inline-block rounded-full bg-[var(--accent-negative-bg)] px-2 py-0.5 text-xs font-semibold text-[var(--accent-negative-text)]">
                            {inv.defaultAffected} def.
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4">
                        <StatusBadge meta={ACCOUNT_STATUS_META[inv.accountStatus]} size="sm" />
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openProfile(inv.id);
                          }}
                          className="btn-m3-outlined px-3.5 py-1.5 text-xs font-semibold"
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
        </div>
      )}
    </div>
  );
}
