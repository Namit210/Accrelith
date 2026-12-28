"use client";

import { useEffect, useId, useRef } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  FileText,
  Paperclip,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { RECOVERY_STATUS_STYLES } from "./recoveryUtils";

export function RecoveryBadge({ status, labelOverride, size = "sm" }) {
  const meta = RECOVERY_STATUS_STYLES[status] || {
    label: status ? String(status).replace(/_/g, " ") : "Unknown",
    className: "bg-[#f4f5f7] text-[#475467] border-[#d0d5dd]",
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

export function RecoveryStatCard({
  label,
  value,
  sublabel,
  icon: Icon,
  tone = "neutral",
  onClick,
}) {
  const toneStyles = {
    neutral: {
      value: "text-[#141416]",
      iconWrap: "bg-[#f4f5f7] text-[#344054] border-[#e6e6eb]",
      border: "border-[#e6e6eb]",
    },
    red: {
      value: "text-[#b42318]",
      iconWrap: "bg-[#fce8e6] text-[#b42318] border-[#f6c9c5]",
      border: "border-[#e6e6eb]",
    },
    amber: {
      value: "text-[#9a5b00]",
      iconWrap: "bg-[#fef7e0] text-[#9a5b00] border-[#f3dca0]",
      border: "border-[#e6e6eb]",
    },
    green: {
      value: "text-[#16794c]",
      iconWrap: "bg-[#e8f6ee] text-[#16794c] border-[#ccebd8]",
      border: "border-[#e6e6eb]",
    },
  };
  const palette = toneStyles[tone] || toneStyles.neutral;

  const inner = (
    <>
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-medium text-[#5c5f66]">{label}</p>
        {Icon && (
          <span
            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${palette.iconWrap}`}
          >
            <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </span>
        )}
      </div>
      <p
        className={`mt-3 text-2xl font-semibold tracking-tight tabular-nums ${palette.value}`}
      >
        {value}
      </p>
      {sublabel && <p className="mt-1 text-xs text-[#757882]">{sublabel}</p>}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`w-full rounded-xl border ${palette.border} bg-white p-5 text-left transition hover:border-[#c8cbd4]`}
      >
        {inner}
      </button>
    );
  }

  return (
    <div className={`rounded-xl border ${palette.border} bg-white p-5`}>
      {inner}
    </div>
  );
}

// Accessible native modal dialog wrapper (uses showModal(), no redundant role="dialog" or aria-modal).
export function RecoveryModal({
  open,
  title,
  subtitle,
  onClose,
  maxWidth = "max-w-2xl",
  children,
  footer,
}) {
  const ref = useRef(null);
  const pressedOutsideRef = useRef(false);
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

  const isOutside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={() => {
        if (ref.current) ref.current.returnValue = "";
        onClose?.();
      }}
      onPointerDown={(e) => {
        const dialog = ref.current;
        pressedOutsideRef.current = dialog ? isOutside(e, dialog) : false;
      }}
      onPointerUp={(e) => {
        const dialog = ref.current;
        if (dialog && pressedOutsideRef.current && isOutside(e, dialog)) {
          onClose?.();
        }
        pressedOutsideRef.current = false;
      }}
      className={`m-auto w-[calc(100%-2rem)] ${maxWidth} rounded-2xl border border-[#e6e6eb] bg-white p-0 text-[#141416] shadow-[0_20px_50px_rgba(20,20,22,0.14)]`}
    >
      <div className="flex items-start justify-between gap-4 border-b border-[#e6e6eb] px-6 py-4">
        <div className="min-w-0">
          <h1 id={titleId} className="text-base font-semibold text-[#141416]">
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
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#e6e6eb] text-[#5c5f66] transition hover:bg-[#f4f5f7] hover:text-[#141416]"
        >
          <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
      <div className="max-h-[72vh] overflow-y-auto px-6 py-5">{children}</div>
      {footer && (
        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#e6e6eb] bg-[#f8f9fb] px-6 py-3.5">
          {footer}
        </div>
      )}
    </dialog>
  );
}

// Accessible native slide-over drawer using <dialog> with showModal().
export function RecoveryDrawer({
  open,
  title,
  subtitle,
  badge,
  onClose,
  headerActions,
  children,
}) {
  const ref = useRef(null);
  const pressedOutsideRef = useRef(false);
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

  const isOutside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={() => {
        if (ref.current) ref.current.returnValue = "";
        onClose?.();
      }}
      onPointerDown={(e) => {
        const dialog = ref.current;
        pressedOutsideRef.current = dialog ? isOutside(e, dialog) : false;
      }}
      onPointerUp={(e) => {
        const dialog = ref.current;
        if (dialog && pressedOutsideRef.current && isOutside(e, dialog)) {
          onClose?.();
        }
        pressedOutsideRef.current = false;
      }}
      className="ml-auto mr-0 my-0 h-dvh max-h-dvh w-full max-w-2xl border-l border-[#e6e6eb] bg-white p-0 text-[#141416] shadow-[0_0_50px_rgba(20,20,22,0.16)]"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-start justify-between gap-4 border-b border-[#e6e6eb] bg-[#f8f9fb] px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 id={titleId} className="text-base font-semibold text-[#141416]">
                {title}
              </h1>
              {badge}
            </div>
            {subtitle && (
              <p className="mt-1 text-xs text-[#5c5f66]">{subtitle}</p>
            )}
            {headerActions && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {headerActions}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close case details"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#e6e6eb] bg-white text-[#5c5f66] transition hover:bg-[#f4f5f7] hover:text-[#141416]"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </dialog>
  );
}

// Accessible confirmation dialog; Cancel receives autofocus as the safe default.
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "neutral",
  onConfirm,
  onCancel,
}) {
  const ref = useRef(null);
  const titleId = useId();
  const descId = useId();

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

  const confirmClasses =
    tone === "danger"
      ? "bg-[#b42318] text-white hover:bg-[#912018]"
      : tone === "green"
        ? "bg-[#16794c] text-white hover:bg-[#115e3b]"
        : "bg-[#141416] text-white hover:bg-[#2a2a30]";

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={descId}
      onClose={() => {
        if (ref.current) ref.current.returnValue = "";
        onCancel?.();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-[#e6e6eb] bg-white p-0 text-[#141416] shadow-[0_20px_50px_rgba(20,20,22,0.16)]"
    >
      <div className="px-6 py-5">
        <h1 id={titleId} className="text-base font-semibold text-[#141416]">
          {title}
        </h1>
        <p id={descId} className="mt-2 text-sm leading-relaxed text-[#5c5f66]">
          {message}
        </p>
      </div>
      <div className="flex items-center justify-end gap-2.5 border-t border-[#e6e6eb] bg-[#f8f9fb] px-6 py-3.5">
        <button
          type="button"
          autoFocus
          onClick={onCancel}
          className="rounded-lg border border-[#d0d5dd] bg-white px-4 py-2 text-xs font-medium text-[#344054] transition hover:bg-[#f4f5f7]"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className={`rounded-lg px-4 py-2 text-xs font-medium transition ${confirmClasses}`}
        >
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}

export function SortableTh({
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
        className={`inline-flex min-h-[38px] w-full items-center gap-1.5 whitespace-nowrap px-3.5 py-2.5 text-xs font-medium transition hover:text-[#141416] ${
          align === "right" ? "justify-end" : "justify-start"
        } ${isSorted ? "text-[#141416]" : "text-[#5c5f66]"}`}
      >
        <span>{label}</span>
        {isSorted ? (
          sortDir === "asc" ? (
            <ArrowUp className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
          ) : (
            <ArrowDown className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
          )
        ) : (
          <ArrowUpDown className="h-3 w-3 shrink-0 opacity-50" strokeWidth={1.75} aria-hidden="true" />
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
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const start = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(totalItems, page * pageSize);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e6e6eb] px-4 py-3 text-xs text-[#5c5f66]">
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
            <span>Rows:</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="rounded-md border border-[#d0d5dd] bg-white px-2 py-1 text-xs text-[#141416]"
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={20}>20</option>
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

export function DocumentUploadField({
  id,
  label = "Supporting Documents",
  documents = [],
  onAddFiles,
  onRemove,
  hint = "Local prototype attachment (PDF, DOCX, XLSX, PNG). Files are not uploaded to an external server.",
}) {
  const inputRef = useRef(null);

  function handleFiles(fileList) {
    if (!fileList?.length) return;
    const mapped = Array.from(fileList).map((f) => ({
      name: f.name,
      size:
        f.size < 1024
          ? `${f.size} B`
          : f.size < 1024 * 1024
            ? `${Math.round(f.size / 1024)} KB`
            : `${(f.size / (1024 * 1024)).toFixed(1)} MB`,
      uploadedAt: new Date().toISOString().slice(0, 10),
    }));
    onAddFiles(mapped);
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-xs font-medium text-[#344054]">
        {label}
      </label>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-[#c8cbd4] bg-[#f8f9fb] px-4 py-3">
        <div className="flex items-center gap-2.5 text-xs text-[#5c5f66]">
          <Upload className="h-4 w-4 shrink-0 text-[#757882]" strokeWidth={1.75} aria-hidden="true" />
          <span>Select files to attach to this record</span>
        </div>
        <input
          ref={inputRef}
          id={id}
          type="file"
          multiple
          accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.png,.jpg,.jpeg"
          onChange={(e) => handleFiles(e.target.files)}
          className="sr-only"
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#d0d5dd] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] transition hover:bg-[#f4f5f7]"
        >
          <Paperclip className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          Browse Files
        </button>
      </div>
      <p className="text-[11px] text-[#757882]">{hint}</p>

      {documents.length > 0 && (
        <ul className="space-y-1.5 pt-1">
          {documents.map((doc, idx) => {
            const docName = typeof doc === "string" ? doc : doc.name;
            const docSize = typeof doc === "string" ? null : doc.size;
            return (
              <li
                key={`${docName}-${idx}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-[#e6e6eb] bg-white px-3 py-2 text-xs"
              >
                <span className="flex min-w-0 items-center gap-2 text-[#141416]">
                  <FileText className="h-3.5 w-3.5 shrink-0 text-[#5c5f66]" strokeWidth={1.75} aria-hidden="true" />
                  <span className="truncate font-medium">{docName}</span>
                  {docSize && <span className="shrink-0 text-[#757882]">({docSize})</span>}
                </span>
                {onRemove && (
                  <button
                    type="button"
                    onClick={() => onRemove(idx)}
                    aria-label={`Remove ${docName}`}
                    className="rounded p-1 text-[#757882] hover:bg-[#fce8e6] hover:text-[#b42318]"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function ToastStack({ toasts, onDismiss }) {
  if (!toasts.length) {
    return (
      <div
        role="region"
        aria-label="Recovery notifications"
        aria-live="polite"
        className="visually-hidden"
      />
    );
  }

  return (
    <div
      role="region"
      aria-label="Recovery notifications"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-[90] flex w-[calc(100%-2.5rem)] max-w-sm flex-col gap-2"
    >
      {toasts.map((t) => {
        const dot =
          t.type === "error"
            ? "bg-[#d92d20]"
            : t.type === "amber"
              ? "bg-[#d97706]"
              : "bg-[#16a34a]";
        return (
          <div
            key={t.id}
            className="flex items-start gap-3 rounded-xl border border-[#e6e6eb] bg-white p-3.5 shadow-[0_12px_28px_rgba(20,20,22,0.12)]"
          >
            <span aria-hidden="true" className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${dot}`} />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#141416]">{t.title}</p>
              {t.message && <p className="mt-0.5 text-xs text-[#5c5f66]">{t.message}</p>}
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
