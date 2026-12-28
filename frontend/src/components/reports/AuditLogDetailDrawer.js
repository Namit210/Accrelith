"use client";

import { useEffect, useId, useRef } from "react";
import { ArrowRight, Lock, ShieldCheck, X } from "lucide-react";
import { StatusBadge } from "./ReportsPrimitives";
import { ROLE_BADGE_CLASS, formatTimestampDisplay } from "./reportsUtils";

export default function AuditLogDetailDrawer({ entry, onClose }) {
  const ref = useRef(null);
  const pressedOutsideRef = useRef(false);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (entry && !dialog.open) {
      dialog.showModal();
    } else if (!entry && dialog.open) {
      dialog.close();
    }
  }, [entry]);

  if (!entry) return null;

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
      className="my-0 ml-auto mr-0 h-dvh max-h-dvh w-full max-w-xl border-l border-[#e6e6eb] bg-white p-0 text-[#141416] shadow-[0_0_50px_rgba(20,20,22,0.16)]"
    >
      <div className="flex h-full flex-col">
        {/* Header */}
        <div className="border-b border-[#e6e6eb] bg-[#f8f9fb] px-6 py-4">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-medium text-[#5c5f66]">
                  {entry.id}
                </span>
                <StatusBadge status={entry.status} size="xs" />
                {entry.isSample && (
                  <span className="inline-flex items-center rounded-md border border-[#e6e6eb] bg-white px-2 py-0.5 text-[10px] font-medium text-[#5c5f66]">
                    Sample record
                  </span>
                )}
              </div>
              <h1 id={titleId} className="mt-2 text-lg font-semibold text-[#141416]">
                {entry.action}
              </h1>
              <p className="mt-0.5 text-xs text-[#5c5f66]">
                {entry.module} · {entry.category}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close audit log details"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#e6e6eb] bg-white text-[#5c5f66] transition hover:bg-[#f4f5f7] hover:text-[#141416]"
            >
              <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Before & After Change Comparison */}
          <section className="rounded-xl border border-[#e6e6eb] bg-[#faf9fd] p-4">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[#5c5f66]">
              State Change (Before &amp; After)
            </h2>
            <div className="mt-3 grid grid-cols-1 items-center gap-3 sm:grid-cols-[1fr_auto_1fr]">
              <div className="rounded-lg border border-[#e6e6eb] bg-white p-3">
                <p className="text-[10px] font-medium uppercase tracking-wide text-[#757882]">
                  Previous Value
                </p>
                <p className="mt-1 text-xs font-medium text-[#344054]">
                  {entry.previousValue || "—"}
                </p>
              </div>
              <ArrowRight
                className="mx-auto hidden h-4 w-4 text-[#757882] sm:block"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <div className="rounded-lg border border-[#ccebd8] bg-[#e8f6ee]/50 p-3">
                <p className="text-[10px] font-medium uppercase tracking-wide text-[#16794c]">
                  New Value
                </p>
                <p className="mt-1 text-xs font-semibold text-[#141416]">
                  {entry.newValue || "—"}
                </p>
              </div>
            </div>

            <div className="mt-3 border-t border-[#e6e6eb] pt-3">
              <p className="text-[11px] font-medium text-[#757882]">Reason for Change</p>
              <p className="mt-1 text-xs leading-relaxed text-[#344054]">
                {entry.reason || "No explicit reason recorded."}
              </p>
            </div>
          </section>

          {/* Actor & Event Metadata */}
          <section>
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[#5c5f66]">
              Event &amp; Actor Details
            </h2>
            <dl className="mt-2.5 grid grid-cols-1 gap-x-6 gap-y-4 rounded-xl border border-[#e6e6eb] bg-white p-4 text-xs sm:grid-cols-2">
              <div>
                <dt className="text-[#757882]">Audit Log ID</dt>
                <dd className="mt-0.5 font-mono font-medium text-[#141416]">
                  {entry.id}
                </dd>
              </div>
              <div>
                <dt className="text-[#757882]">Timestamp (UTC)</dt>
                <dd className="mt-0.5 font-mono text-[#141416] tabular-nums">
                  {formatTimestampDisplay(entry.timestamp)}
                </dd>
              </div>
              <div>
                <dt className="text-[#757882]">User Name</dt>
                <dd className="mt-0.5 font-medium text-[#141416]">
                  {entry.userName}
                </dd>
              </div>
              <div>
                <dt className="text-[#757882]">User ID</dt>
                <dd className="mt-0.5 font-mono text-[#141416]">{entry.userId}</dd>
              </div>
              <div>
                <dt className="text-[#757882]">User Role</dt>
                <dd className="mt-1">
                  <span
                    className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                      ROLE_BADGE_CLASS[entry.role] || ROLE_BADGE_CLASS.System
                    }`}
                  >
                    {entry.role}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-[#757882]">Affected Module</dt>
                <dd className="mt-0.5 font-medium text-[#141416]">{entry.module}</dd>
              </div>
              <div>
                <dt className="text-[#757882]">Related Reference ID</dt>
                <dd className="mt-0.5 font-mono font-medium text-[#4b29d6]">
                  {entry.referenceId || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-[#757882]">Status</dt>
                <dd className="mt-1">
                  <StatusBadge status={entry.status} size="xs" />
                </dd>
              </div>
            </dl>
          </section>

          {/* Network & Blockchain Reference */}
          <section>
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[#5c5f66]">
              Security &amp; Verification Trace
            </h2>
            <dl className="mt-2.5 space-y-3 rounded-xl border border-[#e6e6eb] bg-white p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <dt className="text-[#757882]">IP Address</dt>
                <dd className="font-mono text-[#141416]">
                  {entry.ipAddress || "Not available"}
                </dd>
              </div>
              <div className="flex flex-wrap items-start justify-between gap-2 border-t border-[#eef0f3] pt-3">
                <dt className="text-[#757882]">Transaction Hash / Ref</dt>
                <dd className="max-w-xs break-all text-right font-mono text-[11px] text-[#344054]">
                  {entry.transactionHash ? (
                    <>
                      <span>{entry.transactionHash}</span>
                      <span className="mt-0.5 block font-sans text-[10px] text-[#9a5b00]">
                        Illustrative placeholder — not a live blockchain confirmation.
                      </span>
                    </>
                  ) : (
                    <span className="font-sans text-[#757882]">
                      N/A (off-chain action)
                    </span>
                  )}
                </dd>
              </div>
            </dl>
          </section>

          {/* Immutability Guarantee */}
          <div className="flex items-start gap-2.5 rounded-xl border border-[#e6e6eb] bg-[#f8f9fb] p-3.5 text-xs text-[#344054]">
            <Lock
              className="mt-0.5 h-4 w-4 shrink-0 text-[#5c5f66]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <p className="leading-relaxed">
              <strong className="font-semibold text-[#141416]">Immutable Record.</strong>{" "}
              Historical audit logs are append-only and cannot be edited or deleted by administrators. All report downloads and compliance reviews are tracked.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-[#e6e6eb] bg-[#f8f9fb] px-6 py-3">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-[#5c5f66]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#16794c]" strokeWidth={1.75} aria-hidden="true" />
            Read-only compliance snapshot
          </span>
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
