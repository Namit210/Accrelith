"use client";

import { useState } from "react";
import { Eye, FileText, Megaphone, Send } from "lucide-react";
import {
  ConfirmDialog,
  DocumentUploadField,
  RecoveryBadge,
  RecoveryModal,
} from "./RecoveryPrimitives";
import { formatShortDate } from "./recoveryUtils";

export default function InvestorUpdatesTab({
  cases,
  investorUpdates,
  onPublishUpdate,
}) {
  const [composeOpen, setComposeOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [form, setForm] = useState({
    dealId: cases[0]?.dealId || "",
    title: "",
    situation: "",
    actionsTaken: "",
    progressLabel: "Active Workout",
    progressPct: "30",
    nextPlannedAction: "",
    statusBadge: "critical",
    documents: [],
  });

  function openCompose(dealId = "") {
    const targetDealId = dealId || cases[0]?.dealId || "";
    const targetCase = cases.find((c) => c.dealId === targetDealId);
    setForm({
      dealId: targetDealId,
      title: "",
      situation: targetCase ? `Current status for ${targetCase.dealName}: ${targetCase.daysOverdue} days overdue.` : "",
      actionsTaken: "",
      progressLabel: "Active Workout",
      progressPct: "35",
      nextPlannedAction: targetCase?.nextAction || "",
      statusBadge: targetCase?.recoveryStatus === "partial_recovery" ? "recovery" : "critical",
      documents: [],
    });
    setComposeOpen(true);
  }

  const previewDeal = cases.find((c) => c.dealId === form.dealId);
  const previewBadgeClass =
    form.statusBadge === "attention_required"
      ? "bg-[#fef7e0] text-[#b06000]"
      : form.statusBadge === "recovery"
        ? "bg-[#fff0e6] text-[#9a4b00]"
        : "bg-[#fce8e6] text-[#c5221f]";
  const previewBadgeLabel =
    form.statusBadge === "attention_required"
      ? "Attention required"
      : form.statusBadge === "recovery"
        ? "Recovery update"
        : "Action required";

  function handleConfirmPublish() {
    onPublishUpdate({
      dealId: form.dealId,
      dealName: previewDeal?.dealName || form.dealId,
      title: form.title.trim(),
      situation: form.situation.trim(),
      actionsTaken: form.actionsTaken.trim(),
      progressLabel: form.progressLabel.trim() || "Recovery Update",
      progressPct: Math.min(100, Math.max(0, Number(form.progressPct) || 0)),
      nextPlannedAction: form.nextPlannedAction.trim(),
      documents: form.documents.map((d) => d.name),
      statusBadge: form.statusBadge,
    });
    setConfirmOpen(false);
    setComposeOpen(false);
  }

  return (
    <div className="space-y-6">
      {/* Summary Table */}
      <section className="rounded-xl border border-[#e6e6eb] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e6e6eb] px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-[#141416]">
              Investor Communication Tracker
            </h2>
            <p className="text-xs text-[#757882]">
              Coordinate timely recovery disclosures to affected investors
            </p>
          </div>
          <button
            type="button"
            onClick={() => openCompose()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#141416] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-[#2a2a30]"
          >
            <Megaphone className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Publish Update
          </button>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="investor-comms-caption"
          className="overflow-x-auto"
        >
          <table className="min-w-[820px] w-full border-collapse text-left text-xs">
            <caption id="investor-comms-caption" className="visually-hidden">
              Investor communication status for defaulted deals
            </caption>
            <thead className="border-b border-[#e6e6eb] bg-[#f8f9fb] text-[#5c5f66]">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">Deal ID</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Deal Name</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Default Status</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Last Investor Update</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Affected Investors</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Communication Status</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef0f3]">
              {cases.map((c) => (
                <tr key={c.id} className="transition hover:bg-[#f8f9fb]">
                  <th scope="row" className="whitespace-nowrap px-4 py-3.5 font-mono font-medium text-[#141416]">
                    {c.dealId}
                  </th>
                  <td className="px-4 py-3.5 font-medium text-[#141416]">{c.dealName}</td>
                  <td className="px-4 py-3.5">
                    <RecoveryBadge status={c.recoveryStatus} size="xs" />
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-[#5c5f66]">
                    {c.communicationStatus === "no_update_sent"
                      ? "Not sent yet"
                      : formatShortDate(c.lastInvestorUpdate)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-medium tabular-nums text-[#141416]">
                    {c.affectedInvestors}
                  </td>
                  <td className="px-4 py-3.5">
                    <RecoveryBadge status={c.communicationStatus} size="xs" />
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => openCompose(c.dealId)}
                      className="rounded-lg border border-[#d0d5dd] bg-white px-3 py-1.5 text-xs font-medium text-[#141416] hover:bg-[#f4f5f7]"
                    >
                      Publish Update
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Published Updates History */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-[#141416]">
          Published Recovery Updates ({investorUpdates.length})
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {investorUpdates.map((upd) => (
            <article
              key={upd.id}
              className="flex flex-col justify-between rounded-xl border border-[#e6e6eb] bg-white p-5"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-medium text-[#5c5f66]">
                    {upd.id} · {upd.dealId}
                  </span>
                  <span className="text-[11px] text-[#757882]">
                    {formatShortDate(upd.publishedAt)}
                  </span>
                </div>
                <h3 className="mt-2 text-sm font-semibold text-[#141416]">{upd.title}</h3>
                <p className="mt-0.5 text-xs text-[#757882]">{upd.dealName}</p>
                <p className="mt-2.5 text-xs leading-relaxed text-[#344054]">
                  {upd.situation}
                </p>
                <div className="mt-3">
                  <div className="flex items-center justify-between text-[11px] text-[#5c5f66]">
                    <span>{upd.progressLabel}</span>
                    <span className="tabular-nums font-medium">{upd.progressPct}%</span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#eef0f3]">
                    <div
                      className="h-full rounded-full bg-[#344054]"
                      style={{ width: `${upd.progressPct}%` }}
                    />
                  </div>
                </div>
                {upd.documents?.length > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {upd.documents.map((doc, idx) => (
                      <li
                        key={`${doc}-${idx}`}
                        className="inline-flex items-center gap-1 rounded border border-[#e6e6eb] bg-[#f8f9fb] px-2 py-0.5 text-[11px] text-[#344054]"
                      >
                        <FileText className="h-3 w-3 text-[#757882]" strokeWidth={1.75} aria-hidden="true" />
                        <span>{doc}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#eef0f3] pt-3 text-[11px] text-[#757882]">
                <span>By {upd.publishedBy}</span>
                <span className="truncate font-medium text-[#344054]">
                  Next: {upd.nextPlannedAction}
                </span>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Publish Update Modal with Live Investor Dashboard Preview */}
      <RecoveryModal
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        maxWidth="max-w-5xl"
        title="Publish Investor Recovery Update"
        subtitle="Preview matches the Accrelith Investor Dashboard servicing & recovery card."
        footer={
          <>
            <button
              type="button"
              onClick={() => setComposeOpen(false)}
              className="rounded-lg border border-[#d0d5dd] bg-white px-4 py-2 text-xs font-medium text-[#344054]"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="publish-investor-update-form"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#141416] px-4 py-2 text-xs font-medium text-white hover:bg-[#2a2a30]"
            >
              <Send className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Publish Update
            </button>
          </>
        }
      >
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Form */}
          <form
            id="publish-investor-update-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (!form.title.trim() || !form.situation.trim()) return;
              setConfirmOpen(true);
            }}
            className="space-y-4"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="upd-deal" className="block text-xs font-medium text-[#344054]">
                  Select Deal *
                </label>
                <select
                  id="upd-deal"
                  required
                  value={form.dealId}
                  onChange={(e) => setForm((p) => ({ ...p, dealId: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
                >
                  {cases.map((c) => (
                    <option key={c.id} value={c.dealId}>
                      {c.dealId} — {c.dealName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="upd-badge" className="block text-xs font-medium text-[#344054]">
                  Investor Alert Label
                </label>
                <select
                  id="upd-badge"
                  value={form.statusBadge}
                  onChange={(e) => setForm((p) => ({ ...p, statusBadge: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
                >
                  <option value="critical">Action required (Critical)</option>
                  <option value="attention_required">Attention required (Amber)</option>
                  <option value="recovery">Recovery update</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="upd-title" className="block text-xs font-medium text-[#344054]">
                Update Title *
              </label>
              <input
                id="upd-title"
                type="text"
                required
                placeholder="e.g., Appraisal Completed & Workout Milestone Update"
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
              />
            </div>

            <div>
              <label htmlFor="upd-situation" className="block text-xs font-medium text-[#344054]">
                Current Situation *
              </label>
              <textarea
                id="upd-situation"
                rows={3}
                required
                value={form.situation}
                onChange={(e) => setForm((p) => ({ ...p, situation: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
              />
            </div>

            <div>
              <label htmlFor="upd-actions" className="block text-xs font-medium text-[#344054]">
                Recovery Actions Taken *
              </label>
              <textarea
                id="upd-actions"
                rows={2}
                required
                placeholder="Summarize counsel actions, borrower meetings, or verified receipts..."
                value={form.actionsTaken}
                onChange={(e) => setForm((p) => ({ ...p, actionsTaken: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="upd-prog-label" className="block text-xs font-medium text-[#344054]">
                  Recovery Stage
                </label>
                <input
                  id="upd-prog-label"
                  type="text"
                  value={form.progressLabel}
                  onChange={(e) => setForm((p) => ({ ...p, progressLabel: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
                />
              </div>
              <div>
                <label htmlFor="upd-prog-pct" className="block text-xs font-medium text-[#344054]">
                  Recovery Progress (%)
                </label>
                <input
                  id="upd-prog-pct"
                  type="number"
                  min="0"
                  max="100"
                  value={form.progressPct}
                  onChange={(e) => setForm((p) => ({ ...p, progressPct: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="upd-next" className="block text-xs font-medium text-[#344054]">
                Next Planned Action *
              </label>
              <input
                id="upd-next"
                type="text"
                required
                value={form.nextPlannedAction}
                onChange={(e) => setForm((p) => ({ ...p, nextPlannedAction: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
              />
            </div>

            <DocumentUploadField
              id="upd-docs"
              documents={form.documents}
              onAddFiles={(files) =>
                setForm((p) => ({ ...p, documents: [...p.documents, ...files] }))
              }
              onRemove={(idx) =>
                setForm((p) => ({ ...p, documents: p.documents.filter((_, i) => i !== idx) }))
              }
            />
          </form>

          {/* Live Investor Dashboard Preview */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#5c5f66]">
              <Eye className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Investor Dashboard Preview
            </div>

            <div className="rounded-2xl border border-[#e6e6eb] bg-[#faf9fd] p-4">
              <p className="mb-3 text-[11px] font-medium uppercase tracking-wider text-[#757882]">
                Portfolio Servicing & Recovery Updates
              </p>

              <article className="flex flex-col justify-between rounded-2xl border border-[#ececf1] bg-white p-5">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${previewBadgeClass}`}
                    >
                      {previewBadgeLabel}
                    </span>
                    <span className="font-mono text-xs font-medium text-[#4b29d6]">
                      Loan ID: {form.dealId || "ACC-0000"}
                    </span>
                  </div>
                  <h3 className="mt-2.5 text-base font-semibold text-[#141416]">
                    {previewDeal?.dealName || "Select a deal"}
                  </h3>
                  <p className="mt-2 text-[11px] font-semibold uppercase tracking-wide text-[#757882]">
                    {form.title || "Update title will appear here"}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#141416]">
                    {form.situation || "Enter the current default situation summary..."}
                  </p>

                  {form.actionsTaken && (
                    <div className="mt-3">
                      <p className="text-[11px] font-semibold text-[#5c5f66]">
                        Actions taken
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-[#5c5f66]">
                        {form.actionsTaken}
                      </p>
                    </div>
                  )}

                  <div className="mt-3">
                    <div className="flex items-center justify-between text-[11px] text-[#5c5f66]">
                      <span>{form.progressLabel || "Recovery stage"}</span>
                      <span className="tabular-nums font-medium">
                        {Math.min(100, Math.max(0, Number(form.progressPct) || 0))}%
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#eef0f3]">
                      <div
                        className="h-full rounded-full bg-[#141416]"
                        style={{
                          width: `${Math.min(100, Math.max(0, Number(form.progressPct) || 0))}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#e8e8ef] pt-3 text-[11px] text-[#757882]">
                  <span>
                    Next update:{" "}
                    <span className="font-medium text-[#141416]">
                      {form.nextPlannedAction || "Pending next review"}
                    </span>
                  </span>
                  <span>Today</span>
                </div>
              </article>

              <p className="mt-3 text-[11px] text-[#757882]">
                Audience:{" "}
                <strong className="font-medium text-[#344054]">
                  {previewDeal?.affectedInvestors ?? 0} affected investors
                </strong>{" "}
                (simulated notification feed; no live emails dispatched).
              </p>
            </div>
          </div>
        </div>
      </RecoveryModal>

      <ConfirmDialog
        open={confirmOpen}
        title="Publish investor recovery update?"
        message={`This prototype update for ${form.dealId} will be visible to ${
          previewDeal?.affectedInvestors ?? 0
        } affected investors in the simulated feed and recorded in the audit log.`}
        confirmLabel="Confirm & Publish"
        tone="neutral"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={handleConfirmPublish}
      />
    </div>
  );
}
