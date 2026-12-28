"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Download,
  Lock,
  Search,
  Server,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import {
  CompactStatCard,
  PaginationBar,
  SortableHeader,
  StatusBadge,
} from "./ReportsPrimitives";
import {
  AUDIT_CATEGORIES,
  AUDIT_MODULES,
  AUDIT_ROLES,
  DATE_RANGE_OPTIONS,
  ROLE_BADGE_CLASS,
  formatTimestampDisplay,
  isIsoInRange,
} from "./reportsUtils";

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

export default function AuditLogsTab({ auditLogs, onSelectLog, onExportAudit }) {
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [moduleFilter, setModuleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateRange, setDateRange] = useState("12m");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [sort, setSort] = useState({ key: "timestamp", dir: "desc" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);

  const summary = useMemo(() => {
    let successful = 0;
    let failed = 0;
    let adminActions = 0;
    let systemActions = 0;
    for (const row of auditLogs) {
      if (row.status === "success") successful += 1;
      if (row.status === "failed") failed += 1;
      if (row.role === "Admin" || row.role === "Compliance Officer" || row.role === "Finance Ops") {
        adminActions += 1;
      }
      if (row.role === "System") systemActions += 1;
    }
    return {
      total: auditLogs.length,
      successful,
      failed,
      adminActions,
      systemActions,
    };
  }, [auditLogs]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = auditLogs.filter((entry) => {
      if (roleFilter === "ops_group") {
        if (!["Admin", "Compliance Officer", "Finance Ops"].includes(entry.role)) return false;
      } else if (roleFilter !== "all" && entry.role !== roleFilter) {
        return false;
      }
      if (categoryFilter !== "all" && entry.category !== categoryFilter) return false;
      if (moduleFilter !== "all" && entry.module !== moduleFilter) return false;
      if (statusFilter !== "all" && entry.status !== statusFilter) return false;
      if (!isIsoInRange(entry.timestamp, dateRange, customFrom, customTo)) return false;
      if (!q) return true;
      return [
        entry.id,
        entry.userName,
        entry.userId,
        entry.action,
        entry.module,
        entry.referenceId,
        entry.category,
      ].some((v) => String(v ?? "").toLowerCase().includes(q));
    });

    const factor = sort.dir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sort.key === "timestamp") {
        return (new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()) * factor;
      }
      return collator.compare(String(a[sort.key] ?? ""), String(b[sort.key] ?? "")) * factor;
    });
  }, [
    auditLogs,
    search,
    roleFilter,
    categoryFilter,
    moduleFilter,
    statusFilter,
    dateRange,
    customFrom,
    customTo,
    sort,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedLogs = filteredLogs.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const hasActiveFilters =
    search !== "" ||
    roleFilter !== "all" ||
    categoryFilter !== "all" ||
    moduleFilter !== "all" ||
    statusFilter !== "all" ||
    dateRange !== "12m" ||
    customFrom !== "" ||
    customTo !== "";

  function clearAllFilters() {
    setSearch("");
    setRoleFilter("all");
    setCategoryFilter("all");
    setModuleFilter("all");
    setStatusFilter("all");
    setDateRange("12m");
    setCustomFrom("");
    setCustomTo("");
    setPage(1);
  }

  function toggleSort(key) {
    setSort((prev) => ({
      key,
      dir: prev.key === key && prev.dir === "desc" ? "asc" : "desc",
    }));
  }

  return (
    <div className="space-y-5">
      {/* Immutability & Security Notice */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e6e6eb] bg-[#f8f9fb] px-4 py-2.5 text-xs text-[#344054]">
        <span className="inline-flex items-center gap-2">
          <Lock className="h-3.5 w-3.5 shrink-0 text-[#5c5f66]" strokeWidth={1.75} aria-hidden="true" />
          <span>
            <strong className="font-semibold text-[#141416]">Immutable Audit Ledger:</strong>{" "}
            Records are append-only and read-only. Editing or deleting historical audit logs is disabled for all roles.
          </span>
        </span>
        <span className="text-[11px] text-[#757882]">UTC timestamps</span>
      </div>

      {/* A. Audit Log Summary (5 compact clickable cards) */}
      <section aria-label="Audit log summary statistics" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <CompactStatCard
          label="Total Activities"
          value={summary.total}
          context="Chronological events"
          icon={Activity}
          active={statusFilter === "all" && roleFilter === "all"}
          onClick={() => {
            setStatusFilter("all");
            setRoleFilter("all");
            setPage(1);
          }}
        />
        <CompactStatCard
          label="Successful Activities"
          value={summary.successful}
          tone="green"
          context="Completed cleanly"
          icon={CheckCircle2}
          active={statusFilter === "success"}
          onClick={() => {
            setStatusFilter((prev) => (prev === "success" ? "all" : "success"));
            setPage(1);
          }}
        />
        <CompactStatCard
          label="Failed Activities"
          value={summary.failed}
          tone={summary.failed > 0 ? "red" : "default"}
          context="Blocked or errors"
          icon={XCircle}
          active={statusFilter === "failed"}
          onClick={() => {
            setStatusFilter((prev) => (prev === "failed" ? "all" : "failed"));
            setPage(1);
          }}
        />
        <CompactStatCard
          label="Admin Actions"
          value={summary.adminActions}
          tone="blue"
          context="Admin / Ops / Compliance"
          icon={ShieldCheck}
          active={roleFilter === "ops_group"}
          onClick={() => {
            setRoleFilter((prev) => (prev === "ops_group" ? "all" : "ops_group"));
            setPage(1);
          }}
        />
        <CompactStatCard
          label="System Actions"
          value={summary.systemActions}
          context="Automated jobs"
          icon={Server}
          active={roleFilter === "System"}
          onClick={() => {
            setRoleFilter((prev) => (prev === "System" ? "all" : "System"));
            setPage(1);
          }}
        />
      </section>

      {/* E. Audit Log Category Quick-Filters (9 Categories) */}
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by audit category">
        <button
          type="button"
          onClick={() => {
            setCategoryFilter("all");
            setPage(1);
          }}
          className={`rounded-full border px-3 py-1 text-[11px] font-medium transition ${
            categoryFilter === "all"
              ? "border-[#141416] bg-[#141416] text-white"
              : "border-[#e6e6eb] bg-white text-[#5c5f66] hover:border-[#c8cbd4] hover:text-[#141416]"
          }`}
        >
          All Categories ({auditLogs.length})
        </button>
        {AUDIT_CATEGORIES.map((cat) => {
          const count = auditLogs.filter((l) => l.category === cat).length;
          const active = categoryFilter === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setCategoryFilter(active ? "all" : cat);
                setPage(1);
              }}
              className={`rounded-full border px-3 py-1 text-[11px] font-medium transition ${
                active
                  ? "border-[#141416] bg-[#141416] text-white"
                  : "border-[#e6e6eb] bg-white text-[#5c5f66] hover:border-[#c8cbd4] hover:text-[#141416]"
              }`}
            >
              {cat.replace(" Activities", "")}{" "}
              <span className={active ? "text-white/75" : "text-[#757882]"}>{count}</span>
            </button>
          );
        })}
      </div>

      {/* B. Search & Filters */}
      <search className="rounded-xl border border-[#e6e6eb] bg-white p-3.5 shadow-[0_1px_2px_rgba(20,20,22,0.02)]">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1">
            <label htmlFor="audit-search-input" className="visually-hidden">
              Search audit logs by user name, ID, action, or reference
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#757882]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <input
              id="audit-search-input"
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search user name, user ID, action, or reference ID..."
              className="w-full rounded-lg border border-[#d0d5dd] bg-[#f8f9fb] py-1.5 pl-8 pr-3 text-xs text-[#141416] placeholder:text-[#757882] focus:bg-white"
            />
          </div>

          <select
            aria-label="Filter by user role"
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-[#d0d5dd] bg-white px-2.5 py-1.5 text-xs text-[#344054]"
          >
            <option value="all">All roles</option>
            <option value="ops_group">Admin &amp; Ops Team</option>
            {AUDIT_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by action category"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-[#d0d5dd] bg-white px-2.5 py-1.5 text-xs text-[#344054]"
          >
            <option value="all">All categories</option>
            {AUDIT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by module"
            value={moduleFilter}
            onChange={(e) => {
              setModuleFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-[#d0d5dd] bg-white px-2.5 py-1.5 text-xs text-[#344054]"
          >
            <option value="all">All modules</option>
            {AUDIT_MODULES.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-[#d0d5dd] bg-white px-2.5 py-1.5 text-xs text-[#344054]"
          >
            <option value="all">All statuses</option>
            <option value="success">Success</option>
            <option value="failed">Failed</option>
          </select>

          <select
            aria-label="Filter by date range"
            value={dateRange}
            onChange={(e) => {
              setDateRange(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-[#d0d5dd] bg-white px-2.5 py-1.5 text-xs text-[#344054]"
          >
            {DATE_RANGE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => onExportAudit(filteredLogs)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#d0d5dd] bg-white px-3 py-1.5 text-xs font-medium text-[#141416] transition hover:bg-[#f4f5f7]"
          >
            <Download className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Export CSV
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="text-xs font-medium text-[#4b29d6] hover:underline"
            >
              Reset filters
            </button>
          )}
        </div>

        {dateRange === "custom" && (
          <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-[#eef0f3] pt-3">
            <label className="flex items-center gap-1.5 text-xs text-[#5c5f66]">
              <span>From</span>
              <input
                type="date"
                value={customFrom}
                onChange={(e) => {
                  setCustomFrom(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-[#d0d5dd] bg-white px-2.5 py-1.5 text-xs text-[#141416]"
              />
            </label>
            <label className="flex items-center gap-1.5 text-xs text-[#5c5f66]">
              <span>To</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => {
                  setCustomTo(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-[#d0d5dd] bg-white px-2.5 py-1.5 text-xs text-[#141416]"
              />
            </label>
          </div>
        )}
      </search>

      {/* C. Audit Log Table */}
      <div className="rounded-xl border border-[#e6e6eb] bg-white shadow-[0_1px_2px_rgba(20,20,22,0.02)]">
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="audit-logs-table-caption"
          className="overflow-x-auto"
        >
          <table className="min-w-[920px] w-full border-collapse text-left text-xs">
            <caption id="audit-logs-table-caption" className="visually-hidden">
              Chronological platform audit logs table
            </caption>
            <thead className="sticky top-0 z-10 border-b border-[#e6e6eb] bg-[#f8f9fb]">
              <tr>
                <SortableHeader label="Timestamp" sortKey="timestamp" activeSortKey={sort.key} sortDir={sort.dir} onSort={toggleSort} />
                <SortableHeader label="User" sortKey="userName" activeSortKey={sort.key} sortDir={sort.dir} onSort={toggleSort} />
                <SortableHeader label="Role" sortKey="role" activeSortKey={sort.key} sortDir={sort.dir} onSort={toggleSort} />
                <SortableHeader label="Action" sortKey="action" activeSortKey={sort.key} sortDir={sort.dir} onSort={toggleSort} />
                <SortableHeader label="Module" sortKey="module" activeSortKey={sort.key} sortDir={sort.dir} onSort={toggleSort} />
                <th scope="col" className="whitespace-nowrap px-3.5 py-2.5 font-medium text-[#5c5f66]">
                  Reference ID
                </th>
                <th scope="col" className="whitespace-nowrap px-3.5 py-2.5 font-medium text-[#5c5f66]">
                  Status
                </th>
                <th scope="col" className="whitespace-nowrap px-3.5 py-2.5 text-right font-medium text-[#5c5f66]">
                  Details
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef0f3]">
              {pagedLogs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-[#5c5f66]">
                    No audit records match your current search and filters.
                  </td>
                </tr>
              ) : (
                pagedLogs.map((entry) => (
                  <tr key={entry.id} className="hover:bg-[#faf9fd]">
                    <td className="whitespace-nowrap px-3.5 py-3 font-mono text-[11px] text-[#5c5f66] tabular-nums">
                      {formatTimestampDisplay(entry.timestamp)}
                    </td>
                    <th scope="row" className="whitespace-nowrap px-3.5 py-3 font-medium text-[#141416]">
                      <span>{entry.userName}</span>
                      <span className="block font-mono text-[10px] font-normal text-[#757882]">
                        {entry.userId}
                      </span>
                    </th>
                    <td className="whitespace-nowrap px-3.5 py-3">
                      <span
                        className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                          ROLE_BADGE_CLASS[entry.role] || ROLE_BADGE_CLASS.System
                        }`}
                      >
                        {entry.role}
                      </span>
                    </td>
                    <td className="px-3.5 py-3 font-medium text-[#141416]">
                      <span>{entry.action}</span>
                      <span className="block text-[10px] font-normal text-[#757882]">
                        {entry.category}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3 text-[#344054]">
                      {entry.module}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3 font-mono text-[11px] text-[#4b29d6]">
                      {entry.referenceId}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3">
                      <StatusBadge status={entry.status} size="xs" />
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onSelectLog(entry)}
                        className="rounded-lg border border-[#d0d5dd] bg-white px-2.5 py-1 text-xs font-medium text-[#141416] transition hover:bg-[#f4f5f7]"
                      >
                        View Details
                      </button>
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
          totalItems={filteredLogs.length}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
          pageSizes={[8, 12, 25]}
        />
      </div>
    </div>
  );
}
