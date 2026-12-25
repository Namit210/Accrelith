"use client";

import { useEffect, useId, useRef } from "react";
import { STATUS_STYLES } from "./repaymentUtils";

export function StatusBadge({ status, labelOverride, size = "sm" }) {
  const meta = STATUS_STYLES[status] || {
    label: status ? String(status).replace(/_/g, " ") : "Unknown",
    className: "bg-[#f1f3f4] text-[#5c5f66] border-[#e2e5e9]",
    dot: "bg-[#9ca3af]",
  };
  const sizing =
    size === "xs"
      ? "px-2 py-0.5 text-[11px] gap-1.5"
      : "px-2.5 py-0.5 text-xs gap-1.5";
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border font-medium whitespace-nowrap capitalize ${sizing} ${meta.className}`}
    >
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {labelOverride || meta.label}
    </span>
  );
}

export function LifecycleStatuses({
  borrowerStatus,
  allocationStatus,
  payoutStatus,
  compact = false,
}) {
  return (
    <div
      className={`grid gap-2.5 ${
        compact ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-1 sm:grid-cols-3"
      }`}
    >
      <div className="rounded-xl border border-[#ececf1] bg-[#faf9fd] px-3 py-2.5">
        <p className="text-[10px] font-medium uppercase tracking-wider text-[#757882]">
          Borrower Payment
        </p>
        <div className="mt-1.5">
          <StatusBadge status={borrowerStatus} size="xs" />
        </div>
      </div>
      <div className="rounded-xl border border-[#ececf1] bg-[#faf9fd] px-3 py-2.5">
        <p className="text-[10px] font-medium uppercase tracking-wider text-[#757882]">
          Repayment Allocation
        </p>
        <div className="mt-1.5">
          <StatusBadge status={allocationStatus} size="xs" />
        </div>
      </div>
      <div className="rounded-xl border border-[#ececf1] bg-[#faf9fd] px-3 py-2.5">
        <p className="text-[10px] font-medium uppercase tracking-wider text-[#757882]">
          Investor Payout
        </p>
        <div className="mt-1.5">
          <StatusBadge status={payoutStatus} size="xs" />
        </div>
      </div>
    </div>
  );
}

export function SummaryCard({
  label,
  value,
  sublabel,
  countText,
  tone = "default",
  onClick,
}) {
  const toneStyles = {
    default: { value: "text-[#141416]", accent: "border-[#ececf1]" },
    green: { value: "text-[#16794c]", accent: "border-[#ececf1]" },
    orange: { value: "text-[#b45309]", accent: "border-[#ececf1]" },
    red: { value: "text-[#c5221f]", accent: "border-[#f3d1cf]" },
    violet: { value: "text-[#4b29d6]", accent: "border-[#e4dcff]" },
  };
  const palette = toneStyles[tone] || toneStyles.default;

  const content = (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-[#5c5f66]">{label}</p>
        {countText && (
          <span className="shrink-0 rounded-full border border-[#ececf1] bg-[#faf9fd] px-2 py-0.5 text-[11px] font-medium text-[#5c5f66] tabular-nums">
            {countText}
          </span>
        )}
      </div>
      <p
        className={`mt-2.5 text-2xl font-semibold tracking-tight tabular-nums ${palette.value}`}
      >
        {value}
      </p>
      <p className="mt-1 text-xs text-[#757882]">{sublabel}</p>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`w-full rounded-2xl border ${palette.accent} bg-white p-5 text-left shadow-[0_4px_16px_rgba(20,20,22,0.03)] transition hover:border-[#cfc6f7] hover:bg-[#fdfcff]`}
      >
        {content}
      </button>
    );
  }

  return (
    <div
      className={`rounded-2xl border ${palette.accent} bg-white p-5 shadow-[0_4px_16px_rgba(20,20,22,0.03)]`}
    >
      {content}
    </div>
  );
}

// Accessible native modal dialog wrapper (uses showModal(), no redundant role="dialog" or aria-modal).
export function RepaymentModal({
  open,
  title,
  subtitle,
  onClose,
  maxWidth = "max-w-2xl",
  children,
  footer,
}) {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={() => {
        if (ref.current) ref.current.returnValue = "";
        onClose?.();
      }}
      onClick={(e) => {
        const dialog = ref.current;
        if (!dialog) return;
        const r = dialog.getBoundingClientRect();
        const outside =
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom;
        if (outside) onClose?.();
      }}
      className={`m-auto w-[calc(100%-2rem)] ${maxWidth} rounded-3xl border border-[#ececf1] bg-white p-0 text-[#141416] shadow-[0_24px_60px_rgba(20,20,22,0.16)]`}
    >
      <div className="flex items-start justify-between gap-4 border-b border-[#ececf1] px-6 py-4">
        <div className="min-w-0">
          <h1 id={titleId} className="text-lg font-semibold text-[#141416]">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-0.5 text-xs text-[#5c5f66]">{subtitle}</p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#e6e6eb] text-[#5c5f66] hover:bg-[#f7f5fc] hover:text-[#141416]"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-current">
            <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
          </svg>
        </button>
      </div>
      <div className="max-h-[70vh] overflow-y-auto px-6 py-5">{children}</div>
      {footer && (
        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#ececf1] bg-[#faf9fd] px-6 py-4">
          {footer}
        </div>
      )}
    </dialog>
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
        className={`inline-flex min-h-[36px] w-full items-center gap-1 whitespace-nowrap px-3 py-2.5 font-medium transition hover:text-[#141416] ${
          align === "right" ? "justify-end" : "justify-start"
        } ${isSorted ? "text-[#4b29d6]" : ""}`}
      >
        <span>{label}</span>
        <span aria-hidden="true" className="text-[10px]">
          {isSorted ? (sortDir === "asc" ? "▲" : "▼") : "⇅"}
        </span>
      </button>
    </th>
  );
}

export function PaginationControls({
  page,
  pageSize,
  totalItems,
  onPageChange,
  onPageSizeChange,
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const start = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(totalItems, page * pageSize);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#ececf1] pt-4 text-xs text-[#5c5f66]">
      <div className="flex items-center gap-2">
        <span>
          Showing <strong className="font-medium text-[#141416] tabular-nums">{start}–{end}</strong> of{" "}
          <strong className="font-medium text-[#141416] tabular-nums">{totalItems}</strong>
        </span>
        <label className="ml-2 flex items-center gap-1.5">
          <span>Rows:</span>
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="rounded-full border border-[#e2e2ea] bg-white px-2.5 py-1 text-xs text-[#141416]"
          >
            <option value={5}>5</option>
            <option value={8}>8</option>
            <option value={12}>12</option>
            <option value={25}>25</option>
          </select>
        </label>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="rounded-full border border-[#e2e2ea] bg-white px-3 py-1.5 font-medium text-[#444746] hover:bg-[#f7f5fc] disabled:cursor-not-allowed disabled:opacity-40"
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
          className="rounded-full border border-[#e2e2ea] bg-white px-3 py-1.5 font-medium text-[#444746] hover:bg-[#f7f5fc] disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  );
}

export function ToastRegion({ toasts, onDismiss }) {
  if (!toasts.length) {
    return (
      <div
        role="region"
        aria-label="Notifications"
        aria-live="polite"
        className="visually-hidden"
      />
    );
  }

  return (
    <div
      role="region"
      aria-label="Notifications"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-[90] flex w-[calc(100%-2.5rem)] max-w-sm flex-col gap-2.5"
    >
      {toasts.map((t) => {
        const tone =
          t.type === "error"
            ? "border-[#f3c3bf] bg-white text-[#c5221f]"
            : t.type === "warning"
              ? "border-[#f6d9a0] bg-white text-[#b45309]"
              : "border-[#c4e7d2] bg-white text-[#16794c]";
        const dot =
          t.type === "error"
            ? "bg-[#dc2626]"
            : t.type === "warning"
              ? "bg-[#d97706]"
              : "bg-[#16a34a]";
        return (
          <div
            key={t.id}
            className={`flex items-start gap-3 rounded-2xl border p-3.5 shadow-[0_12px_32px_rgba(20,20,22,0.12)] ${tone}`}
          >
            <span aria-hidden="true" className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${dot}`} />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#141416]">{t.title}</p>
              {t.message && (
                <p className="mt-0.5 text-xs text-[#5c5f66]">{t.message}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Dismiss notification"
              className="rounded-full p-1 text-[#757882] hover:bg-[#f7f5fc] hover:text-[#141416]"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current">
                <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
              </svg>
            </button>
          </div>
        );
      })}
    </div>
  );
}
