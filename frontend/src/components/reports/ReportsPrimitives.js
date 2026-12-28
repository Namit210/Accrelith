"use client";

import { ArrowDown, ArrowUp, ArrowUpDown, TrendingDown, TrendingUp, X } from "lucide-react";
import { STATUS_BADGE_META } from "./reportsUtils";

export function StatusBadge({ status, labelOverride, size = "sm" }) {
  const key = String(status ?? "").toLowerCase().replace(/\s+/g, "_");
  const meta = STATUS_BADGE_META[key] || {
    label: labelOverride || status || "Unknown",
    className: "bg-[#f4f5f7] text-[#344054] border-[#d0d5dd]",
    dot: "bg-[#667085]",
  };
  const sizing =
    size === "xs"
      ? "px-2 py-0.5 text-[11px] gap-1.5"
      : "px-2.5 py-0.5 text-xs gap-1.5";
  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border font-medium ${sizing} ${meta.className}`}
    >
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {labelOverride || meta.label}
    </span>
  );
}

export function CompactStatCard({
  label,
  value,
  delta,
  deltaPositiveGood = true,
  context,
  tone = "default",
  active,
  onClick,
  icon: Icon,
}) {
  const valueTone =
    tone === "green"
      ? "text-[#16794c]"
      : tone === "amber"
        ? "text-[#9a5b00]"
        : tone === "red"
          ? "text-[#b42318]"
          : tone === "blue"
            ? "text-[#1d4ed8]"
            : "text-[#141416]";

  const isNegative = typeof delta === "string" && delta.startsWith("-");
  const isZero = typeof delta === "string" && (delta === "0.0%" || delta === "0%");
  const isGood = isZero ? null : isNegative ? !deltaPositiveGood : deltaPositiveGood;

  const deltaClass =
    isGood === null
      ? "bg-[#f4f5f7] text-[#5c5f66]"
      : isGood
        ? "bg-[#e8f6ee] text-[#16794c]"
        : "bg-[#fce8e6] text-[#b42318]";

  const body = (
    <div className="flex h-full flex-col justify-between gap-2">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-medium leading-snug text-[#5c5f66]">{label}</p>
        {Icon && (
          <Icon
            className="h-3.5 w-3.5 shrink-0 text-[#757882]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        )}
      </div>

      <p className={`text-xl font-semibold tracking-tight tabular-nums ${valueTone}`}>
        {value}
      </p>

      {(delta || context) && (
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          {delta && (
            <span
              className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-medium tabular-nums ${deltaClass}`}
            >
              {!isZero &&
                (isNegative ? (
                  <TrendingDown className="h-2.5 w-2.5" strokeWidth={2} aria-hidden="true" />
                ) : (
                  <TrendingUp className="h-2.5 w-2.5" strokeWidth={2} aria-hidden="true" />
                ))}
              {delta}
            </span>
          )}
          {context && (
            <span className="truncate text-[11px] text-[#757882]">{context}</span>
          )}
        </div>
      )}
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        className={`w-full rounded-xl border px-3.5 py-3 text-left transition ${
          active
            ? "border-[#141416] bg-[#faf9fd] shadow-[0_2px_10px_rgba(20,20,22,0.05)]"
            : "border-[#e6e6eb] bg-white hover:border-[#c8cbd4]"
        }`}
      >
        {body}
      </button>
    );
  }

  return (
    <div className="rounded-xl border border-[#e6e6eb] bg-white px-3.5 py-3 shadow-[0_1px_2px_rgba(20,20,22,0.02)]">
      {body}
    </div>
  );
}

export function SortableHeader({
  label,
  sortKey,
  activeSortKey,
  sortDir,
  onSort,
  align = "left",
}) {
  const isSorted = activeSortKey === sortKey;
  const ariaSort = isSorted
    ? sortDir === "asc"
      ? "ascending"
      : "descending"
    : undefined;

  return (
    <th
      scope="col"
      aria-sort={ariaSort}
      className={`p-0 text-xs font-medium text-[#5c5f66] ${
        align === "right" ? "text-right" : "text-left"
      }`}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        aria-description="Sortable"
        className={`inline-flex min-h-[38px] w-full items-center gap-1 whitespace-nowrap px-3.5 py-2 text-xs font-medium transition hover:text-[#141416] ${
          align === "right" ? "justify-end" : "justify-start"
        } ${isSorted ? "text-[#141416]" : "text-[#5c5f66]"}`}
      >
        <span>{label}</span>
        {isSorted ? (
          sortDir === "asc" ? (
            <ArrowUp className="h-3 w-3 shrink-0" strokeWidth={2} aria-hidden="true" />
          ) : (
            <ArrowDown className="h-3 w-3 shrink-0" strokeWidth={2} aria-hidden="true" />
          )
        ) : (
          <ArrowUpDown
            className="h-3 w-3 shrink-0 opacity-40"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        )}
      </button>
    </th>
  );
}

export function PaginationBar({
  page,
  pageSize,
  totalItems,
  onPageChange,
  onPageSizeChange,
  pageSizes = [5, 8, 12, 25],
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const start = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(totalItems, page * pageSize);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e6e6eb] px-4 py-2.5 text-xs text-[#5c5f66]">
      <div className="flex items-center gap-3">
        <span>
          Showing{" "}
          <strong className="font-medium text-[#141416] tabular-nums">
            {start}–{end}
          </strong>{" "}
          of{" "}
          <strong className="font-medium text-[#141416] tabular-nums">
            {totalItems}
          </strong>
        </span>
        {onPageSizeChange && (
          <label className="flex items-center gap-1.5">
            <span>Rows</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="rounded-md border border-[#d0d5dd] bg-white px-2 py-1 text-xs text-[#141416]"
            >
              {pageSizes.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="rounded-lg border border-[#d0d5dd] bg-white px-3 py-1.5 font-medium text-[#344054] transition hover:bg-[#f4f5f7] disabled:cursor-not-allowed disabled:opacity-40"
        >
          Previous
        </button>
        <span className="px-1 tabular-nums">
          Page <strong className="text-[#141416]">{page}</strong> of {totalPages}
        </span>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="rounded-lg border border-[#d0d5dd] bg-white px-3 py-1.5 font-medium text-[#344054] transition hover:bg-[#f4f5f7] disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  );
}

export function ToastStack({ toasts, onDismiss }) {
  return (
    <div
      role="region"
      aria-label="Reports and audit log notifications"
      aria-live="polite"
      className={
        toasts.length
          ? "fixed bottom-5 right-5 z-[90] flex w-[calc(100%-2.5rem)] max-w-sm flex-col gap-2"
          : "visually-hidden"
      }
    >
      {toasts.map((t) => {
        const dot =
          t.type === "error"
            ? "bg-[#d92d20]"
            : t.type === "amber"
              ? "bg-[#d97706]"
              : t.type === "blue"
                ? "bg-[#2563eb]"
                : "bg-[#16a34a]";
        return (
          <div
            key={t.id}
            className="flex items-start gap-3 rounded-xl border border-[#e6e6eb] bg-white p-3.5 shadow-[0_12px_28px_rgba(20,20,22,0.12)]"
          >
            <span
              aria-hidden="true"
              className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${dot}`}
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#141416]">{t.title}</p>
              {t.message && (
                <p className="mt-0.5 text-xs leading-snug text-[#5c5f66]">
                  {t.message}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Dismiss notification"
              className="rounded p-1 text-[#757882] hover:bg-[#f4f5f7] hover:text-[#141416]"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
