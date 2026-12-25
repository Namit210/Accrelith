"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import {
  INITIAL_ACTIVITIES,
  INITIAL_COLLECTION_TREND,
  INITIAL_HISTORY,
  INITIAL_PARTIAL_REPAYMENTS,
  INITIAL_PAYOUTS,
  INITIAL_REPAYMENT_SCHEDULE,
  INITIAL_VERIFICATIONS,
  INITIAL_WATERFALL_ALLOCATIONS,
} from "./repaymentMockData";
import { formatMoney, nowTimestamp } from "./repaymentUtils";
import { ToastRegion } from "./RepaymentPrimitives";
import RepaymentOverviewTab from "./RepaymentOverviewTab";
import RepaymentScheduleTab from "./RepaymentScheduleTab";
import PaymentVerificationTab from "./PaymentVerificationTab";
import RepaymentAllocationTab from "./RepaymentAllocationTab";
import InvestorPayoutsTab from "./InvestorPayoutsTab";
import PartialRepaymentsTab from "./PartialRepaymentsTab";
import RepaymentHistoryTab from "./RepaymentHistoryTab";

const SUB_TABS = [
  { id: "overview", label: "Overview" },
  { id: "schedule", label: "Repayment Schedule" },
  { id: "verification", label: "Payment Verification" },
  { id: "allocation", label: "Repayment Allocation" },
  { id: "payouts", label: "Investor Payouts" },
  { id: "partials", label: "Partial Repayments" },
  { id: "history", label: "Repayment History" },
];

export default function AdminRepaymentManagementPanel({ onOpenRecoveryModule }) {
  const [activeSubTab, setActiveSubTab] = useState("overview");
  const [schedule, setSchedule] = useState(INITIAL_REPAYMENT_SCHEDULE);
  const [verifications, setVerifications] = useState(INITIAL_VERIFICATIONS);
  const [allocations, setAllocations] = useState(INITIAL_WATERFALL_ALLOCATIONS);
  const [payouts, setPayouts] = useState(INITIAL_PAYOUTS);
  const [partials, setPartials] = useState(INITIAL_PARTIAL_REPAYMENTS);
  const [history, setHistory] = useState(INITIAL_HISTORY);
  const [activities, setActivities] = useState(INITIAL_ACTIVITIES);
  const [toasts, setToasts] = useState([]);
  const toastCounter = useRef(0);

  const pushToast = useCallback((title, message = "", type = "success") => {
    const id = `toast-${Date.now()}-${++toastCounter.current}`;
    setToasts((prev) => [...prev.slice(-3), { id, title, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const prependActivity = useCallback((tone, category, title, detail) => {
    setActivities((prev) => [
      {
        id: `ACT-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: nowTimestamp(),
        category,
        title,
        detail,
        tone,
      },
      ...prev,
    ]);
  }, []);

  const pendingVerificationCount = useMemo(
    () => verifications.filter((v) => v.verificationStatus === "pending").length,
    [verifications]
  );

  const failedPayoutCount = useMemo(
    () => payouts.filter((p) => p.payoutStatus === "failed").length,
    [payouts]
  );

  const openPartialCount = useMemo(
    () => partials.filter((pt) => pt.outstandingAmount > 0).length,
    [partials]
  );

  function handleOpenRecovery(dealId) {
    if (onOpenRecoveryModule) {
      onOpenRecoveryModule(dealId);
    }
    pushToast(
      "Handoff to Default Management & Recovery",
      dealId
        ? `${dealId} flagged for recovery outside Repayment Management.`
        : "Opening Default Management & Recovery workflow.",
      "warning"
    );
  }

  function handleVerifyPayment(verId, remarks) {
    const target = verifications.find((v) => v.id === verId);
    if (!target) return;
    const isPartial = target.actualAmountReceived < target.expectedAmount;
    const nextPaymentStatus = isPartial ? "partially_paid" : "paid";

    setVerifications((prev) =>
      prev.map((v) =>
        v.id === verId
          ? {
              ...v,
              verificationStatus: "verified",
              providerFeedStatus: "settled",
              internalRemarks: remarks || v.internalRemarks,
            }
          : v
      )
    );

    setSchedule((prev) =>
      prev.map((s) =>
        s.id === target.scheduleId
          ? {
              ...s,
              receivedAmount: target.actualAmountReceived,
              paymentStatus: nextPaymentStatus,
              allocationStatus: isPartial ? "on_hold" : "pending_allocation",
            }
          : s
      )
    );

    setHistory((prev) => {
      const exists = prev.some((h) => h.transactionId === target.transactionId);
      const eventEntry = {
        ts: nowTimestamp(),
        actor: "Admin (Ops)",
        event: isPartial
          ? `Verified partial receipt (${formatMoney(
              target.actualAmountReceived,
              true
            )}) against bank feed. Remaining balance stays open.${
              remarks ? ` Remarks: ${remarks}` : ""
            }`
          : `Verified full receipt (${formatMoney(
              target.actualAmountReceived,
              true
            )}) against bank feed. Queued for waterfall allocation.${
              remarks ? ` Remarks: ${remarks}` : ""
            }`,
      };
      if (exists) {
        return prev.map((h) =>
          h.transactionId === target.transactionId
            ? {
                ...h,
                verificationStatus: "verified",
                borrowerPaymentStatus: nextPaymentStatus,
                allocationStatus: isPartial ? "on_hold" : "pending_allocation",
                auditTrail: [...h.auditTrail, eventEntry],
              }
            : h
        );
      }
      return [
        {
          id: `HST-${Date.now()}`,
          transactionId: target.transactionId,
          dealId: target.dealId,
          borrowerName: target.borrowerName,
          repaymentDate: target.paymentDate,
          expectedAmount: target.expectedAmount,
          actualAmount: target.actualAmountReceived,
          principal: Math.round(target.actualAmountReceived * 0.72),
          interest: target.actualAmountReceived - Math.round(target.actualAmountReceived * 0.72),
          fees: 0,
          deductions: 0,
          borrowerPaymentStatus: nextPaymentStatus,
          verificationStatus: "verified",
          allocationStatus: isPartial ? "on_hold" : "pending_allocation",
          distributionStatus: "not_started",
          transactionRef: target.bankReference,
          paymentMethod: target.paymentMethod,
          auditTrail: [eventEntry],
        },
        ...prev,
      ];
    });

    prependActivity(
      isPartial ? "orange" : "green",
      "verified",
      isPartial ? "Partial repayment verified" : "Payment verified (simulated)",
      `${target.dealId} • ${target.borrowerName} (${formatMoney(target.actualAmountReceived)})`
    );
    pushToast(
      isPartial ? "Partial payment verified (simulated)" : "Payment verified (simulated)",
      isPartial
        ? `${target.dealId} marked Partially Paid — balance remains open.`
        : `${target.dealId} reconciled and ready for allocation.`
    );
  }

  function handleRejectPayment(verId, remarks) {
    const target = verifications.find((v) => v.id === verId);
    if (!target) return;

    setVerifications((prev) =>
      prev.map((v) =>
        v.id === verId
          ? {
              ...v,
              verificationStatus: "rejected",
              internalRemarks: remarks,
            }
          : v
      )
    );

    setHistory((prev) =>
      prev.map((h) =>
        h.transactionId === target.transactionId
          ? {
              ...h,
              verificationStatus: "rejected",
              auditTrail: [
                ...h.auditTrail,
                {
                  ts: nowTimestamp(),
                  actor: "Admin (Ops)",
                  event: `Payment rejected. Remarks: ${remarks}`,
                },
              ],
            }
          : h
      )
    );

    prependActivity(
      "red",
      "rejected",
      "Submitted payment rejected",
      `${target.dealId} • ${target.transactionId}: ${remarks}`
    );
    pushToast("Payment rejected", `${target.transactionId} flagged with admin remarks.`, "error");
  }

  function handleSaveVerificationRemarks(verId, remarks) {
    setVerifications((prev) =>
      prev.map((v) => (v.id === verId ? { ...v, internalRemarks: remarks } : v))
    );
    pushToast("Internal remarks saved", "Updated reconciliation notes.");
  }

  function handleFinalizeAllocation(allocId) {
    const target = allocations.find((a) => a.id === allocId);
    if (!target) return;

    setAllocations((prev) =>
      prev.map((a) =>
        a.id === allocId
          ? {
              ...a,
              allocationStatus: "allocated",
              investors: a.investors.map((inv) => ({ ...inv, status: "allocated" })),
            }
          : a
      )
    );

    setSchedule((prev) =>
      prev.map((s) =>
        s.dealId === target.dealId && s.expectedAmount === target.totalRepaymentReceived
          ? { ...s, allocationStatus: "allocated" }
          : s
      )
    );

    setPayouts((prev) =>
      prev.map((p) =>
        p.dealId === target.dealId && p.allocationStatus === "pending_allocation"
          ? { ...p, allocationStatus: "allocated" }
          : p
      )
    );

    setHistory((prev) =>
      prev.map((h) =>
        h.transactionId === target.transactionId
          ? {
              ...h,
              allocationStatus: "allocated",
              auditTrail: [
                ...h.auditTrail,
                {
                  ts: nowTimestamp(),
                  actor: "Admin (Ops)",
                  event: `Finalized contractual waterfall allocation (${target.investors.length} investors). Payouts remain separate until approved.`,
                },
              ],
            }
          : h
      )
    );

    prependActivity(
      "violet",
      "allocation",
      "Waterfall allocation finalized",
      `${target.dealId} • ${formatMoney(target.totalRepaymentReceived)} allocated across ${target.investors.length} investors`
    );
    pushToast(
      "Allocation finalized (simulated)",
      `${target.dealId} marked Allocated. Investor Payouts remain Pending.`
    );
  }

  function handleUpdatePayoutStatus(payoutId, nextStatus, isRetry = false) {
    const target = payouts.find((p) => p.id === payoutId);
    if (!target) return;
    const newRef = isRetry
      ? `${target.transactionRef}-R${Math.floor(Math.random() * 90 + 10)}`
      : target.transactionRef;

    setPayouts((prev) =>
      prev.map((p) =>
        p.id === payoutId
          ? {
              ...p,
              payoutStatus: nextStatus,
              transactionRef: newRef,
              failureReason: isRetry ? undefined : p.failureReason,
            }
          : p
      )
    );

    const tone =
      nextStatus === "completed" ? "green" : nextStatus === "failed" ? "red" : "violet";
    const label = isRetry
      ? "Failed payout retried"
      : nextStatus === "approved"
        ? "Investor payout approved"
        : nextStatus === "processing"
          ? "Investor payout initiated"
          : "Investor payout confirmed settled";

    prependActivity(
      tone,
      "payout",
      label,
      `${target.dealId} • ${target.investorName} (${formatMoney(target.totalPayout)})`
    );
    pushToast(`${label} (simulated)`, `${target.investorName} • Ref: ${newRef}`);
  }

  function handleCopyRef(ref) {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(ref).catch(() => {});
    }
    pushToast("Reference copied", ref);
  }

  function handleRecordPartialPayment(partialId, entry) {
    const target = partials.find((pt) => pt.id === partialId);
    if (!target) return;
    const nextReceived = target.receivedAmount + entry.amount;
    const nextOutstanding = Math.max(0, target.expectedAmount - nextReceived);
    // Safeguard: NEVER auto-mark as fully paid; full coverage moves to under_verification.
    const nextStatus = nextOutstanding === 0 ? "under_verification" : "partially_paid";

    setPartials((prev) =>
      prev.map((pt) =>
        pt.id === partialId
          ? {
              ...pt,
              receivedAmount: nextReceived,
              outstandingAmount: nextOutstanding,
              status: nextStatus,
              paymentsLogged: [
                ...pt.paymentsLogged,
                {
                  date: nowTimestamp().slice(0, 10),
                  amount: entry.amount,
                  method: entry.method,
                  reference: entry.reference,
                  note: entry.note,
                },
              ],
            }
          : pt
      )
    );

    setSchedule((prev) =>
      prev.map((s) =>
        s.id === target.scheduleId
          ? {
              ...s,
              receivedAmount: nextReceived,
              paymentStatus: nextStatus,
            }
          : s
      )
    );

    prependActivity(
      "orange",
      "partial",
      "Partial payment recorded",
      `${target.dealId} • +${formatMoney(entry.amount)} (${formatMoney(nextOutstanding)} remaining)`
    );
    pushToast(
      nextOutstanding === 0
        ? "Balance covered — queued for verification"
        : "Partial payment recorded",
      nextOutstanding === 0
        ? `${target.dealId} moved to Under Verification (not auto-settled).`
        : `${target.dealId} outstanding balance updated to ${formatMoney(nextOutstanding, true)}.`
    );
  }

  function handleUpdatePartialRemarks(partialId, remarks) {
    setPartials((prev) =>
      prev.map((pt) => (pt.id === partialId ? { ...pt, adminRemarks: remarks } : pt))
    );
    pushToast("Admin remarks updated", "Saved notes to partial repayment record.");
  }

  return (
    <div className="space-y-6">
      {/* Module Heading */}
      <div className="flex flex-wrap items-start justify-between gap-3 px-1">
        <div>
          <h1 className="text-2xl font-semibold text-[#141416] sm:text-3xl">
            Repayment Management
          </h1>
          <p className="mt-1 text-sm text-[#5c5f66]">
            Monitor borrower repayments, verify incoming payments, allocate funds and manage
            investor distributions.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#fde2b8] bg-[#fffaf0] px-3 py-1 text-[11px] font-medium text-[#92400e]">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#d97706]" />
          UI Prototype • Mock Data • No Live Transfers
        </span>
      </div>

      {/* Horizontal Sub-Navigation Tabs */}
      <div className="border-b border-[#e6e6eb]">
        <div
          role="tablist"
          aria-label="Repayment management sections"
          className="flex gap-1 overflow-x-auto pb-px"
        >
          {SUB_TABS.map((tab) => {
            const selected = activeSubTab === tab.id;
            const badge =
              tab.id === "verification"
                ? pendingVerificationCount
                : tab.id === "payouts"
                  ? failedPayoutCount > 0
                    ? `${failedPayoutCount}!`
                    : null
                  : tab.id === "partials"
                    ? openPartialCount
                    : null;

            return (
              <button
                key={tab.id}
                id={`repayment-subtab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveSubTab(tab.id)}
                className={`relative inline-flex shrink-0 items-center gap-2 whitespace-nowrap px-4 py-2.5 text-xs font-medium transition sm:text-sm ${
                  selected
                    ? "text-[#4b29d6] after:absolute after:inset-x-0 after:bottom-0 after:border-b-2 after:border-[#623cea]"
                    : "text-[#5c5f66] hover:text-[#141416]"
                }`}
              >
                <span>{tab.label}</span>
                {badge !== null && badge !== 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                      tab.id === "payouts" && failedPayoutCount > 0
                        ? "bg-[#fce8e6] text-[#c5221f]"
                        : selected
                          ? "bg-[#f2ecff] text-[#4b29d6]"
                          : "bg-[#f1f3f4] text-[#5c5f66]"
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

      {/* Sub-tab Panels */}
      <div role="tabpanel" aria-labelledby={`repayment-subtab-${activeSubTab}`}>
        {activeSubTab === "overview" && (
          <RepaymentOverviewTab
            schedule={schedule}
            verifications={verifications}
            payouts={payouts}
            partials={partials}
            trendData={INITIAL_COLLECTION_TREND}
            activities={activities}
            onNavigateTab={setActiveSubTab}
            onOpenRecovery={handleOpenRecovery}
          />
        )}

        {activeSubTab === "schedule" && (
          <RepaymentScheduleTab
            schedule={schedule}
            onNavigateTab={setActiveSubTab}
            onOpenRecovery={handleOpenRecovery}
          />
        )}

        {activeSubTab === "verification" && (
          <PaymentVerificationTab
            verifications={verifications}
            onVerifyPayment={handleVerifyPayment}
            onRejectPayment={handleRejectPayment}
            onSaveRemarks={handleSaveVerificationRemarks}
          />
        )}

        {activeSubTab === "allocation" && (
          <RepaymentAllocationTab
            allocations={allocations}
            onFinalizeAllocation={handleFinalizeAllocation}
          />
        )}

        {activeSubTab === "payouts" && (
          <InvestorPayoutsTab
            payouts={payouts}
            onUpdatePayoutStatus={handleUpdatePayoutStatus}
            onCopyRef={handleCopyRef}
            onDownloadStatement={(p) =>
              pushToast(
                "Statement downloaded",
                `Saved Accrelith_Payout_Statement_${p.id}.txt`
              )
            }
          />
        )}

        {activeSubTab === "partials" && (
          <PartialRepaymentsTab
            partials={partials}
            onRecordPartialPayment={handleRecordPartialPayment}
            onUpdateRemarks={handleUpdatePartialRemarks}
            onOpenRecovery={handleOpenRecovery}
          />
        )}

        {activeSubTab === "history" && (
          <RepaymentHistoryTab
            history={history}
            onExportNotice={(title, msg, type = "success") =>
              pushToast(title, msg, type)
            }
          />
        )}
      </div>

      <ToastRegion toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
