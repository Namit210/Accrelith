"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  FileText,
  ShieldCheck,
  X,
} from "lucide-react";
import { REQUESTABLE_DOCUMENTS } from "./investorUtils";

export function StatusBadge({ meta, fallbackLabel, size = "sm" }) {
  const safe = meta || {
    label: fallbackLabel || "Unknown",
    className: "bg-[#f4f5f7] text-[#475467] border-[#d0d5dd]",
    dot: "bg-[#667085]",
  };
  const sizing =
    size === "xs"
      ? "px-2 py-0.5 text-[11px] gap-1.5"
      : "px-2.5 py-0.5 text-xs gap-1.5";
  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border font-medium ${sizing} ${safe.className}`}
    >
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${safe.dot}`} />
      {safe.label}
    </span>
  );
}

export function CompactStatCard({ label, value, hint, active, onClick, tone = "default" }) {
  const valueTone =
    tone === "amber"
      ? "text-[var(--accent-amber-text)]"
      : tone === "green"
        ? "text-[var(--accent-positive-text)]"
        : tone === "red"
          ? "text-[var(--accent-negative-text)]"
          : "text-[var(--ink-primary)]";

  const content = (
    <>
      <p className="text-[13px] font-medium text-[var(--ink-secondary)]">{label}</p>
      <p className={`mt-2 text-2xl font-bold tracking-tight tabular-nums sm:text-[26px] ${valueTone}`}>
        {value}
      </p>
      {hint && <p className="mt-1 truncate text-xs text-[var(--ink-muted)]">{hint}</p>}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        className={`w-full rounded-2xl border px-5 py-4 text-left transition ${
          active
            ? "border-[var(--nav-active-bg)] bg-[var(--surface-inset)]"
            : "border-[var(--border-subtle)] bg-[var(--surface)] hover:border-[var(--border-strong)]"
        }`}
      >
        {content}
      </button>
    );
  }

  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] px-5 py-4">
      {content}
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
        className={`inline-flex min-h-[40px] w-full items-center gap-1.5 whitespace-nowrap px-3.5 py-2.5 text-xs font-medium transition hover:text-[#141416] ${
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
          <ArrowUpDown className="h-3 w-3 shrink-0 opacity-45" strokeWidth={1.75} aria-hidden="true" />
        )}
      </button>
    </th>
  );
}

// Accessible native modal confirmation dialog; Cancel receives autofocus for destructive actions.
export function ConfirmActionDialog({
  open,
  title,
  message,
  notice,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "neutral",
  requireReason = false,
  reasonLabel = "Reason / Admin Note",
  reasonPlaceholder = "Provide context for the audit log...",
  onConfirm,
  onCancel,
}) {
  const ref = useRef(null);
  const titleId = useId();
  const descId = useId();
  const reasonId = useId();
  const [reason, setReason] = useState("");
  const [err, setErr] = useState("");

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
        : tone === "amber"
          ? "bg-[#9a5b00] text-white hover:bg-[#7d4900]"
          : "bg-[#141416] text-white hover:bg-[#2a2a30]";

  function handleConfirm() {
    if (requireReason && !reason.trim()) {
      setErr("Please enter a brief reason to record in the audit trail.");
      return;
    }
    onConfirm(reason.trim());
    setReason("");
    setErr("");
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={descId}
      onClose={() => {
        if (ref.current) ref.current.returnValue = "";
        setReason("");
        setErr("");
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

        {notice && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#e6e6eb] bg-[#f8f9fb] p-3 text-xs leading-relaxed text-[#344054]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#5c5f66]" strokeWidth={1.75} aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}

        {requireReason && (
          <div className="mt-4">
            <label htmlFor={reasonId} className="block text-xs font-medium text-[#344054]">
              {reasonLabel} <span className="text-[#b42318]">*</span>
            </label>
            <textarea
              id={reasonId}
              rows={3}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (err) setErr("");
              }}
              placeholder={reasonPlaceholder}
              className="mt-1.5 w-full rounded-xl border border-[#d0d5dd] bg-white px-3 py-2 text-sm text-[#141416] placeholder:text-[#98a2b3]"
            />
            {err && <p className="mt-1 text-xs text-[#b42318]">{err}</p>}
          </div>
        )}
      </div>

      <div className="flex items-center justify-end gap-2.5 border-t border-[#e6e6eb] bg-[#f8f9fb] px-6 py-3.5">
        <button
          type="button"
          autoFocus
          onClick={() => {
            setReason("");
            setErr("");
            onCancel?.();
          }}
          className="rounded-lg border border-[#d0d5dd] bg-white px-4 py-2 text-xs font-medium text-[#344054] transition hover:bg-[#f4f5f7]"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={handleConfirm}
          className={`rounded-lg px-4 py-2 text-xs font-medium transition ${confirmClasses}`}
        >
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}

export function RequestDocumentsDialog({ open, investorName, onSubmit, onCancel }) {
  const ref = useRef(null);
  const titleId = useId();
  const noteId = useId();
  const [selectedDocs, setSelectedDocs] = useState([REQUESTABLE_DOCUMENTS[1]]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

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

  function toggleDoc(label) {
    setSelectedDocs((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
    if (error) setError("");
  }

  function handleSend() {
    if (selectedDocs.length === 0) {
      setError("Select at least one document to request.");
      return;
    }
    onSubmit({ docs: selectedDocs, message: message.trim() });
    setMessage("");
    setError("");
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={() => {
        if (ref.current) ref.current.returnValue = "";
        onCancel?.();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-[#e6e6eb] bg-white p-0 text-[#141416] shadow-[0_20px_50px_rgba(20,20,22,0.16)]"
    >
      <div className="flex items-start justify-between gap-4 border-b border-[#e6e6eb] px-6 py-4">
        <div>
          <h1 id={titleId} className="text-base font-semibold text-[#141416]">
            Request Documents
          </h1>
          <p className="mt-0.5 text-xs text-[#5c5f66]">
            Send a verification document request to {investorName}.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close modal"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#e6e6eb] text-[#5c5f66] hover:bg-[#f4f5f7] hover:text-[#141416]"
        >
          <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      <div className="max-h-[65vh] space-y-4 overflow-y-auto px-6 py-5">
        <fieldset className="space-y-2">
          <legend className="text-xs font-medium text-[#344054]">
            Documents required
          </legend>
          {REQUESTABLE_DOCUMENTS.map((doc) => {
            const checked = selectedDocs.includes(doc);
            return (
              <label
                key={doc}
                className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs transition ${
                  checked
                    ? "border-[#141416] bg-[#f8f9fb] text-[#141416]"
                    : "border-[#e6e6eb] bg-white text-[#5c5f66] hover:border-[#c8cbd4]"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleDoc(doc)}
                  className="mt-0.5 h-3.5 w-3.5 accent-[#141416]"
                />
                <span className="leading-snug">{doc}</span>
              </label>
            );
          })}
          {error && <p className="text-xs text-[#b42318]">{error}</p>}
        </fieldset>

        <div>
          <label htmlFor={noteId} className="block text-xs font-medium text-[#344054]">
            Message to investor (optional)
          </label>
          <textarea
            id={noteId}
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="e.g., Please upload a utility bill dated within the past 90 days..."
            className="mt-1.5 w-full rounded-xl border border-[#d0d5dd] px-3 py-2 text-sm text-[#141416] placeholder:text-[#98a2b3]"
          />
        </div>
      </div>

      <div className="flex items-center justify-end gap-2.5 border-t border-[#e6e6eb] bg-[#f8f9fb] px-6 py-3.5">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-[#d0d5dd] bg-white px-4 py-2 text-xs font-medium text-[#344054] hover:bg-[#f4f5f7]"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSend}
          className="rounded-lg bg-[#141416] px-4 py-2 text-xs font-medium text-white hover:bg-[#2a2a30]"
        >
          Send Request
        </button>
      </div>
    </dialog>
  );
}

export function DocumentPreviewModal({ doc, investorName, onClose }) {
  const ref = useRef(null);
  const titleId = useId();
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (doc && !dialog.open) {
      dialog.showModal();
    } else if (!doc && dialog.open) {
      dialog.close();
    }
  }, [doc]);

  if (!doc) return null;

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
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-[#e6e6eb] bg-white p-0 text-[#141416] shadow-[0_20px_50px_rgba(20,20,22,0.16)]"
    >
      <div className="flex items-start justify-between gap-4 border-b border-[#e6e6eb] px-6 py-4">
        <div className="min-w-0">
          <h1 id={titleId} className="truncate text-sm font-semibold text-[#141416]">
            {doc.name}
          </h1>
          <p className="mt-0.5 text-xs text-[#5c5f66]">
            {doc.category} · {doc.size} · Uploaded {doc.uploadedAt}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close document preview"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#e6e6eb] text-[#5c5f66] hover:bg-[#f4f5f7] hover:text-[#141416]"
        >
          <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      <div className="space-y-4 px-6 py-5">
        <div className="rounded-xl border border-[#e6e6eb] bg-[#f8f9fb] p-6">
          <div className="mx-auto max-w-xs space-y-3 rounded-lg border border-[#e6e6eb] bg-white p-5">
            <div className="flex items-center justify-between border-b border-[#ececf1] pb-3">
              <div className="flex items-center gap-2 text-xs font-medium text-[#141416]">
                <FileText className="h-4 w-4 text-[#5c5f66]" strokeWidth={1.75} aria-hidden="true" />
                <span>Document Preview</span>
              </div>
              <span className="font-mono text-[10px] uppercase text-[#757882]">
                Sample
              </span>
            </div>
            <div className="space-y-1 text-xs">
              <p className="text-[#757882]">Investor</p>
              <p className="font-medium text-[#141416]">{investorName}</p>
            </div>
            <div className="space-y-1.5 pt-1" aria-hidden="true">
              <div className="h-2 w-5/6 rounded bg-[#ececf1]" />
              <div className="h-2 w-full rounded bg-[#ececf1]" />
              <div className="h-2 w-2/3 rounded bg-[#ececf1]" />
              <div className="h-2 w-4/5 rounded bg-[#f4f5f7]" />
            </div>
            <p className="pt-2 text-[11px] leading-relaxed text-[#5c5f66]">
              {doc.summary || "Prototype metadata preview. Live document binaries are stored in encrypted compliance storage."}
            </p>
          </div>
        </div>
        <p className="text-[11px] text-[#757882]">
          Prototype preview only — no external document storage is connected.
        </p>
      </div>

      <div className="flex items-center justify-end border-t border-[#e6e6eb] bg-[#f8f9fb] px-6 py-3">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-[#d0d5dd] bg-white px-4 py-2 text-xs font-medium text-[#344054] hover:bg-[#f4f5f7]"
        >
          Close
        </button>
      </div>
    </dialog>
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
            <span>Rows</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="rounded-md border border-[#d0d5dd] bg-white px-2 py-1 text-xs text-[#141416]"
            >
              <option value={8}>8</option>
              <option value={12}>12</option>
              <option value={25}>25</option>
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
      aria-label="Investor management notifications"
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
