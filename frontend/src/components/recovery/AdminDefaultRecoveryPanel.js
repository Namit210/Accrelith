"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Briefcase,
  CircleDollarSign,
  Gavel,
  History,
  LayoutDashboard,
  Megaphone,
  Route,
} from "lucide-react";
import {
  INITIAL_AUDIT_LOG,
  INITIAL_DEFAULT_CASES,
  INITIAL_INVESTOR_UPDATES,
  INITIAL_LEGAL_PROCEEDINGS,
  INITIAL_RECOVERY_TRANSACTIONS,
  INITIAL_STRATEGIES,
  RECOVERY_OFFICERS,
} from "./recoveryMockData";
import {
  RECOVERY_STATUS_OPTIONS,
  STRATEGY_APPROACHES,
  formatMoney,
  nowTimestamp,
  todayIsoDate,
} from "./recoveryUtils";
import {
  ConfirmDialog,
  RecoveryModal,
  ToastStack,
} from "./RecoveryPrimitives";
import RecoveryOverviewTab from "./RecoveryOverviewTab";
import DefaultedDealsTab from "./DefaultedDealsTab";
import RecoveryCasesTab from "./RecoveryCasesTab";
import RecoveryStrategiesTab from "./RecoveryStrategiesTab";
import CollateralLegalTab from "./CollateralLegalTab";
import RecoveredFundsTab from "./RecoveredFundsTab";
import InvestorUpdatesTab from "./InvestorUpdatesTab";
import HistoryReportsTab from "./HistoryReportsTab";
import DefaultCaseDetailDrawer from "./DefaultCaseDetailDrawer";

const SUB_TABS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "defaulted", label: "Defaulted Deals", icon: AlertTriangle },
  { id: "cases", label: "Recovery Cases", icon: Briefcase },
  { id: "strategies", label: "Recovery Strategies", icon: Route },
  { id: "collateral", label: "Collateral & Legal", icon: Gavel },
  { id: "funds", label: "Recovered Funds", icon: CircleDollarSign },
  { id: "updates", label: "Investor Updates", icon: Megaphone },
  { id: "history", label: "History & Reports", icon: History },
];

export default function AdminDefaultRecoveryPanel({ focusedDealId }) {
  const initialFocusMatch = focusedDealId
    ? INITIAL_DEFAULT_CASES.find((c) => c.dealId === focusedDealId) || null
    : null;

  const [activeTab, setActiveTab] = useState(focusedDealId ? "defaulted" : "overview");
  const [cases, setCases] = useState(INITIAL_DEFAULT_CASES);
  const [strategies, setStrategies] = useState(INITIAL_STRATEGIES);
  const [legalProceedings, setLegalProceedings] = useState(INITIAL_LEGAL_PROCEEDINGS);
  const [transactions, setTransactions] = useState(INITIAL_RECOVERY_TRANSACTIONS);
  const [investorUpdates, setInvestorUpdates] = useState(INITIAL_INVESTOR_UPDATES);
  const [auditLog, setAuditLog] = useState(INITIAL_AUDIT_LOG);

  const [selectedCaseId, setSelectedCaseId] = useState(initialFocusMatch?.id ?? null);
  const [assignOfficerCase, setAssignOfficerCase] = useState(null);
  const [selectedOfficerName, setSelectedOfficerName] = useState(RECOVERY_OFFICERS[0].name);
  const [updateStatusCase, setUpdateStatusCase] = useState(null);
  const [statusForm, setStatusForm] = useState({
    recoveryStatus: "in_negotiation",
    selectedStrategy: STRATEGY_APPROACHES[0],
    nextAction: "",
    targetActionDate: todayIsoDate(),
    note: "",
  });
  const [pendingStatusConfirm, setPendingStatusConfirm] = useState(null);
  const [createStrategyDealId, setCreateStrategyDealId] = useState(null);
  const [highlightedDealId] = useState(focusedDealId || null);

  const [toasts, setToasts] = useState(() =>
    focusedDealId
      ? [
          {
            id: "rcv-toast-handoff",
            title: initialFocusMatch
              ? `Opened ${focusedDealId}`
              : `Handoff received for ${focusedDealId}`,
            message: initialFocusMatch
              ? `Flagged from Repayment Management into recovery case ${initialFocusMatch.id}.`
              : "Review active defaulted loans below or create a new recovery strategy.",
            type: "amber",
          },
        ]
      : []
  );
  const toastCounter = useRef(0);

  const pushToast = useCallback((title, message = "", type = "success") => {
    const id = `rcv-toast-${Date.now()}-${++toastCounter.current}`;
    setToasts((prev) => [...prev.slice(-3), { id, title, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const logAudit = useCallback((dealId, action, changes, actor = "Admin (Ops)") => {
    setAuditLog((prev) => [
      {
        id: `AUD-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        timestamp: nowTimestamp(),
        actor,
        dealId,
        action,
        changes,
      },
      ...prev,
    ]);
  }, []);

  const appendTimeline = useCallback(
    (dealId, title, detail, tone = "neutral", actor = "Admin (Ops)") => {
      setCases((prev) =>
        prev.map((c) =>
          c.dealId === dealId
            ? {
                ...c,
                lastUpdated: todayIsoDate(),
                timeline: [
                  {
                    id: `tl-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                    timestamp: nowTimestamp(),
                    actor,
                    title,
                    detail,
                    tone,
                  },
                  ...c.timeline,
                ],
              }
            : c
        )
      );
    },
    []
  );

  const selectedCase = useMemo(
    () => cases.find((c) => c.id === selectedCaseId) || null,
    [cases, selectedCaseId]
  );

  const activeDefaultCount = useMemo(
    () =>
      cases.filter(
        (c) => c.recoveryStatus !== "recovered" && c.recoveryStatus !== "written_off"
      ).length,
    [cases]
  );

  const pendingApprovalsCount = useMemo(
    () => strategies.filter((s) => s.approvalStatus === "pending_approval").length,
    [strategies]
  );

  // --- Action Handlers ---

  function handleOpenAssignOfficer(c) {
    setAssignOfficerCase(c);
    setSelectedOfficerName(c.assignedOfficer);
  }

  function handleConfirmAssignOfficer() {
    if (!assignOfficerCase) return;
    const prevOfficer = assignOfficerCase.assignedOfficer;
    const dealId = assignOfficerCase.dealId;

    setCases((prev) =>
      prev.map((c) =>
        c.id === assignOfficerCase.id
          ? { ...c, assignedOfficer: selectedOfficerName, lastUpdated: todayIsoDate() }
          : c
      )
    );
    appendTimeline(
      dealId,
      "Recovery officer assigned",
      `Reassigned case from ${prevOfficer} to ${selectedOfficerName}.`,
      "neutral"
    );
    logAudit(
      dealId,
      "Officer Assigned",
      `${assignOfficerCase.id}: ${prevOfficer} → ${selectedOfficerName}.`
    );
    pushToast("Officer assigned", `${dealId} assigned to ${selectedOfficerName}.`);
    setAssignOfficerCase(null);
  }

  function handleOpenUpdateStatus(c) {
    setUpdateStatusCase(c);
    setStatusForm({
      recoveryStatus: c.recoveryStatus,
      selectedStrategy: c.selectedStrategy,
      nextAction: c.nextAction,
      targetActionDate: c.targetActionDate,
      note: "",
    });
  }

  function applyStatusUpdate(targetCase, payload) {
    const statusLabel =
      RECOVERY_STATUS_OPTIONS.find((o) => o.value === payload.recoveryStatus)?.label ||
      payload.recoveryStatus;
    const prevLabel =
      RECOVERY_STATUS_OPTIONS.find((o) => o.value === targetCase.recoveryStatus)?.label ||
      targetCase.recoveryStatus;

    setCases((prev) =>
      prev.map((c) =>
        c.id === targetCase.id
          ? {
              ...c,
              recoveryStatus: payload.recoveryStatus,
              selectedStrategy: payload.selectedStrategy,
              nextAction: payload.nextAction || c.nextAction,
              targetActionDate: payload.targetActionDate || c.targetActionDate,
              lastUpdated: todayIsoDate(),
            }
          : c
      )
    );

    const tone =
      payload.recoveryStatus === "recovered"
        ? "green"
        : payload.recoveryStatus === "legal_action" ||
            payload.recoveryStatus === "collateral_enforcement"
          ? "red"
          : "amber";

    appendTimeline(
      targetCase.dealId,
      `Recovery status updated to ${statusLabel}`,
      payload.note
        ? `${payload.note} (Next: ${payload.nextAction})`
        : `Strategy: ${payload.selectedStrategy}. Next action: ${payload.nextAction}`,
      tone
    );
    logAudit(
      targetCase.dealId,
      "Recovery Status Updated",
      `${targetCase.id}: ${prevLabel} → ${statusLabel}. Strategy: ${payload.selectedStrategy}.`
    );
    pushToast(
      "Recovery status updated",
      `${targetCase.dealId} moved to ${statusLabel}.`
    );
  }

  function handleSubmitStatusForm(e) {
    e.preventDefault();
    if (!updateStatusCase) return;
    const isMajor =
      statusForm.recoveryStatus === "recovered" ||
      statusForm.recoveryStatus === "written_off" ||
      statusForm.recoveryStatus === "legal_action";

    if (isMajor && statusForm.recoveryStatus !== updateStatusCase.recoveryStatus) {
      setPendingStatusConfirm({ targetCase: updateStatusCase, payload: statusForm });
      setUpdateStatusCase(null);
      return;
    }

    applyStatusUpdate(updateStatusCase, statusForm);
    setUpdateStatusCase(null);
  }

  function handleAddCaseNote(dealId, note) {
    appendTimeline(dealId, "Internal note added", note, "neutral");
    logAudit(dealId, "Case Note Added", note);
    pushToast("Note added", `Saved to ${dealId} case timeline.`);
  }

  function handleCreateStrategy(newStrategy) {
    const id = `STR-${100 + strategies.length + 1}`;
    const record = {
      ...newStrategy,
      id,
      submittedBy: "Admin (Ops)",
      submittedAt: todayIsoDate(),
    };
    setStrategies((prev) => [record, ...prev]);
    setCases((prev) =>
      prev.map((c) =>
        c.dealId === newStrategy.dealId
          ? { ...c, selectedStrategy: newStrategy.approach, lastUpdated: todayIsoDate() }
          : c
      )
    );
    appendTimeline(
      newStrategy.dealId,
      `Recovery strategy created (${newStrategy.approach})`,
      `${id}: ${newStrategy.title} (${
        newStrategy.approvalStatus === "pending_approval" ? "Pending Approval" : "Draft"
      }).`,
      "amber"
    );
    logAudit(
      newStrategy.dealId,
      "Strategy Created",
      `${id} (${newStrategy.approach}) saved as ${newStrategy.approvalStatus.replace("_", " ")}.`
    );
    pushToast(
      newStrategy.approvalStatus === "pending_approval"
        ? "Strategy submitted for approval"
        : "Strategy draft saved",
      `${id} · ${newStrategy.dealId}`
    );
  }

  function handleToggleActionItem(strategyId, itemId) {
    setStrategies((prev) =>
      prev.map((s) =>
        s.id === strategyId
          ? {
              ...s,
              actionItems: s.actionItems.map((ai) =>
                ai.id === itemId ? { ...ai, done: !ai.done } : ai
              ),
            }
          : s
      )
    );
  }

  function handleSubmitForApproval(strategyId) {
    const target = strategies.find((s) => s.id === strategyId);
    if (!target) return;
    setStrategies((prev) =>
      prev.map((s) =>
        s.id === strategyId
          ? { ...s, approvalStatus: "pending_approval", submittedAt: todayIsoDate() }
          : s
      )
    );
    appendTimeline(
      target.dealId,
      "Strategy submitted for approval",
      `${target.id} routed for legal & Investment Committee review.`,
      "amber"
    );
    logAudit(
      target.dealId,
      "Strategy Submitted for Approval",
      `${target.id}: Draft → Pending Approval.`
    );
    pushToast("Submitted for approval", `${target.id} routed for review.`, "amber");
  }

  function handleRecordApproval(strategyId, nextStatus) {
    const target = strategies.find((s) => s.id === strategyId);
    if (!target) return;
    setStrategies((prev) =>
      prev.map((s) =>
        s.id === strategyId ? { ...s, approvalStatus: nextStatus } : s
      )
    );
    appendTimeline(
      target.dealId,
      nextStatus === "approved"
        ? "Strategy approval recorded (prototype)"
        : "Strategy rejected",
      `${target.id} (${target.approach}) marked ${nextStatus}.`,
      nextStatus === "approved" ? "green" : "red"
    );
    logAudit(
      target.dealId,
      nextStatus === "approved" ? "Strategy Approved (Prototype)" : "Strategy Rejected",
      `${target.id}: Pending Approval → ${nextStatus}.`
    );
    pushToast(
      nextStatus === "approved" ? "Approval recorded" : "Strategy rejected",
      `${target.id} updated.`,
      nextStatus === "approved" ? "success" : "error"
    );
  }

  function handleAddDocumentToStrategy(strategyId, docs) {
    const target = strategies.find((s) => s.id === strategyId);
    if (!target || !docs.length) return;
    setStrategies((prev) =>
      prev.map((s) =>
        s.id === strategyId ? { ...s, documents: [...s.documents, ...docs] } : s
      )
    );
    logAudit(
      target.dealId,
      "Document Attached",
      `${target.id}: Added ${docs.map((d) => d.name).join(", ")}.`
    );
    pushToast("Documents attached", `Added ${docs.length} file(s) to ${target.id}.`);
  }

  function handleUpdateValuation(dealId, latestValuation, valuationDate, note) {
    const target = cases.find((c) => c.dealId === dealId);
    if (!target) return;
    const prevVal = target.collateral.latestValuation;
    setCases((prev) =>
      prev.map((c) =>
        c.dealId === dealId
          ? {
              ...c,
              collateral: {
                ...c.collateral,
                latestValuation,
                valuationDate,
                docNotes: note || c.collateral.docNotes,
              },
              lastUpdated: todayIsoDate(),
            }
          : c
      )
    );
    appendTimeline(
      dealId,
      "Collateral valuation updated",
      `Valuation adjusted from ${formatMoney(prevVal)} to ${formatMoney(latestValuation)}.`,
      "amber"
    );
    logAudit(
      dealId,
      "Collateral Valuation Updated",
      `Appraisal changed ${formatMoney(prevVal)} → ${formatMoney(latestValuation)} (${valuationDate}).`
    );
    pushToast("Valuation updated", `${dealId} collateral set to ${formatMoney(latestValuation)}.`);
  }

  function handleUpdateLegalProceeding(id, payload) {
    const target = legalProceedings.find((l) => l.id === id);
    if (!target) return;
    setLegalProceedings((prev) =>
      prev.map((l) =>
        l.id === id
          ? {
              ...l,
              status: payload.status,
              nextActionDate: payload.nextActionDate || l.nextActionDate,
              legalExpenses: Number(l.legalExpenses || 0) + Number(payload.additionalExpense || 0),
              notes: payload.notes,
              documents: [...l.documents, ...(payload.newDocs || [])],
            }
          : l
      )
    );
    appendTimeline(
      target.dealId,
      "Legal proceeding updated",
      `${target.caseRef} updated to ${payload.status.replace(/_/g, " ")}.${
        payload.additionalExpense > 0
          ? ` Logged expense: ${formatMoney(payload.additionalExpense)}.`
          : ""
      }`,
      "neutral"
    );
    logAudit(
      target.dealId,
      "Legal Proceeding Updated",
      `${target.caseRef}: Status ${payload.status.replace(/_/g, " ")}. Expense +${formatMoney(
        payload.additionalExpense || 0
      )}.`
    );
    pushToast("Legal update saved", `${target.caseRef} updated.`);
  }

  function handleRecordTransaction(entry) {
    const id = `RTX-${9000 + transactions.length + 1}`;
    const record = { ...entry, id, verificationStatus: "pending_verification" };
    setTransactions((prev) => [record, ...prev]);
    appendTimeline(
      entry.dealId,
      "Recovery transaction logged",
      `${id}: ${formatMoney(entry.grossAmount)} gross (${entry.source}) — Pending Verification.`,
      "amber"
    );
    logAudit(
      entry.dealId,
      "Recovery Transaction Logged",
      `${id}: ${formatMoney(entry.grossAmount)} gross, net est. ${formatMoney(entry.netAmount)}.`
    );
    pushToast(
      "Recovery entry logged (simulated)",
      `${id} queued for treasury verification.`,
      "amber"
    );
  }

  function handleVerifyTransaction(txId) {
    const target = transactions.find((t) => t.id === txId);
    if (!target) return;
    setTransactions((prev) =>
      prev.map((t) =>
        t.id === txId ? { ...t, verificationStatus: "verified" } : t
      )
    );
    appendTimeline(
      target.dealId,
      "Recovery receipt verified (simulated)",
      `${txId}: ${formatMoney(target.grossAmount)} gross confirmed against receipt record.`,
      "green"
    );
    logAudit(
      target.dealId,
      "Recovery Receipt Verified",
      `${txId}: Pending Verification → Verified (${formatMoney(target.netAmount)} net).`
    );
    pushToast("Receipt verified (simulated)", `${txId} marked Verified.`);
  }

  function handlePublishUpdate(entry) {
    const id = `UPD-${300 + investorUpdates.length + 1}`;
    const targetCase = cases.find((c) => c.dealId === entry.dealId);
    const record = {
      ...entry,
      id,
      publishedAt: todayIsoDate(),
      publishedBy: "Admin (Ops)",
    };
    setInvestorUpdates((prev) => [record, ...prev]);
    setCases((prev) =>
      prev.map((c) =>
        c.dealId === entry.dealId
          ? {
              ...c,
              lastInvestorUpdate: todayIsoDate(),
              communicationStatus: "up_to_date",
              lastUpdated: todayIsoDate(),
            }
          : c
      )
    );
    appendTimeline(
      entry.dealId,
      "Investor recovery update published",
      `${id}: "${entry.title}" shared with ${targetCase?.affectedInvestors ?? 0} affected investors.`,
      "neutral"
    );
    logAudit(
      entry.dealId,
      "Investor Update Published",
      `${id} published to ${targetCase?.affectedInvestors ?? 0} investors (simulated feed).`
    );
    pushToast("Investor update published", `${id} added to simulated investor feed.`);
  }

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-wrap items-start justify-between gap-3 px-0.5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#141416]">
            Default Management &amp; Recovery
          </h1>
          <p className="mt-1 text-sm text-[#5c5f66]">
            Monitor defaulted loans, coordinate recovery actions and manage investor
            recovery updates.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e6e6eb] bg-white px-3 py-1 text-[11px] font-medium text-[#5c5f66]">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#d97706]" />
          Prototype · Mock Data · No Live Transfers
        </span>
      </div>

      {/* Secondary Navigation Tabs */}
      <div className="border-b border-[#e6e6eb]">
        <div
          role="tablist"
          aria-label="Default management and recovery sections"
          className="flex gap-1 overflow-x-auto pb-px"
        >
          {SUB_TABS.map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            const badge =
              tab.id === "defaulted"
                ? activeDefaultCount
                : tab.id === "strategies" && pendingApprovalsCount > 0
                  ? pendingApprovalsCount
                  : null;

            return (
              <button
                key={tab.id}
                id={`recovery-subtab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`relative inline-flex shrink-0 items-center gap-2 whitespace-nowrap px-3.5 py-2.5 text-xs font-medium transition ${
                  selected
                    ? "text-[#141416] after:absolute after:inset-x-0 after:bottom-0 after:border-b-2 after:border-[#141416]"
                    : "text-[#5c5f66] hover:text-[#141416]"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>{tab.label}</span>
                {badge !== null && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                      tab.id === "defaulted"
                        ? "bg-[#fce8e6] text-[#b42318]"
                        : "bg-[#fef7e0] text-[#9a5b00]"
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Panels */}
      <div role="tabpanel" aria-labelledby={`recovery-subtab-${activeTab}`}>
        {activeTab === "overview" && (
          <RecoveryOverviewTab
            cases={cases}
            transactions={transactions}
            auditLog={auditLog}
            onNavigateTab={setActiveTab}
            onViewCase={(c) => setSelectedCaseId(c.id)}
          />
        )}

        {activeTab === "defaulted" && (
          <DefaultedDealsTab
            cases={cases}
            highlightedDealId={highlightedDealId}
            onViewCase={(c) => setSelectedCaseId(c.id)}
          />
        )}

        {activeTab === "cases" && (
          <RecoveryCasesTab
            cases={cases}
            officers={RECOVERY_OFFICERS}
            onViewCase={(c) => setSelectedCaseId(c.id)}
            onOpenUpdateStatus={handleOpenUpdateStatus}
            onOpenAssignOfficer={handleOpenAssignOfficer}
          />
        )}

        {activeTab === "strategies" && (
          <RecoveryStrategiesTab
            strategies={strategies}
            cases={cases}
            officers={RECOVERY_OFFICERS}
            initialCreateDealId={createStrategyDealId}
            onClearInitialCreate={() => setCreateStrategyDealId(null)}
            onCreateStrategy={handleCreateStrategy}
            onToggleActionItem={handleToggleActionItem}
            onSubmitForApproval={handleSubmitForApproval}
            onRecordApproval={handleRecordApproval}
            onAddDocumentToStrategy={handleAddDocumentToStrategy}
          />
        )}

        {activeTab === "collateral" && (
          <CollateralLegalTab
            cases={cases}
            legalProceedings={legalProceedings}
            onUpdateValuation={handleUpdateValuation}
            onUpdateLegalProceeding={handleUpdateLegalProceeding}
          />
        )}

        {activeTab === "funds" && (
          <RecoveredFundsTab
            cases={cases}
            transactions={transactions}
            onRecordTransaction={handleRecordTransaction}
            onVerifyTransaction={handleVerifyTransaction}
          />
        )}

        {activeTab === "updates" && (
          <InvestorUpdatesTab
            cases={cases}
            investorUpdates={investorUpdates}
            onPublishUpdate={handlePublishUpdate}
          />
        )}

        {activeTab === "history" && (
          <HistoryReportsTab
            cases={cases}
            transactions={transactions}
            auditLog={auditLog}
            onExportNotice={(title, msg) => pushToast(title, msg)}
          />
        )}
      </div>

      {/* Default Case Detail Side Panel */}
      <DefaultCaseDetailDrawer
        recoveryCase={selectedCase}
        onClose={() => setSelectedCaseId(null)}
        onOpenUpdateStatus={handleOpenUpdateStatus}
        onOpenAssignOfficer={handleOpenAssignOfficer}
        onOpenCreateStrategy={(dealId) => {
          setSelectedCaseId(null);
          setCreateStrategyDealId(dealId);
          setActiveTab("strategies");
        }}
        onAddNote={handleAddCaseNote}
      />

      {/* Assign Officer Modal */}
      <RecoveryModal
        open={Boolean(assignOfficerCase)}
        onClose={() => setAssignOfficerCase(null)}
        maxWidth="max-w-md"
        title="Assign Recovery Officer"
        subtitle={
          assignOfficerCase
            ? `${assignOfficerCase.id} · ${assignOfficerCase.dealId} (${assignOfficerCase.dealName})`
            : ""
        }
        footer={
          <>
            <button
              type="button"
              onClick={() => setAssignOfficerCase(null)}
              className="rounded-lg border border-[#d0d5dd] bg-white px-4 py-2 text-xs font-medium text-[#344054]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmAssignOfficer}
              className="rounded-lg bg-[#141416] px-4 py-2 text-xs font-medium text-white hover:bg-[#2a2a30]"
            >
              Save Assignment
            </button>
          </>
        }
      >
        <fieldset className="space-y-2">
          <legend className="mb-2 text-xs font-medium text-[#344054]">
            Select Responsible Officer
          </legend>
          {RECOVERY_OFFICERS.map((off) => (
            <label
              key={off.id}
              className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-xs transition ${
                selectedOfficerName === off.name
                  ? "border-[#141416] bg-[#f8f9fb]"
                  : "border-[#e6e6eb] bg-white hover:bg-[#f8f9fb]"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <input
                  type="radio"
                  name="assigned-officer"
                  value={off.name}
                  checked={selectedOfficerName === off.name}
                  onChange={() => setSelectedOfficerName(off.name)}
                  className="accent-[#141416]"
                />
                <span>
                  <span className="block font-medium text-[#141416]">{off.name}</span>
                  <span className="block text-[11px] text-[#757882]">{off.role}</span>
                </span>
              </span>
            </label>
          ))}
        </fieldset>
      </RecoveryModal>

      {/* Update Recovery Status Modal */}
      <RecoveryModal
        open={Boolean(updateStatusCase)}
        onClose={() => setUpdateStatusCase(null)}
        maxWidth="max-w-lg"
        title="Update Recovery Status"
        subtitle={
          updateStatusCase
            ? `${updateStatusCase.id} · ${updateStatusCase.dealId}`
            : ""
        }
        footer={
          <>
            <button
              type="button"
              onClick={() => setUpdateStatusCase(null)}
              className="rounded-lg border border-[#d0d5dd] bg-white px-4 py-2 text-xs font-medium text-[#344054]"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="update-recovery-status-form"
              className="rounded-lg bg-[#141416] px-4 py-2 text-xs font-medium text-white hover:bg-[#2a2a30]"
            >
              Update Case
            </button>
          </>
        }
      >
        <form
          id="update-recovery-status-form"
          onSubmit={handleSubmitStatusForm}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="upd-case-status" className="block text-xs font-medium text-[#344054]">
                Recovery Status
              </label>
              <select
                id="upd-case-status"
                value={statusForm.recoveryStatus}
                onChange={(e) =>
                  setStatusForm((p) => ({ ...p, recoveryStatus: e.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
              >
                {RECOVERY_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="upd-case-strategy" className="block text-xs font-medium text-[#344054]">
                Selected Strategy
              </label>
              <select
                id="upd-case-strategy"
                value={statusForm.selectedStrategy}
                onChange={(e) =>
                  setStatusForm((p) => ({ ...p, selectedStrategy: e.target.value }))
                }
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
            <label htmlFor="upd-case-next" className="block text-xs font-medium text-[#344054]">
              Next Action
            </label>
            <input
              id="upd-case-next"
              type="text"
              value={statusForm.nextAction}
              onChange={(e) => setStatusForm((p) => ({ ...p, nextAction: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
            />
          </div>

          <div>
            <label htmlFor="upd-case-date" className="block text-xs font-medium text-[#344054]">
              Target Action Date
            </label>
            <input
              id="upd-case-date"
              type="date"
              value={statusForm.targetActionDate}
              onChange={(e) =>
                setStatusForm((p) => ({ ...p, targetActionDate: e.target.value }))
              }
              className="mt-1 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
            />
          </div>

          <div>
            <label htmlFor="upd-case-note" className="block text-xs font-medium text-[#344054]">
              Status Change Note (optional)
            </label>
            <textarea
              id="upd-case-note"
              rows={2}
              value={statusForm.note}
              onChange={(e) => setStatusForm((p) => ({ ...p, note: e.target.value }))}
              placeholder="Document reason, approval reference, or counsel directive..."
              className="mt-1 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
            />
          </div>
        </form>
      </RecoveryModal>

      {/* Confirmation Dialog for Major Status Transitions */}
      <ConfirmDialog
        open={Boolean(pendingStatusConfirm)}
        title="Confirm recovery status change?"
        message={
          pendingStatusConfirm
            ? `Change ${pendingStatusConfirm.targetCase.dealId} to "${
                RECOVERY_STATUS_OPTIONS.find(
                  (o) => o.value === pendingStatusConfirm.payload.recoveryStatus
                )?.label
              }"? Ensure supporting documentation and required legal/committee approvals are logged.`
            : ""
        }
        confirmLabel="Confirm Status Change"
        tone={
          pendingStatusConfirm?.payload.recoveryStatus === "recovered"
            ? "green"
            : "danger"
        }
        onCancel={() => setPendingStatusConfirm(null)}
        onConfirm={() => {
          applyStatusUpdate(
            pendingStatusConfirm.targetCase,
            pendingStatusConfirm.payload
          );
          setPendingStatusConfirm(null);
        }}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
