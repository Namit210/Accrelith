"use client";

import { useMemo, useState } from "react";
import {
  CheckSquare,
  FileText,
  Plus,
  ShieldAlert,
  Square,
  Trash2,
} from "lucide-react";
import {
  ConfirmDialog,
  DocumentUploadField,
  RecoveryBadge,
  RecoveryModal,
} from "./RecoveryPrimitives";
import { STRATEGY_APPROACHES, formatShortDate } from "./recoveryUtils";

const EMPTY_FORM = {
  dealId: "",
  approach: STRATEGY_APPROACHES[0],
  title: "",
  description: "",
  officer: "",
  deadline: "",
  actionItemsText: ["Review legal documentation with outside counsel"],
  documents: [],
};

export default function RecoveryStrategiesTab({
  strategies,
  cases,
  officers,
  initialCreateDealId,
  onClearInitialCreate,
  onCreateStrategy,
  onToggleActionItem,
  onSubmitForApproval,
  onRecordApproval,
  onAddDocumentToStrategy,
}) {
  const [approachFilter, setApproachFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [createOpen, setCreateOpen] = useState(Boolean(initialCreateDealId));
  const [form, setForm] = useState(() => ({
    ...EMPTY_FORM,
    dealId: initialCreateDealId || cases[0]?.dealId || "",
    officer: officers[0]?.name || "",
  }));
  const [newActionInput, setNewActionInput] = useState("");
  const [confirmState, setConfirmState] = useState(null);
  const [docModalStrategy, setDocModalStrategy] = useState(null);
  const [pendingDocs, setPendingDocs] = useState([]);

  const filtered = useMemo(() => {
    return strategies.filter((s) => {
      if (approachFilter !== "all" && s.approach !== approachFilter) return false;
      if (statusFilter !== "all" && s.approvalStatus !== statusFilter) return false;
      return true;
    });
  }, [strategies, approachFilter, statusFilter]);

  function openCreate(dealId = "") {
    setForm({
      ...EMPTY_FORM,
      dealId: dealId || cases[0]?.dealId || "",
      officer: officers[0]?.name || "",
      actionItemsText: ["Verify legal standing & contractual remedies"],
      documents: [],
    });
    setNewActionInput("");
    setCreateOpen(true);
  }

  function closeCreate() {
    setCreateOpen(false);
    onClearInitialCreate?.();
  }

  function handleAddActionItem() {
    const text = newActionInput.trim();
    if (!text) return;
    setForm((prev) => ({
      ...prev,
      actionItemsText: [...prev.actionItemsText, text],
    }));
    setNewActionInput("");
  }

  function handleSaveStrategy(submitImmediately) {
    if (!form.dealId || !form.title.trim() || !form.description.trim()) return;
    const matchedCase = cases.find((c) => c.dealId === form.dealId);
    onCreateStrategy({
      dealId: form.dealId,
      caseId: matchedCase?.id || "—",
      approach: form.approach,
      title: form.title.trim(),
      description: form.description.trim(),
      officer: form.officer || officers[0]?.name || "Unassigned",
      deadline: form.deadline || "2027-01-31",
      approvalStatus: submitImmediately ? "pending_approval" : "draft",
      actionItems: form.actionItemsText
        .filter((t) => t.trim())
        .map((label, idx) => ({ id: `ai-${Date.now()}-${idx}`, label, done: false })),
      documents: form.documents,
    });
    closeCreate();
  }

  return (
    <div className="space-y-5">
      {/* Governance / Authority Notice */}
      <div
        role="note"
        className="flex items-start gap-3 rounded-xl border border-[#f3dca0] bg-[#fef7e0]/70 px-4 py-3 text-xs leading-relaxed text-[#7a4b00]"
      >
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#9a5b00]" strokeWidth={1.75} aria-hidden="true" />
        <p>
          <strong className="font-semibold text-[#7a4b00]">
            Governance & Legal Authority:
          </strong>{" "}
          Administrators cannot independently enforce collateral, initiate foreclosure, or
          modify contractual loan terms. All strategies require outside legal counsel
          review and formal Investment Committee / authorized signatory approval prior to
          execution.
        </p>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter strategies by approach"
            value={approachFilter}
            onChange={(e) => setApproachFilter(e.target.value)}
            className="rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#344054]"
          >
            <option value="all">All approaches</option>
            {STRATEGY_APPROACHES.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter strategies by approval status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#344054]"
          >
            <option value="all">All approval statuses</option>
            <option value="draft">Draft</option>
            <option value="pending_approval">Pending Approval</option>
            <option value="approved">Approved</option>
            <option value="in_execution">In Execution</option>
            <option value="completed">Completed</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => openCreate()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#141416] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#2a2a30]"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
          Create Recovery Strategy
        </button>
      </div>

      {/* Strategies List */}
      <div className="grid gap-4 lg:grid-cols-2">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-[#e6e6eb] bg-white p-10 text-center text-xs text-[#5c5f66] lg:col-span-2">
            No recovery strategies match the selected filters.
          </div>
        ) : (
          filtered.map((str) => {
            const doneCount = str.actionItems.filter((a) => a.done).length;
            const totalCount = Math.max(1, str.actionItems.length);
            const pct = Math.round((doneCount / totalCount) * 100);

            return (
              <article
                key={str.id}
                className="flex flex-col justify-between rounded-xl border border-[#e6e6eb] bg-white p-5"
              >
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-medium text-[#5c5f66]">
                          {str.id} · {str.dealId}
                        </span>
                        <span className="rounded-md border border-[#e6e6eb] bg-[#f8f9fb] px-2 py-0.5 text-[11px] font-medium text-[#344054]">
                          {str.approach}
                        </span>
                      </div>
                      <h2 className="mt-2 text-sm font-semibold text-[#141416]">
                        {str.title}
                      </h2>
                    </div>
                    <RecoveryBadge status={str.approvalStatus} size="xs" />
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-[#5c5f66]">
                    {str.description}
                  </p>

                  <dl className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-[#eef0f3] bg-[#f8f9fb] p-3 text-xs">
                    <div>
                      <dt className="text-[11px] text-[#757882]">Responsible Officer</dt>
                      <dd className="mt-0.5 font-medium text-[#141416]">{str.officer}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[#757882]">Target Deadline</dt>
                      <dd className="mt-0.5 font-medium text-[#141416]">
                        {formatShortDate(str.deadline)}
                      </dd>
                    </div>
                  </dl>

                  {/* Action Items Checklist */}
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#344054]">
                        Action Items ({doneCount}/{str.actionItems.length})
                      </span>
                      <span className="tabular-nums text-[#757882]">{pct}%</span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#eef0f3]">
                      <div
                        className="h-full rounded-full bg-[#16a34a] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <ul className="mt-2.5 space-y-1.5">
                      {str.actionItems.map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => onToggleActionItem(str.id, item.id)}
                            className="flex w-full items-start gap-2 rounded-md px-1 py-1 text-left text-xs transition hover:bg-[#f8f9fb]"
                          >
                            {item.done ? (
                              <CheckSquare
                                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#16794c]"
                                strokeWidth={2}
                                aria-hidden="true"
                              />
                            ) : (
                              <Square
                                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#757882]"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                            )}
                            <span
                              className={
                                item.done ? "text-[#757882] line-through" : "text-[#344054]"
                              }
                            >
                              {item.label}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Supporting Documents */}
                  {str.documents.length > 0 && (
                    <div className="mt-4 border-t border-[#eef0f3] pt-3">
                      <p className="text-[11px] font-medium text-[#757882]">
                        Supporting Documents
                      </p>
                      <ul className="mt-1.5 flex flex-wrap gap-1.5">
                        {str.documents.map((doc, idx) => (
                          <li
                            key={`${doc.name}-${idx}`}
                            className="inline-flex items-center gap-1.5 rounded-md border border-[#e6e6eb] bg-[#f8f9fb] px-2.5 py-1 text-[11px] text-[#344054]"
                          >
                            <FileText className="h-3 w-3 text-[#757882]" strokeWidth={1.75} aria-hidden="true" />
                            <span className="max-w-[180px] truncate">{doc.name}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* Footer Workflow Buttons */}
                <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-[#eef0f3] pt-3.5">
                  <button
                    type="button"
                    onClick={() => {
                      setPendingDocs([]);
                      setDocModalStrategy(str);
                    }}
                    className="rounded-lg border border-[#d0d5dd] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] transition hover:bg-[#f4f5f7]"
                  >
                    Upload Document
                  </button>

                  {str.approvalStatus === "draft" && (
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmState({
                          title: "Submit strategy for approval?",
                          message: `${str.id} (${str.approach}) will be routed to Legal Counsel & the Investment Committee for formal review.`,
                          confirmLabel: "Submit for Approval",
                          tone: "neutral",
                          action: () => onSubmitForApproval(str.id),
                        })
                      }
                      className="rounded-lg bg-[#141416] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#2a2a30]"
                    >
                      Submit for Approval
                    </button>
                  )}

                  {str.approvalStatus === "pending_approval" && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            title: "Record rejection?",
                            message: `Mark ${str.id} as Rejected? Note that committee feedback should be logged in the audit trail.`,
                            confirmLabel: "Mark Rejected",
                            tone: "danger",
                            action: () => onRecordApproval(str.id, "rejected"),
                          })
                        }
                        className="rounded-lg border border-[#f6c9c5] bg-white px-3 py-1.5 text-xs font-medium text-[#b42318] transition hover:bg-[#fce8e6]"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            title: "Record committee approval (prototype)?",
                            message: `Confirm that external legal authority and formal Investment Committee approval have been obtained for ${str.id}. This action does not execute any live legal filing or loan modification.`,
                            confirmLabel: "Record Approval",
                            tone: "green",
                            action: () => onRecordApproval(str.id, "approved"),
                          })
                        }
                        className="rounded-lg bg-[#16794c] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#115e3b]"
                      >
                        Record Approval
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Create Recovery Strategy Modal */}
      <RecoveryModal
        open={createOpen}
        onClose={closeCreate}
        title="Create Recovery Strategy"
        subtitle="Strategies remain non-binding until formal legal review and Investment Committee approval."
        footer={
          <>
            <button
              type="button"
              onClick={closeCreate}
              className="rounded-lg border border-[#d0d5dd] bg-white px-4 py-2 text-xs font-medium text-[#344054] hover:bg-[#f4f5f7]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => handleSaveStrategy(false)}
              className="rounded-lg border border-[#d0d5dd] bg-white px-4 py-2 text-xs font-medium text-[#141416] hover:bg-[#f4f5f7]"
            >
              Save Draft
            </button>
            <button
              type="button"
              onClick={() => handleSaveStrategy(true)}
              className="rounded-lg bg-[#141416] px-4 py-2 text-xs font-medium text-white hover:bg-[#2a2a30]"
            >
              Submit for Approval
            </button>
          </>
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSaveStrategy(true);
          }}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="str-deal" className="block text-xs font-medium text-[#344054]">
                Defaulted Deal *
              </label>
              <select
                id="str-deal"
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
              <label htmlFor="str-approach" className="block text-xs font-medium text-[#344054]">
                Recovery Approach *
              </label>
              <select
                id="str-approach"
                required
                value={form.approach}
                onChange={(e) => setForm((p) => ({ ...p, approach: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
              >
                {STRATEGY_APPROACHES.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="str-title" className="block text-xs font-medium text-[#344054]">
              Strategy Title *
            </label>
            <input
              id="str-title"
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g., 60-Day Forbearance & Reserve Cure"
              className="mt-1 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
            />
          </div>

          <div>
            <label htmlFor="str-desc" className="block text-xs font-medium text-[#344054]">
              Strategy Description *
            </label>
            <textarea
              id="str-desc"
              rows={3}
              required
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Outline legal basis, proposed terms, approvals required, and expected recovery path..."
              className="mt-1 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="str-officer" className="block text-xs font-medium text-[#344054]">
                Responsible Officer *
              </label>
              <select
                id="str-officer"
                value={form.officer}
                onChange={(e) => setForm((p) => ({ ...p, officer: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
              >
                {officers.map((off) => (
                  <option key={off.id} value={off.name}>
                    {off.name} — {off.role}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="str-deadline" className="block text-xs font-medium text-[#344054]">
                Target Deadline *
              </label>
              <input
                id="str-deadline"
                type="date"
                required
                value={form.deadline}
                onChange={(e) => setForm((p) => ({ ...p, deadline: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
              />
            </div>
          </div>

          {/* Action Items Builder */}
          <div className="space-y-2">
            <label htmlFor="str-new-action" className="block text-xs font-medium text-[#344054]">
              Action Items
            </label>
            <div className="flex gap-2">
              <input
                id="str-new-action"
                type="text"
                value={newActionInput}
                onChange={(e) => setNewActionInput(e.target.value)}
                placeholder="Add a milestone or approval requirement..."
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    handleAddActionItem();
                  }
                }}
                className="min-w-0 flex-1 rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
              />
              <button
                type="button"
                onClick={handleAddActionItem}
                className="rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs font-medium text-[#344054] hover:bg-[#f4f5f7]"
              >
                Add
              </button>
            </div>
            {form.actionItemsText.length > 0 && (
              <ul className="space-y-1 pt-1">
                {form.actionItemsText.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#e6e6eb] bg-[#f8f9fb] px-3 py-1.5 text-xs text-[#344054]"
                  >
                    <span>{item}</span>
                    <button
                      type="button"
                      aria-label={`Remove action item ${item}`}
                      onClick={() =>
                        setForm((p) => ({
                          ...p,
                          actionItemsText: p.actionItemsText.filter((_, i) => i !== idx),
                        }))
                      }
                      className="rounded p-1 text-[#757882] hover:text-[#b42318]"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <DocumentUploadField
            id="str-docs"
            documents={form.documents}
            onAddFiles={(files) =>
              setForm((p) => ({ ...p, documents: [...p.documents, ...files] }))
            }
            onRemove={(idx) =>
              setForm((p) => ({
                ...p,
                documents: p.documents.filter((_, i) => i !== idx),
              }))
            }
          />
        </form>
      </RecoveryModal>

      {/* Attach Supporting Document Modal */}
      <RecoveryModal
        open={Boolean(docModalStrategy)}
        onClose={() => setDocModalStrategy(null)}
        maxWidth="max-w-lg"
        title={`Attach Documents — ${docModalStrategy?.id || ""}`}
        subtitle={docModalStrategy?.title}
        footer={
          <>
            <button
              type="button"
              onClick={() => setDocModalStrategy(null)}
              className="rounded-lg border border-[#d0d5dd] bg-white px-4 py-2 text-xs font-medium text-[#344054] hover:bg-[#f4f5f7]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={pendingDocs.length === 0}
              onClick={() => {
                onAddDocumentToStrategy(docModalStrategy.id, pendingDocs);
                setDocModalStrategy(null);
              }}
              className="rounded-lg bg-[#141416] px-4 py-2 text-xs font-medium text-white hover:bg-[#2a2a30] disabled:opacity-40"
            >
              Attach Selected ({pendingDocs.length})
            </button>
          </>
        }
      >
        <DocumentUploadField
          id="str-attach-docs"
          documents={pendingDocs}
          onAddFiles={(files) => setPendingDocs((prev) => [...prev, ...files])}
          onRemove={(idx) => setPendingDocs((prev) => prev.filter((_, i) => i !== idx))}
        />
      </RecoveryModal>

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title || ""}
        message={confirmState?.message || ""}
        confirmLabel={confirmState?.confirmLabel || "Confirm"}
        tone={confirmState?.tone || "neutral"}
        onCancel={() => setConfirmState(null)}
        onConfirm={() => {
          confirmState?.action?.();
          setConfirmState(null);
        }}
      />
    </div>
  );
}
