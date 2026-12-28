"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { INITIAL_INVESTORS, INITIAL_INVESTOR_AUDIT_LOG } from "./investorMockData";
import {
  computeInvestmentSummary,
  nowTimestamp,
  todayIsoDate,
} from "./investorUtils";
import {
  CompactStatCard,
  ConfirmActionDialog,
  RequestDocumentsDialog,
  ToastStack,
} from "./InvestorPrimitives";
import InvestorDirectoryTab from "./InvestorDirectoryTab";
import InvestorAuditLogTab from "./InvestorAuditLogTab";
import InvestorProfileDrawer from "./InvestorProfileDrawer";
import { formatCurrency } from "@/lib/formatters";

export default function AdminInvestorManagementPanel() {
  const [investors, setInvestors] = useState(INITIAL_INVESTORS);
  const [auditLog, setAuditLog] = useState(INITIAL_INVESTOR_AUDIT_LOG);
  const [view, setView] = useState("directory");

  // Directory filters
  const [search, setSearch] = useState("");
  const [kycFilter, setKycFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [accountFilter, setAccountFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("all");

  // Selected investor & navigation order
  const [selectedInvestorId, setSelectedInvestorId] = useState(null);
  const [navigationOrder, setNavigationOrder] = useState(() =>
    INITIAL_INVESTORS.map((i) => i.id)
  );
  const [profileTab, setProfileTab] = useState("overview");

  // Action dialogs
  const [confirmState, setConfirmState] = useState(null);
  const [requestDocsTarget, setRequestDocsTarget] = useState(null);

  // Toasts
  const [toasts, setToasts] = useState([]);
  const toastCounter = useRef(0);

  const pushToast = useCallback((title, message = "", type = "success") => {
    const id = `inv-toast-${Date.now()}-${++toastCounter.current}`;
    setToasts((prev) => [...prev.slice(-3), { id, title, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const appendAudit = useCallback((investorId, investorName, action, change, details) => {
    setAuditLog((prev) => [
      {
        id: `IAUD-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        timestamp: nowTimestamp(),
        actor: "Admin (Ops)",
        investorId,
        investorName,
        action,
        change,
        details,
      },
      ...prev,
    ]);
  }, []);

  const stats = useMemo(() => {
    let verified = 0;
    let pending = 0;
    let active = 0;
    let flagged = 0;
    let totalVolume = 0;

    for (const inv of investors) {
      if (inv.kycStatus === "verified") verified += 1;
      if (["pending", "under_review", "action_required"].includes(inv.kycStatus)) {
        pending += 1;
      }
      if (inv.accountStatus === "active") active += 1;
      if (inv.accountStatus === "flagged") flagged += 1;
      totalVolume += computeInvestmentSummary(inv).totalInvested;
    }

    return {
      total: investors.length,
      verified,
      pending,
      totalVolume,
      active,
      flagged,
    };
  }, [investors]);

  const selectedInvestor = useMemo(
    () => investors.find((inv) => inv.id === selectedInvestorId) || null,
    [investors, selectedInvestorId]
  );

  const selectedIndex = useMemo(() => {
    if (!selectedInvestorId) return -1;
    return navigationOrder.indexOf(selectedInvestorId);
  }, [navigationOrder, selectedInvestorId]);

  const selectedAuditEntries = useMemo(() => {
    if (!selectedInvestorId) return [];
    return auditLog.filter((entry) => entry.investorId === selectedInvestorId);
  }, [auditLog, selectedInvestorId]);

  function clearFilters() {
    setSearch("");
    setKycFilter("all");
    setTypeFilter("all");
    setAccountFilter("all");
    setDateFilter("all");
  }

  function handleOpenInvestor(id, orderIds) {
    if (Array.isArray(orderIds) && orderIds.length > 0) {
      setNavigationOrder(orderIds);
    } else {
      setNavigationOrder(investors.map((i) => i.id));
    }
    setSelectedInvestorId(id);
  }

  function handleTriggerAction(actionType, investor) {
    if (actionType === "request_docs") {
      setRequestDocsTarget(investor);
      return;
    }

    if (actionType === "approve_kyc") {
      setConfirmState({
        actionType,
        investor,
        title: "Approve KYC Verification?",
        message: `Confirm identity verification approval for ${investor.name} (${investor.id}).`,
        notice:
          investor.investorType !== "retail"
            ? "Accreditation verification is tracked separately and is not automatically changed by approving identity KYC."
            : "Identity, address, and AML review will be marked approved and an email confirmation will be queued.",
        confirmLabel: "Approve KYC",
        tone: "green",
        requireReason: false,
      });
      return;
    }

    if (actionType === "reject_kyc") {
      setConfirmState({
        actionType,
        investor,
        title: "Reject KYC Verification?",
        message: `Rejecting KYC will prevent ${investor.name} from subscribing to new deals until resolved.`,
        notice: "A decision notice will be logged in the investor's communication history.",
        confirmLabel: "Reject KYC",
        tone: "danger",
        requireReason: true,
        reasonLabel: "Rejection Reason",
        reasonPlaceholder: "e.g., Identity document expired or name mismatch...",
      });
      return;
    }

    if (actionType === "flag_account") {
      setConfirmState({
        actionType,
        investor,
        title: "Flag Account for Review?",
        message: `Flag ${investor.name} (${investor.id}) for compliance attention.`,
        notice: "Flagging surfaces the account in the compliance queue without canceling existing investments.",
        confirmLabel: "Flag Account",
        tone: "amber",
        requireReason: true,
        reasonLabel: "Compliance Reason",
        reasonPlaceholder: "e.g., Unusual login location or AML match requiring review...",
      });
      return;
    }

    if (actionType === "clear_flag") {
      setConfirmState({
        actionType,
        investor,
        title: "Clear Compliance Flag?",
        message: `Return ${investor.name} (${investor.id}) to active standing after completing review.`,
        confirmLabel: "Clear Flag",
        tone: "green",
        requireReason: false,
      });
      return;
    }

    if (actionType === "suspend_account") {
      const heldAmount = computeInvestmentSummary(investor).totalInvested;
      setConfirmState({
        actionType,
        investor,
        title: "Suspend Investor Account?",
        message: `Suspend new platform activity and subscriptions for ${investor.name} (${investor.id}).`,
        notice:
          heldAmount > 0
            ? `Contractual safeguard: ${formatCurrency(heldAmount)} in existing investments and all contractual repayment rights will remain preserved.`
            : "Account suspension restricts new investments and can be reversed at any time.",
        confirmLabel: "Suspend Account",
        tone: "danger",
        requireReason: true,
        reasonLabel: "Suspension Reason",
        reasonPlaceholder: "e.g., Pending updated beneficial ownership documentation...",
      });
      return;
    }

    if (actionType === "reactivate_account") {
      setConfirmState({
        actionType,
        investor,
        title: "Reactivate Investor Account?",
        message: `Restore full active status for ${investor.name} (${investor.id}).`,
        confirmLabel: "Reactivate Account",
        tone: "green",
        requireReason: false,
      });
    }
  }

  function handleConfirmAction(reason) {
    if (!confirmState) return;
    const { actionType, investor } = confirmState;
    const today = todayIsoDate();
    const stamp = nowTimestamp();

    setInvestors((prev) =>
      prev.map((inv) => {
        if (inv.id !== investor.id) return inv;

        if (actionType === "approve_kyc") {
          return {
            ...inv,
            kycStatus: "verified",
            compliance: {
              ...inv.compliance,
              identity: { ...inv.compliance.identity, status: "verified", verifiedAt: today },
              address: { ...inv.compliance.address, status: "verified", verifiedAt: today },
              aml: {
                ...inv.compliance.aml,
                status: inv.compliance.aml.status === "pending" ? "clear" : inv.compliance.aml.status,
                lastScreened: today,
              },
              history: [
                { id: `vh-${Date.now()}`, date: today, actor: "Admin (Ops)", event: "Identity KYC approved. Accreditation evaluated independently." },
                ...inv.compliance.history,
              ],
            },
            communications: [
              { id: `cm-${Date.now()}`, date: today, purpose: "KYC Decision", subject: "Your Accrelith identity verification is approved", channel: "Email", status: "queued" },
              ...inv.communications,
            ],
          };
        }

        if (actionType === "reject_kyc") {
          return {
            ...inv,
            kycStatus: "rejected",
            compliance: {
              ...inv.compliance,
              identity: { ...inv.compliance.identity, status: "rejected" },
              history: [
                { id: `vh-${Date.now()}`, date: today, actor: "Admin (Ops)", event: `KYC rejected: ${reason}` },
                ...inv.compliance.history,
              ],
            },
            communications: [
              { id: `cm-${Date.now()}`, date: today, purpose: "KYC Decision", subject: `Verification declined — ${reason.slice(0, 64)}`, channel: "Email", status: "queued" },
              ...inv.communications,
            ],
          };
        }

        if (actionType === "flag_account") {
          return {
            ...inv,
            accountStatus: "flagged",
            complianceAlerts: [
              { id: `ca-${Date.now()}`, severity: "high", title: "Flagged by administrator", detail: reason },
              ...inv.complianceAlerts,
            ],
            notes: [
              { id: `n-${Date.now()}`, author: "Admin (Ops)", date: stamp, text: `Account flagged: ${reason}` },
              ...inv.notes,
            ],
          };
        }

        if (actionType === "clear_flag") {
          return {
            ...inv,
            accountStatus: "active",
            notes: [
              { id: `n-${Date.now()}`, author: "Admin (Ops)", date: stamp, text: "Compliance flag cleared; account returned to active standing." },
              ...inv.notes,
            ],
          };
        }

        if (actionType === "suspend_account") {
          return {
            ...inv,
            accountStatus: "suspended",
            complianceAlerts: [
              {
                id: `ca-${Date.now()}`,
                severity: "high",
                title: "Account suspended",
                detail: `${reason} Existing investments and contractual repayment rights remain preserved.`,
              },
              ...inv.complianceAlerts,
            ],
            communications: [
              { id: `cm-${Date.now()}`, date: today, purpose: "Account Notice", subject: "Account temporarily suspended — new subscriptions paused", channel: "Email", status: "queued" },
              ...inv.communications,
            ],
          };
        }

        if (actionType === "reactivate_account") {
          return {
            ...inv,
            accountStatus: "active",
            communications: [
              { id: `cm-${Date.now()}`, date: today, purpose: "Account Notice", subject: "Your Accrelith account has been reactivated", channel: "Email", status: "queued" },
              ...inv.communications,
            ],
          };
        }

        return inv;
      })
    );

    const auditMap = {
      approve_kyc: { action: "KYC Approved", change: `${investor.kycStatus} → verified`, detail: "Identity KYC approved (accreditation remains separate)." },
      reject_kyc: { action: "KYC Rejected", change: `${investor.kycStatus} → rejected`, detail: reason },
      flag_account: { action: "Account Flagged", change: `${investor.accountStatus} → flagged`, detail: reason },
      clear_flag: { action: "Flag Cleared", change: `${investor.accountStatus} → active`, detail: "Compliance flag cleared following review." },
      suspend_account: { action: "Account Suspended", change: `${investor.accountStatus} → suspended`, detail: `${reason} Existing investments and repayment rights preserved.` },
      reactivate_account: { action: "Account Reactivated", change: `${investor.accountStatus} → active`, detail: "Full account access restored." },
    };

    const meta = auditMap[actionType];
    if (meta) {
      appendAudit(investor.id, investor.name, meta.action, meta.change, meta.detail);
      pushToast(meta.action, `${investor.name} (${investor.id}) updated.`, actionType === "reject_kyc" || actionType === "suspend_account" ? "amber" : "success");
    }

    setConfirmState(null);
  }

  function handleSubmitRequestDocs({ docs, message }) {
    if (!requestDocsTarget) return;
    const investor = requestDocsTarget;
    const today = todayIsoDate();
    const docSummary = `${docs.length} document${docs.length === 1 ? "" : "s"} requested: ${docs.join("; ")}`;

    setInvestors((prev) =>
      prev.map((inv) => {
        if (inv.id !== investor.id) return inv;
        const nextKyc = inv.kycStatus === "verified" ? inv.kycStatus : "action_required";
        return {
          ...inv,
          kycStatus: nextKyc,
          compliance: {
            ...inv.compliance,
            history: [
              { id: `vh-${Date.now()}`, date: today, actor: "Admin (Ops)", event: docSummary },
              ...inv.compliance.history,
            ],
          },
          communications: [
            {
              id: `cm-${Date.now()}`,
              date: today,
              purpose: "Document Request",
              subject: message || `Action required: Upload ${docs[0]}`,
              channel: "Email",
              status: "queued",
            },
            ...inv.communications,
          ],
        };
      })
    );

    appendAudit(
      investor.id,
      investor.name,
      "Documents Requested",
      investor.kycStatus === "verified" ? "Verified (docs requested)" : `${investor.kycStatus} → action_required`,
      message ? `${docSummary}. Note: ${message}` : docSummary
    );
    pushToast("Document request sent", `Queued email notification to ${investor.email}.`);
    setRequestDocsTarget(null);
  }

  function handleAddNote(investorId, text) {
    const investor = investors.find((i) => i.id === investorId);
    if (!investor) return;
    const stamp = nowTimestamp();
    setInvestors((prev) =>
      prev.map((inv) =>
        inv.id === investorId
          ? {
              ...inv,
              notes: [{ id: `n-${Date.now()}`, author: "Admin (Ops)", date: stamp, text }, ...inv.notes],
            }
          : inv
      )
    );
    appendAudit(investor.id, investor.name, "Internal Note Added", "Note recorded", text);
    pushToast("Note saved", `Added internal note for ${investor.name}.`);
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div>
          <h1 className="text-2xl font-semibold text-[#141416] sm:text-3xl">
            Investor Management
          </h1>
          <p className="mt-1 text-sm text-[#5c5f66]">
            Review investor profiles, KYC & accreditation status, holdings, and compliance actions.
          </p>
        </div>
        <span className="inline-flex items-center rounded-full border border-[#e6e6eb] bg-white px-3 py-1 text-[11px] font-medium text-[#5c5f66]">
          Sample dataset · Prototype
        </span>
      </div>

      {/* 1. Investor Overview (6 compact stats) */}
      <section aria-label="Investor overview statistics" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <CompactStatCard
          label="Total Investors"
          value={stats.total}
          hint="All registered"
          active={view === "directory" && kycFilter === "all" && accountFilter === "all"}
          onClick={() => {
            setView("directory");
            clearFilters();
          }}
        />
        <CompactStatCard
          label="Verified Investors"
          value={stats.verified}
          tone="green"
          hint="KYC approved"
          active={view === "directory" && kycFilter === "verified"}
          onClick={() => {
            setView("directory");
            setAccountFilter("all");
            setKycFilter((prev) => (prev === "verified" ? "all" : "verified"));
          }}
        />
        <CompactStatCard
          label="Pending Verification"
          value={stats.pending}
          tone={stats.pending > 0 ? "amber" : "default"}
          hint="Open KYC queue"
          active={view === "directory" && kycFilter === "open_queue"}
          onClick={() => {
            setView("directory");
            setAccountFilter("all");
            setKycFilter((prev) => (prev === "open_queue" ? "all" : "open_queue"));
          }}
        />
        <CompactStatCard
          label="Total Volume"
          value={formatCurrency(stats.totalVolume)}
          hint="Allocated capital"
        />
        <CompactStatCard
          label="Active Investors"
          value={stats.active}
          hint="Active accounts"
          active={view === "directory" && accountFilter === "active" && kycFilter === "all"}
          onClick={() => {
            setView("directory");
            setKycFilter("all");
            setAccountFilter((prev) => (prev === "active" ? "all" : "active"));
          }}
        />
        <CompactStatCard
          label="Flagged Accounts"
          value={stats.flagged}
          tone={stats.flagged > 0 ? "red" : "default"}
          hint="Needs review"
          active={view === "directory" && accountFilter === "flagged"}
          onClick={() => {
            setView("directory");
            setKycFilter("all");
            setAccountFilter((prev) => (prev === "flagged" ? "all" : "flagged"));
          }}
        />
      </section>

      {/* Sub-navigation: Directory / Audit Log */}
      <div className="border-b border-[#e6e6eb]">
        <div role="tablist" aria-label="Investor management views" className="flex gap-6 overflow-x-auto">
          <button
            id="inv-view-tab-directory"
            type="button"
            role="tab"
            aria-selected={view === "directory"}
            onClick={() => setView("directory")}
            className={`shrink-0 border-b-2 pb-2.5 text-sm font-medium transition ${
              view === "directory"
                ? "border-[#141416] text-[#141416]"
                : "border-transparent text-[#5c5f66] hover:text-[#141416]"
            }`}
          >
            Investor Directory
            <span className="ml-2 rounded-full bg-[#f4f5f7] px-2 py-0.5 text-[11px] text-[#5c5f66] tabular-nums">
              {investors.length}
            </span>
          </button>
          <button
            id="inv-view-tab-audit"
            type="button"
            role="tab"
            aria-selected={view === "audit"}
            onClick={() => setView("audit")}
            className={`shrink-0 border-b-2 pb-2.5 text-sm font-medium transition ${
              view === "audit"
                ? "border-[#141416] text-[#141416]"
                : "border-transparent text-[#5c5f66] hover:text-[#141416]"
            }`}
          >
            Audit Trail
            <span className="ml-2 rounded-full bg-[#f4f5f7] px-2 py-0.5 text-[11px] text-[#5c5f66] tabular-nums">
              {auditLog.length}
            </span>
          </button>
        </div>
      </div>

      {/* View Panels */}
      <div role="tabpanel" aria-labelledby="inv-view-tab-directory" hidden={view !== "directory"}>
        <InvestorDirectoryTab
          investors={investors}
          search={search}
          onSearchChange={setSearch}
          kycFilter={kycFilter}
          onKycFilterChange={setKycFilter}
          typeFilter={typeFilter}
          onTypeFilterChange={setTypeFilter}
          accountFilter={accountFilter}
          onAccountFilterChange={setAccountFilter}
          dateFilter={dateFilter}
          onDateFilterChange={setDateFilter}
          onClearFilters={clearFilters}
          onViewInvestor={handleOpenInvestor}
        />
      </div>

      <div role="tabpanel" aria-labelledby="inv-view-tab-audit" hidden={view !== "audit"}>
        <InvestorAuditLogTab
          auditLog={auditLog}
          onSelectInvestor={(id) => handleOpenInvestor(id)}
        />
      </div>

      {/* Investor Profile Side Drawer */}
      <InvestorProfileDrawer
        key={selectedInvestor?.id || "none"}
        investor={selectedInvestor}
        investorIndex={selectedIndex}
        totalInList={navigationOrder.length}
        activeTab={profileTab}
        onTabChange={setProfileTab}
        onPrev={() => {
          if (selectedIndex > 0) setSelectedInvestorId(navigationOrder[selectedIndex - 1]);
        }}
        onNext={() => {
          if (selectedIndex < navigationOrder.length - 1) {
            setSelectedInvestorId(navigationOrder[selectedIndex + 1]);
          }
        }}
        auditEntries={selectedAuditEntries}
        onClose={() => setSelectedInvestorId(null)}
        onTriggerAction={handleTriggerAction}
        onAddNote={handleAddNote}
      />

      {/* Confirmation Dialog for Sensitive Actions */}
      <ConfirmActionDialog
        open={Boolean(confirmState)}
        title={confirmState?.title}
        message={confirmState?.message}
        notice={confirmState?.notice}
        confirmLabel={confirmState?.confirmLabel}
        tone={confirmState?.tone}
        requireReason={confirmState?.requireReason}
        reasonLabel={confirmState?.reasonLabel}
        reasonPlaceholder={confirmState?.reasonPlaceholder}
        onConfirm={handleConfirmAction}
        onCancel={() => setConfirmState(null)}
      />

      {/* Request Documents Dialog */}
      <RequestDocumentsDialog
        key={requestDocsTarget?.id || "req-none"}
        open={Boolean(requestDocsTarget)}
        investorName={requestDocsTarget?.name || ""}
        onSubmit={handleSubmitRequestDocs}
        onCancel={() => setRequestDocsTarget(null)}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
