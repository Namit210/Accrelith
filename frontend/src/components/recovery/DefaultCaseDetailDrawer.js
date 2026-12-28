"use client";

import { useState } from "react";
import {
  Calendar,
  FileWarning,
  Landmark,
  MessageSquare,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { RecoveryBadge, RecoveryDrawer } from "./RecoveryPrimitives";
import {
  calculateValuationDeltaPct,
  formatMoney,
  formatShortDate,
} from "./recoveryUtils";

function DetailRow({ label, value, mono = false, valueClass = "text-[#141416]" }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-[11px] font-medium text-[#757882]">{label}</dt>
      <dd className={`text-sm font-medium ${mono ? "font-mono text-xs" : ""} ${valueClass}`}>
        {value}
      </dd>
    </div>
  );
}

export default function DefaultCaseDetailDrawer({
  recoveryCase,
  onClose,
  onOpenUpdateStatus,
  onOpenAssignOfficer,
  onOpenCreateStrategy,
  onAddNote,
}) {
  const [noteText, setNoteText] = useState("");

  if (!recoveryCase) return null;

  const valDelta = calculateValuationDeltaPct(
    recoveryCase.collateral.originalValuation,
    recoveryCase.collateral.latestValuation
  );

  function handleNoteSubmit(e) {
    e.preventDefault();
    const trimmed = noteText.trim();
    if (!trimmed) return;
    onAddNote(recoveryCase.dealId, trimmed);
    setNoteText("");
  }

  return (
    <RecoveryDrawer
      open={Boolean(recoveryCase)}
      onClose={onClose}
      title={`${recoveryCase.dealId} · ${recoveryCase.dealName}`}
      subtitle={`Case ${recoveryCase.id} · ${recoveryCase.borrowerSpv} (${recoveryCase.jurisdiction})`}
      badge={<RecoveryBadge status={recoveryCase.recoveryStatus} size="xs" />}
      headerActions={
        <>
          <button
            type="button"
            onClick={() => onOpenUpdateStatus(recoveryCase)}
            className="rounded-lg bg-[#141416] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#2a2a30]"
          >
            Update Status
          </button>
          <button
            type="button"
            onClick={() => onOpenAssignOfficer(recoveryCase)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#d0d5dd] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] transition hover:bg-[#f4f5f7]"
          >
            <UserCheck className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Assign Officer
          </button>
          <button
            type="button"
            onClick={() => onOpenCreateStrategy(recoveryCase.dealId)}
            className="rounded-lg border border-[#d0d5dd] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] transition hover:bg-[#f4f5f7]"
          >
            + Strategy
          </button>
        </>
      }
    >
      <div className="space-y-6">
        {/* Deal Information */}
        <section className="rounded-xl border border-[#e6e6eb] bg-white p-4">
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#5c5f66]">
            <Landmark className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Deal Information
          </h2>
          <dl className="mt-3.5 grid gap-x-6 gap-y-3.5 sm:grid-cols-2">
            <DetailRow label="Deal ID" value={recoveryCase.dealId} mono />
            <DetailRow label="Deal Name" value={recoveryCase.dealName} />
            <DetailRow label="Borrower / SPV" value={recoveryCase.borrowerSpv} />
            <DetailRow label="Primary Contact" value={recoveryCase.borrowerContact} />
            <DetailRow
              label="Original Loan Amount"
              value={formatMoney(recoveryCase.originalLoanAmount)}
            />
            <DetailRow
              label="Outstanding Principal"
              value={formatMoney(recoveryCase.outstandingPrincipal)}
            />
            <DetailRow
              label="Overdue Interest"
              value={formatMoney(recoveryCase.overdueInterest)}
              valueClass="text-[#b42318]"
            />
            <DetailRow
              label="Default Date & Duration"
              value={`${formatShortDate(recoveryCase.defaultDate)} · ${recoveryCase.daysOverdue} days overdue`}
              valueClass="text-[#b42318]"
            />
          </dl>
        </section>

        {/* Default Information */}
        <section className="rounded-xl border border-[#e6e6eb] bg-white p-4">
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#5c5f66]">
            <FileWarning className="h-3.5 w-3.5 text-[#b42318]" strokeWidth={1.75} aria-hidden="true" />
            Default Information
          </h2>

          <div className="mt-3 space-y-4">
            <div>
              <p className="text-[11px] font-medium text-[#757882]">Reason for Default</p>
              <p className="mt-1 text-sm leading-relaxed text-[#141416]">
                {recoveryCase.reasonForDefault}
              </p>
            </div>

            <div>
              <p className="text-[11px] font-medium text-[#757882]">Missed Repayments</p>
              <div className="mt-1.5 overflow-x-auto rounded-lg border border-[#e6e6eb]">
                <table className="min-w-full border-collapse text-left text-xs">
                  <thead className="bg-[#f8f9fb] text-[#5c5f66]">
                    <tr className="border-b border-[#e6e6eb]">
                      <th scope="col" className="px-3 py-2 font-medium">Installment</th>
                      <th scope="col" className="px-3 py-2 font-medium">Due Date</th>
                      <th scope="col" className="px-3 py-2 text-right font-medium">Expected</th>
                      <th scope="col" className="px-3 py-2 text-right font-medium">Received</th>
                      <th scope="col" className="px-3 py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef0f3]">
                    {recoveryCase.missedRepayments.map((m, idx) => (
                      <tr key={idx}>
                        <td className="px-3 py-2 font-mono text-[#141416]">{m.installment}</td>
                        <td className="px-3 py-2 text-[#5c5f66]">{formatShortDate(m.dueDate)}</td>
                        <td className="px-3 py-2 text-right tabular-nums text-[#141416]">
                          {formatMoney(m.expected)}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-[#5c5f66]">
                          {formatMoney(m.received)}
                        </td>
                        <td className="px-3 py-2 font-medium text-[#b42318]">{m.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <p className="text-[11px] font-medium text-[#757882]">
                Contractual Default Conditions
              </p>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs leading-relaxed text-[#344054]">
                {recoveryCase.contractualDefaultConditions.map((cond, idx) => (
                  <li key={idx}>{cond}</li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-[11px] font-medium text-[#757882]">
                Previous Borrower Communications
              </p>
              <ul className="mt-1.5 space-y-2">
                {recoveryCase.borrowerCommunications.map((comm, idx) => (
                  <li
                    key={idx}
                    className="rounded-lg border border-[#e6e6eb] bg-[#f8f9fb] px-3 py-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2 text-[#5c5f66]">
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#141416]">
                        <MessageSquare className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                        {comm.channel}
                      </span>
                      <span>{formatShortDate(comm.date)}</span>
                    </div>
                    <p className="mt-1 leading-relaxed text-[#344054]">{comm.summary}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Collateral Information */}
        <section className="rounded-xl border border-[#e6e6eb] bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#5c5f66]">
              <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Collateral Information
            </h2>
            <RecoveryBadge status={recoveryCase.collateral.securityStatus} size="xs" />
          </div>
          <dl className="mt-3.5 grid gap-x-6 gap-y-3.5 sm:grid-cols-2">
            <DetailRow label="Collateral Type" value={recoveryCase.collateral.type} />
            <DetailRow label="Location" value={recoveryCase.collateral.location} />
            <DetailRow
              label="Original Valuation"
              value={formatMoney(recoveryCase.collateral.originalValuation)}
            />
            <DetailRow
              label="Latest Valuation"
              value={`${formatMoney(recoveryCase.collateral.latestValuation)} (${valDelta >= 0 ? "+" : ""}${valDelta.toFixed(1)}%)`}
              valueClass={valDelta < -10 ? "text-[#b42318]" : "text-[#141416]"}
            />
            <DetailRow label="Lien Position" value={recoveryCase.collateral.lienPosition} />
            <DetailRow
              label="Valuation Date"
              value={formatShortDate(recoveryCase.collateral.valuationDate)}
            />
          </dl>
          <p className="mt-3 rounded-lg bg-[#f8f9fb] px-3 py-2 text-xs text-[#5c5f66]">
            {recoveryCase.collateral.docNotes}
          </p>
        </section>

        {/* Recovery Information */}
        <section className="rounded-xl border border-[#e6e6eb] bg-white p-4">
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#5c5f66]">
            <Calendar className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Recovery Information
          </h2>
          <dl className="mt-3.5 grid gap-x-6 gap-y-3.5 sm:grid-cols-2">
            <div>
              <dt className="text-[11px] font-medium text-[#757882]">Current Recovery Status</dt>
              <dd className="mt-1">
                <RecoveryBadge status={recoveryCase.recoveryStatus} size="xs" />
              </dd>
            </div>
            <DetailRow label="Assigned Recovery Officer" value={recoveryCase.assignedOfficer} />
            <DetailRow label="Selected Recovery Strategy" value={recoveryCase.selectedStrategy} />
            <DetailRow
              label="Target Action Date"
              value={formatShortDate(recoveryCase.targetActionDate)}
            />
            <div className="sm:col-span-2">
              <dt className="text-[11px] font-medium text-[#757882]">Next Action</dt>
              <dd className="mt-0.5 text-sm font-medium text-[#141416]">
                {recoveryCase.nextAction}
              </dd>
            </div>
          </dl>
        </section>

        {/* Chronological Activity Timeline */}
        <section className="rounded-xl border border-[#e6e6eb] bg-white p-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#5c5f66]">
            Activity Timeline
          </h2>

          <ol className="mt-4 space-y-4 border-l border-[#e6e6eb] pl-4">
            {recoveryCase.timeline.map((event) => {
              const dotClass =
                event.tone === "red"
                  ? "bg-[#d92d20]"
                  : event.tone === "green"
                    ? "bg-[#16a34a]"
                    : event.tone === "amber"
                      ? "bg-[#d97706]"
                      : "bg-[#667085]";
              return (
                <li key={event.id} className="relative">
                  <span
                    aria-hidden="true"
                    className={`absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-white ${dotClass}`}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[#141416]">{event.title}</p>
                    <span className="text-[11px] tabular-nums text-[#757882]">
                      {event.timestamp}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#5c5f66]">
                    {event.detail}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#757882]">By {event.actor}</p>
                </li>
              );
            })}
          </ol>

          <form onSubmit={handleNoteSubmit} className="mt-5 border-t border-[#e6e6eb] pt-4">
            <label
              htmlFor="drawer-case-note"
              className="block text-xs font-medium text-[#344054]"
            >
              Add Internal Case Note
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                id="drawer-case-note"
                type="text"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Log call summary, counsel update, or next milestone..."
                className="min-w-0 flex-1 rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416] placeholder:text-[#757882]"
              />
              <button
                type="submit"
                className="shrink-0 rounded-lg border border-[#d0d5dd] bg-white px-3.5 py-2 text-xs font-medium text-[#141416] transition hover:bg-[#f4f5f7]"
              >
                Log Note
              </button>
            </div>
          </form>
        </section>
      </div>
    </RecoveryDrawer>
  );
}
