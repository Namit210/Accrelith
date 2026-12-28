"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";

export const CMS_INPUT_CLASS =
  "mt-1 w-full rounded-xl border border-[#d9d8e6] bg-white px-3.5 py-2 text-sm text-[#141416] placeholder-[#8c8f97] focus:border-[#5e3bee]";

export const CMS_LABEL_CLASS = "block text-xs font-semibold text-[#343740]";

export function CmsDialog({ open, onClose, title, subtitle, width = "720px", children }) {
  const ref = useRef(null);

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
      onClose={onClose}
      aria-labelledby="cms-modal-title"
      style={{ width: `min(95vw, ${width})` }}
      className="dash-dialog m-auto max-h-[90vh] rounded-3xl border border-[#e6e2f5] bg-white p-0 shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-[#ececf1] px-6 py-4">
        <div className="min-w-0">
          <h1 id="cms-modal-title" className="truncate text-lg font-semibold text-[#141416]">
            {title}
          </h1>
          {subtitle && <p className="truncate text-xs text-[#6d6f78]">{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#5c5f66] hover:bg-[#f2ecff] hover:text-[#141416]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div className="overflow-y-auto px-6 py-5">{children}</div>
    </dialog>
  );
}

export function CmsField({ label, id, required = false, hint, children }) {
  return (
    <div>
      <label htmlFor={id} className={CMS_LABEL_CLASS}>
        {label} {required && <span className="text-rose-600">*</span>}
      </label>
      {children}
      {hint && <p className="mt-1 text-[11px] text-[#757882]">{hint}</p>}
    </div>
  );
}

export function CmsEmptyState({ message, actionLabel, onAction }) {
  return (
    <div className="rounded-2xl border border-dashed border-[#d9d4ec] bg-[#faf9fd] p-8 text-center">
      <p className="text-sm text-[#5c5f66]">{message}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="btn-m3-primary mt-4 px-5 py-2 text-xs font-semibold"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function linesToArray(text) {
  return String(text || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function arrayToLines(arr) {
  return Array.isArray(arr) ? arr.join("\n") : "";
}

export function csvToArray(text) {
  return String(text || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function arrayToCsv(arr) {
  return Array.isArray(arr) ? arr.join(", ") : "";
}
