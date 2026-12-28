"use client";

import { useEffect, useId, useRef } from "react";
import { Download, FileSpreadsheet, FileText, X } from "lucide-react";
import { StatusBadge } from "./ReportsPrimitives";

const STATUS_LIKE_VALUES = new Set([
  "active",
  "repaid",
  "under review",
  "defaulted",
  "on time",
  "partial",
  "late",
  "pending review",
  "in review",
  "flagged",
  "completed",
  "low risk",
  "moderate",
  "high risk",
  "verified",
  "clear",
  "pending",
  "rejected",
  "success",
  "failed",
  "ready",
]);

export default function ReportDetailDrawer({ report, onClose, onExport }) {
  const ref = useRef(null);
  const pressedOutsideRef = useRef(false);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (report && !dialog.open) {
      dialog.showModal();
    } else if (!report && dialog.open) {
      dialog.close();
    }
  }, [report]);

  if (!report) return null;

  const isOutside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    );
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
      className="my-0 ml-auto mr-0 h-dvh max-h-dvh w-full max-w-3xl border-l border-[#e6e6eb] bg-white p-0 text-[#141416] shadow-[0_0_50px_rgba(20,20,22,0.16)]"
    >
      <div className="flex h-full flex-col">
        {/* Header */}
        <div className="border-b border-[#e6e6eb] bg-[#f8f9fb] px-6 py-4">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex rounded-md border border-[#e6e6eb] bg-white px-2 py-0.5 text-[10px] font-medium text-[#5c5f66]">
                  {report.category || "Report Preview"}
                </span>
                {report.badgeStatus && (
                  <StatusBadge status={report.badgeStatus} size="xs" />
                )}
              </div>
              <h1 id={titleId} className="mt-2 text-lg font-semibold text-[#141416]">
                {report.title || report.name}
              </h1>
              {(report.subtitle || report.description) && (
                <p className="mt-0.5 text-xs text-[#5c5f66]">
                  {report.subtitle || report.description}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close report details"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#e6e6eb] bg-white text-[#5c5f66] transition hover:bg-[#f4f5f7] hover:text-[#141416]"
            >
              <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>

          {onExport && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onExport("PDF", report)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#141416] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#2a2a30]"
              >
                <FileText className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                Download PDF
              </button>
              <button
                type="button"
                onClick={() => onExport("CSV", report)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#d0d5dd] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] transition hover:bg-[#f4f5f7]"
              >
                <Download className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => onExport("Excel", report)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#d0d5dd] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] transition hover:bg-[#f4f5f7]"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                Export Excel
              </button>
            </div>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {report.meta?.length > 0 && (
            <dl className="grid grid-cols-2 gap-3 rounded-xl border border-[#e6e6eb] bg-[#f8f9fb] p-3.5 text-xs sm:grid-cols-4">
              {report.meta.map((m) => (
                <div key={m.label}>
                  <dt className="text-[11px] text-[#757882]">{m.label}</dt>
                  <dd className="mt-0.5 font-medium text-[#141416]">{m.value}</dd>
                </div>
              ))}
            </dl>
          )}

          {(report.summary || report.metrics)?.length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(report.summary || report.metrics).map((m) => (
                <div
                  key={m.label}
                  className="rounded-xl border border-[#e6e6eb] bg-white p-3"
                >
                  <p className="text-[11px] text-[#757882]">{m.label}</p>
                  <p className="mt-1 text-base font-semibold text-[#141416] tabular-nums">
                    {m.value}
                  </p>
                </div>
              ))}
            </div>
          )}

          {report.headers?.length > 0 && (
            <div
              tabIndex={0}
              role="region"
              aria-labelledby="report-drawer-table-caption"
              className="overflow-x-auto rounded-xl border border-[#e6e6eb]"
            >
              <table className="min-w-[600px] w-full border-collapse text-left text-xs">
                <caption id="report-drawer-table-caption" className="visually-hidden">
                  Detailed records for {report.title || report.name}
                </caption>
                <thead className="border-b border-[#e6e6eb] bg-[#f8f9fb] text-[#5c5f66]">
                  <tr>
                    {report.headers.map((h) => (
                      <th key={h} scope="col" className="whitespace-nowrap px-3.5 py-2.5 font-medium">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef0f3]">
                  {(report.rows || []).map((row, idx) => (
                    <tr key={idx} className="hover:bg-[#faf9fd]">
                      {row.map((cell, ci) => {
                        const str = String(cell ?? "");
                        const isLast = ci === row.length - 1;
                        const renderBadge =
                          isLast && STATUS_LIKE_VALUES.has(str.toLowerCase());
                        return (
                          <td
                            key={ci}
                            className={`whitespace-nowrap px-3.5 py-2.5 ${
                              ci === 0
                                ? "font-mono font-medium text-[#141416]"
                                : "text-[#344054]"
                            }`}
                          >
                            {renderBadge ? (
                              <StatusBadge status={str} labelOverride={str} size="xs" />
                            ) : typeof cell === "number" ? (
                              cell.toLocaleString()
                            ) : (
                              str
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <p className="rounded-lg border border-[#f3dca0] bg-[#fef7e0]/50 px-3 py-2 text-[11px] text-[#7d4900]">
            Sample / Prototype Data — Figures shown here are illustrative mock data separated from live platform settlements and on-chain records.
          </p>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-[#e6e6eb] bg-[#f8f9fb] px-6 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#d0d5dd] bg-white px-4 py-1.5 text-xs font-medium text-[#344054] transition hover:bg-[#f4f5f7]"
          >
            Close
          </button>
        </div>
      </div>
    </dialog>
  );
}
