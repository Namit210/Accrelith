"use client";

import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";
import {
  formatCurrency,
  formatCurrencyExact,
  formatDate,
  formatDateTime,
  formatDocCategory,
  formatLabel,
} from "@/lib/formatters";

export const LOAN_STATUS_META = {
  active: { label: "Active", chip: "bg-[#e8f6ee] text-[#16794c]" },
  attention_required: {
    label: "Attention Required",
    chip: "bg-[#fef7e0] text-[#b06000]",
  },
  delinquent: { label: "Delinquent", chip: "bg-[#fce8e6] text-[#c5221f]" },
  restructured: { label: "Restructured", chip: "bg-[#fff0e6] text-[#9a4b00]" },
  matured: { label: "Matured", chip: "bg-[#e8f0fe] text-[#1a56db]" },
  closed: { label: "Closed", chip: "bg-[#f1f3f4] text-[#5c5f66]" },
};

const REPAYMENT_STATUS_META = {
  upcoming: { label: "Upcoming", chip: "bg-[#f1f3f4] text-[#5c5f66]" },
  due: { label: "Due", chip: "bg-[#e8f0fe] text-[#1a56db]" },
  paid: { label: "Paid", chip: "bg-[#e8f6ee] text-[#16794c]" },
  partially_paid: { label: "Partially Paid", chip: "bg-[#fef7e0] text-[#b06000]" },
  overdue: { label: "Overdue", chip: "bg-[#fce8e6] text-[#c5221f]" },
  disputed: { label: "Payment Disputed", chip: "bg-[#f3e8ff] text-[#6b21a8]" },
};

const PERF_STATUS_META = {
  on_track: { label: "On track", chip: "bg-[#e8f6ee] text-[#16794c]" },
  watch: { label: "Watch", chip: "bg-[#e8f0fe] text-[#1a56db]" },
  requires_attention: {
    label: "Requires attention",
    chip: "bg-[#fef7e0] text-[#b06000]",
  },
  critical: { label: "Critical", chip: "bg-[#fce8e6] text-[#c5221f]" },
};

const COVENANT_STATUS_META = {
  compliant: { label: "Compliant", chip: "bg-[#e8f6ee] text-[#16794c]" },
  pending: { label: "Pending", chip: "bg-[#fef7e0] text-[#b06000]" },
  due: { label: "Due", chip: "bg-[#e8f0fe] text-[#1a56db]" },
  violated: { label: "Violated — Review", chip: "bg-[#fce8e6] text-[#c5221f]" },
  waived: { label: "Waived", chip: "bg-[#f1f3f4] text-[#5c5f66]" },
};

const ALERT_SEVERITY_META = {
  low: { label: "Low", chip: "bg-[#e8f0fe] text-[#1a56db]" },
  medium: { label: "Medium", chip: "bg-[#fef7e0] text-[#b06000]" },
  high: { label: "High", chip: "bg-[#fff0e6] text-[#b44300]" },
  critical: { label: "Critical", chip: "bg-[#fce8e6] text-[#c5221f]" },
};

const ALERT_STATUS_META = {
  open: { label: "Open", chip: "bg-[#fce8e6] text-[#c5221f]" },
  assigned: { label: "Assigned", chip: "bg-[#e8f0fe] text-[#1a56db]" },
  in_progress: { label: "In Progress", chip: "bg-[#fef7e0] text-[#b06000]" },
  resolved: { label: "Resolved", chip: "bg-[#e8f6ee] text-[#16794c]" },
  dismissed: { label: "Dismissed", chip: "bg-[#f1f3f4] text-[#5c5f66]" },
};

const DOC_STATUS_META = {
  pending_review: { label: "Pending review", chip: "bg-[#fef7e0] text-[#b06000]" },
  verified: { label: "Verified", chip: "bg-[#e8f6ee] text-[#16794c]" },
  rejected: { label: "Rejected", chip: "bg-[#fce8e6] text-[#c5221f]" },
  more_info_required: { label: "More info", chip: "bg-[#fff4e5] text-[#9a4b00]" },
};

const INVESTOR_BADGE_META = {
  on_track: { label: "On track", chip: "bg-[#e8f6ee] text-[#16794c]" },
  update: { label: "Update", chip: "bg-[#f2ecff] text-[#4b29d6]" },
  attention_required: {
    label: "Attention required",
    chip: "bg-[#fef7e0] text-[#b06000]",
  },
  critical: { label: "Critical update", chip: "bg-[#fce8e6] text-[#c5221f]" },
  recovery: { label: "Recovery update", chip: "bg-[#fff0e6] text-[#9a4b00]" },
};

const WORKSPACE_TABS = [
  { id: "schedule", label: "Repayment Schedule" },
  { id: "performance", label: "Borrower Performance" },
  { id: "collateral", label: "Collateral & Covenants" },
  { id: "documents", label: "Documents & Reports" },
  { id: "alerts", label: "Alerts & Risk" },
  { id: "communication", label: "Borrower Communication" },
  { id: "activity", label: "Activity Log" },
  { id: "investor_chain", label: "Investor & On-Chain" },
];

export default function AdminLoanServicingWorkspace({
  dealId,
  onBack,
  onUpdated,
}) {
  const [activeTab, setActiveTab] = useState("schedule");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState({ type: "", message: "" });
  const [busy, setBusy] = useState(false);

  // Loan status header edit
  const [statusValue, setStatusValue] = useState("active");
  const [officerValue, setOfficerValue] = useState("");
  const [statusNotes, setStatusNotes] = useState("");

  // Schedule editor
  const [editingInstallment, setEditingInstallment] = useState(null);
  const [repaymentForm, setRepaymentForm] = useState({
    status: "paid",
    actualReceived: "",
    paymentDate: "",
    referenceCode: "",
    onChainRef: "",
    verificationNote: "",
    publishToInvestors: false,
  });

  // Performance report form
  const [perfForm, setPerfForm] = useState({
    reportingPeriod: "",
    status: "on_track",
    projectProgress: "",
    revenueSummary: "",
    cashFlowStatus: "",
    financialObligationsStatus: "",
    observation: "",
    issuesIdentified: "",
    publishToInvestors: true,
    investorNextUpdate: "Next reporting cycle",
  });

  // Collateral form
  const [colForm, setColForm] = useState({
    assetName: "",
    assetType: "commercial_property",
    latestValuation: "",
    insuranceProvider: "",
    insuranceStatus: "valid",
    insuranceExpiryDate: "",
    conditionStatus: "good",
    lienStatus: "perfected",
    ownershipNotes: "",
    valueChangeNotes: "",
    publishToInvestors: false,
  });
  const [editingColId, setEditingColId] = useState(null);

  // Covenant form
  const [covForm, setCovForm] = useState({
    name: "",
    category: "financial",
    threshold: "",
    currentValue: "",
    dueDate: "",
    status: "compliant",
    notes: "",
    publishToInvestors: false,
  });

  // Document form
  const [docForm, setDocForm] = useState({
    title: "",
    category: "monthly_financial",
    fileName: "",
    description: "",
    submittedByName: "",
    submittedByRole: "borrower",
    visibility: "investors",
    isPublished: true,
    documentHash: "",
  });
  const [reviewingDocId, setReviewingDocId] = useState(null);
  const [docReviewForm, setDocReviewForm] = useState({
    verificationStatus: "verified",
    adminComments: "",
    publishToInvestors: false,
  });

  // Alert form
  const [alertForm, setAlertForm] = useState({
    type: "missing_report",
    severity: "medium",
    title: "",
    trigger: "",
    assignedToId: "",
  });

  // Communication form
  const [commForm, setCommForm] = useState({
    direction: "outbound",
    channel: "email",
    category: "missing_document",
    subject: "",
    message: "",
    participants: "",
    status: "sent",
    visibleToBorrower: true,
    publishToInvestors: false,
  });

  // Investor update form
  const [invUpdateForm, setInvUpdateForm] = useState({
    eventType: "monitoring_completed",
    statusBadge: "update",
    title: "",
    summary: "",
    actionsText: "",
    nextUpdate: "After next review",
  });

  // On-chain ref form
  const [chainForm, setChainForm] = useState({
    label: "",
    eventType: "audit_hash",
    network: "Demo Registry (Illustrative)",
    txHash: "",
    note: "",
  });

  async function loadDetail() {
    try {
      const res = await apiFetch(`/admin/servicing/loans/${dealId}`);
      setData(res);
      setStatusValue(res.loan.loanStatus);
      setOfficerValue(res.loan.assignedOfficer || "");
      setStatusNotes(res.loan.summaryNotes || "");
      setError("");
    } catch (err) {
      setError(err.message || "Unable to load servicing profile");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    apiFetch(`/admin/servicing/loans/${dealId}`)
      .then((res) => {
        if (!active) return;
        setData(res);
        setStatusValue(res.loan.loanStatus);
        setOfficerValue(res.loan.assignedOfficer || "");
        setStatusNotes(res.loan.summaryNotes || "");
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || "Unable to load servicing profile");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [dealId]);

  const loan = data?.loan;
  const documents = data?.documents || [];
  const activityLog = data?.activityLog || [];
  const officers = data?.officers || [];

  const openAlertsCount = useMemo(
    () =>
      (loan?.alerts || []).filter(
        (a) => !["resolved", "dismissed"].includes(a.status)
      ).length,
    [loan]
  );

  async function runAction(fn, successMsg) {
    setBusy(true);
    setNotice({ type: "", message: "" });
    try {
      await fn();
      setNotice({ type: "success", message: successMsg });
      await loadDetail();
      onUpdated?.();
    } catch (err) {
      setNotice({
        type: "error",
        message: err.message || "Action failed. Please try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveLoanStatus(e) {
    e.preventDefault();
    await runAction(
      () =>
        apiFetch(`/admin/servicing/loans/${dealId}/status`, {
          method: "PATCH",
          body: JSON.stringify({
            loanStatus: statusValue,
            assignedOfficerId: officerValue || null,
            summaryNotes: statusNotes,
          }),
        }),
      "Loan servicing status updated."
    );
  }

  function startEditInstallment(item) {
    setEditingInstallment(item._id);
    setRepaymentForm({
      status: item.status,
      actualReceived: String(item.actualReceived ?? ""),
      paymentDate: item.paymentDate
        ? new Date(item.paymentDate).toISOString().slice(0, 10)
        : new Date().toISOString().slice(0, 10),
      referenceCode: item.referenceCode || "",
      onChainRef: item.onChainRef || "",
      verificationNote: item.verificationNote || "",
      publishToInvestors: false,
    });
  }

  async function handleSaveInstallment(e) {
    e.preventDefault();
    if (!editingInstallment) return;
    await runAction(async () => {
      await apiFetch(
        `/admin/servicing/loans/${dealId}/schedule/${editingInstallment}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            status: repaymentForm.status,
            actualReceived:
              repaymentForm.actualReceived === ""
                ? undefined
                : Number(repaymentForm.actualReceived),
            paymentDate: repaymentForm.paymentDate || null,
            referenceCode: repaymentForm.referenceCode,
            onChainRef: repaymentForm.onChainRef,
            verificationNote: repaymentForm.verificationNote,
            publishToInvestors: repaymentForm.publishToInvestors,
          }),
        }
      );
      setEditingInstallment(null);
    }, "Repayment monitoring status updated.");
  }

  async function handleAddPerformance(e) {
    e.preventDefault();
    await runAction(async () => {
      await apiFetch(`/admin/servicing/loans/${dealId}/performance`, {
        method: "POST",
        body: JSON.stringify(perfForm),
      });
      setPerfForm({
        reportingPeriod: "",
        status: "on_track",
        projectProgress: "",
        revenueSummary: "",
        cashFlowStatus: "",
        financialObligationsStatus: "",
        observation: "",
        issuesIdentified: "",
        publishToInvestors: true,
        investorNextUpdate: "Next reporting cycle",
      });
    }, "Borrower performance report recorded.");
  }

  function startEditCollateral(col) {
    setEditingColId(col._id);
    setColForm({
      assetName: col.assetName || "",
      assetType: col.assetType || "commercial_property",
      latestValuation: String(col.latestValuation ?? ""),
      insuranceProvider: col.insuranceProvider || "",
      insuranceStatus: col.insuranceStatus || "valid",
      insuranceExpiryDate: col.insuranceExpiryDate
        ? new Date(col.insuranceExpiryDate).toISOString().slice(0, 10)
        : "",
      conditionStatus: col.conditionStatus || "good",
      lienStatus: col.lienStatus || "perfected",
      ownershipNotes: col.ownershipNotes || "",
      valueChangeNotes: col.valueChangeNotes || "",
      publishToInvestors: false,
    });
  }

  async function handleSaveCollateral(e) {
    e.preventDefault();
    const payload = {
      ...colForm,
      latestValuation: Number(colForm.latestValuation || 0),
      insuranceExpiryDate: colForm.insuranceExpiryDate || null,
    };
    await runAction(
      async () => {
        if (editingColId) {
          await apiFetch(
            `/admin/servicing/loans/${dealId}/collateral/${editingColId}`,
            { method: "PATCH", body: JSON.stringify(payload) }
          );
        } else {
          await apiFetch(`/admin/servicing/loans/${dealId}/collateral`, {
            method: "POST",
            body: JSON.stringify(payload),
          });
        }
        setEditingColId(null);
        setColForm({
          assetName: "",
          assetType: "commercial_property",
          latestValuation: "",
          insuranceProvider: "",
          insuranceStatus: "valid",
          insuranceExpiryDate: "",
          conditionStatus: "good",
          lienStatus: "perfected",
          ownershipNotes: "",
          valueChangeNotes: "",
          publishToInvestors: false,
        });
      },
      editingColId ? "Collateral updated." : "Collateral asset added."
    );
  }

  async function handleAddCovenant(e) {
    e.preventDefault();
    await runAction(async () => {
      await apiFetch(`/admin/servicing/loans/${dealId}/covenants`, {
        method: "POST",
        body: JSON.stringify({
          ...covForm,
          dueDate: covForm.dueDate || null,
        }),
      });
      setCovForm({
        name: "",
        category: "financial",
        threshold: "",
        currentValue: "",
        dueDate: "",
        status: "compliant",
        notes: "",
        publishToInvestors: false,
      });
    }, "Covenant added to monitoring list.");
  }

  async function handleQuickCovenantStatus(cov, newStatus) {
    await runAction(
      () =>
        apiFetch(`/admin/servicing/loans/${dealId}/covenants/${cov._id}`, {
          method: "PATCH",
          body: JSON.stringify({
            name: cov.name,
            category: cov.category,
            threshold: cov.threshold,
            currentValue: cov.currentValue,
            dueDate: cov.dueDate || null,
            status: newStatus,
            notes: cov.notes || "",
            publishToInvestors: newStatus === "violated",
          }),
        }),
      `Covenant "${cov.name}" updated to ${newStatus}.`
    );
  }

  async function handleAddDocument(e) {
    e.preventDefault();
    await runAction(async () => {
      await apiFetch(`/admin/servicing/loans/${dealId}/documents`, {
        method: "POST",
        body: JSON.stringify(docForm),
      });
      setDocForm({
        title: "",
        category: "monthly_financial",
        fileName: "",
        description: "",
        submittedByName: loan?.borrowerName || "",
        submittedByRole: "borrower",
        visibility: "investors",
        isPublished: true,
        documentHash: "",
      });
    }, "Servicing document metadata uploaded.");
  }

  async function handleReviewDocument(e) {
    e.preventDefault();
    if (!reviewingDocId) return;
    await runAction(async () => {
      await apiFetch(`/admin/servicing/documents/${reviewingDocId}`, {
        method: "PATCH",
        body: JSON.stringify(docReviewForm),
      });
      setReviewingDocId(null);
    }, "Document review saved.");
  }

  async function handleCreateAlert(e) {
    e.preventDefault();
    await runAction(async () => {
      await apiFetch(`/admin/servicing/loans/${dealId}/alerts`, {
        method: "POST",
        body: JSON.stringify({
          ...alertForm,
          assignedToId: alertForm.assignedToId || null,
        }),
      });
      setAlertForm({
        type: "missing_report",
        severity: "medium",
        title: "",
        trigger: "",
        assignedToId: "",
      });
    }, "Alert added.");
  }

  async function handleUpdateAlert(alertId, patch) {
    await runAction(
      () =>
        apiFetch(`/admin/servicing/loans/${dealId}/alerts/${alertId}`, {
          method: "PATCH",
          body: JSON.stringify(patch),
        }),
      "Alert updated."
    );
  }

  async function handleAddCommunication(e) {
    e.preventDefault();
    await runAction(async () => {
      await apiFetch(`/admin/servicing/loans/${dealId}/communications`, {
        method: "POST",
        body: JSON.stringify({
          ...commForm,
          participants: commForm.participants || loan?.borrowerName || "",
        }),
      });
      setCommForm({
        direction: "outbound",
        channel: "email",
        category: "missing_document",
        subject: "",
        message: "",
        participants: "",
        status: "sent",
        visibleToBorrower: true,
        publishToInvestors: false,
      });
    }, "Borrower communication saved.");
  }

  async function handlePublishInvestorUpdate(e) {
    e.preventDefault();
    const actionsTaken = invUpdateForm.actionsText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    await runAction(async () => {
      await apiFetch(`/admin/servicing/loans/${dealId}/investor-updates`, {
        method: "POST",
        body: JSON.stringify({
          eventType: invUpdateForm.eventType,
          statusBadge: invUpdateForm.statusBadge,
          title: invUpdateForm.title,
          summary: invUpdateForm.summary,
          actionsTaken,
          nextUpdate: invUpdateForm.nextUpdate,
          published: true,
        }),
      });
      setInvUpdateForm({
        eventType: "monitoring_completed",
        statusBadge: "update",
        title: "",
        summary: "",
        actionsText: "",
        nextUpdate: "After next review",
      });
    }, "Investor-facing servicing update published.");
  }

  async function handleAddChainRef(e) {
    e.preventDefault();
    await runAction(async () => {
      await apiFetch(`/admin/servicing/loans/${dealId}/blockchain-refs`, {
        method: "POST",
        body: JSON.stringify(chainForm),
      });
      setChainForm({
        label: "",
        eventType: "audit_hash",
        network: "Demo Registry (Illustrative)",
        txHash: "",
        note: "",
      });
    }, "On-chain audit reference recorded.");
  }

  if (loading) {
    return (
      <div className="rounded-3xl border border-[#ececf1] bg-white p-8 text-sm text-[#5c5f66]">
        Loading loan servicing profile...
      </div>
    );
  }

  if (error || !loan) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="rounded-full border border-[#e2e2ea] bg-white px-4 py-2 text-xs font-medium text-[#141416] hover:bg-[#f7f5fc]"
        >
          ← Back to Loan Overview
        </button>
        <div
          role="alert"
          className="rounded-2xl border border-[#f6aea9] bg-[#fce8e6] p-4 text-sm text-[#c5221f]"
        >
          {error || "Servicing profile unavailable"}
        </div>
      </div>
    );
  }

  const statusMeta = LOAN_STATUS_META[loan.loanStatus] || {
    label: loan.loanStatus,
    chip: "bg-[#f1f3f4] text-[#5c5f66]",
  };

  return (
    <div className="space-y-5">
      {/* Top Back Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="rounded-full border border-[#e2e2ea] bg-white px-4 py-2 text-xs font-medium text-[#141416] transition hover:bg-[#f2ecff] hover:text-[#4b29d6]"
        >
          ← Back to Loan Overview
        </button>
        <span className="text-xs text-[#757882]">
          Last monitored:{" "}
          {loan.lastMonitoredAt ? formatDateTime(loan.lastMonitoredAt) : "Not yet"}
          {loan.lastMonitoredByName ? ` by ${loan.lastMonitoredByName}` : ""}
        </span>
      </div>

      {/* Loan Profile Header Card */}
      <div className="rounded-3xl border border-[#ececf1] bg-white p-6 shadow-[0_8px_24px_rgba(20,20,22,0.03)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#f2ecff] px-3 py-0.5 font-mono text-xs font-semibold text-[#4b29d6]">
                {loan.loanId}
              </span>
              <span
                className={`rounded-full px-3 py-0.5 text-xs font-medium ${statusMeta.chip}`}
              >
                {statusMeta.label}
              </span>
              {openAlertsCount > 0 && (
                <span className="rounded-full bg-[#fef7e0] px-2.5 py-0.5 text-xs font-medium text-[#b06000]">
                  {openAlertsCount} open alert{openAlertsCount === 1 ? "" : "s"}
                </span>
              )}
            </div>
            <h2 className="mt-2.5 text-xl font-semibold text-[#141416] sm:text-2xl">
              {loan.dealName}
            </h2>
            <p className="mt-1 text-sm text-[#5c5f66]">
              Borrower: <span className="font-medium text-[#141416]">{loan.borrowerName}</span>{" "}
              • Structure: {formatLabel(loan.repaymentStructure)} • Maturity:{" "}
              {formatDate(loan.maturityDate)}
            </p>
          </div>
        </div>

        {/* Key Loan Metrics */}
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-2xl bg-[#faf9fd] p-3.5">
            <p className="text-[11px] text-[#757882]">Principal Amount</p>
            <p className="mt-1 text-base font-semibold text-[#141416]">
              {formatCurrency(loan.principalAmount)}
            </p>
          </div>
          <div className="rounded-2xl bg-[#faf9fd] p-3.5">
            <p className="text-[11px] text-[#757882]">Outstanding Balance</p>
            <p className="mt-1 text-base font-semibold text-[#4b29d6]">
              {formatCurrency(loan.outstandingAmount)}
            </p>
          </div>
          <div className="rounded-2xl bg-[#faf9fd] p-3.5">
            <p className="text-[11px] text-[#757882]">Interest Rate</p>
            <p className="mt-1 text-base font-semibold text-[#141416]">
              {loan.interestRate}% / yr
            </p>
          </div>
          <div className="rounded-2xl bg-[#faf9fd] p-3.5">
            <p className="text-[11px] text-[#757882]">Loan Duration</p>
            <p className="mt-1 text-base font-semibold text-[#141416]">
              {loan.durationMonths} months
            </p>
          </div>
          <div className="rounded-2xl bg-[#faf9fd] p-3.5">
            <p className="text-[11px] text-[#757882]">Next Payment Date</p>
            <p className="mt-1 text-base font-semibold text-[#141416]">
              {loan.nextPaymentDate ? formatDate(loan.nextPaymentDate) : "Paid / None"}
            </p>
          </div>
        </div>

        {/* Status & Officer Assignment Controls */}
        <form
          onSubmit={handleSaveLoanStatus}
          className="mt-5 grid gap-3 border-t border-[#f0f0f4] pt-4 sm:grid-cols-12 sm:items-end"
        >
          <div className="sm:col-span-3">
            <label
              htmlFor="servicing-loan-status"
              className="mb-1 block text-xs font-medium text-[#5c5f66]"
            >
              Servicing Status
            </label>
            <select
              id="servicing-loan-status"
              value={statusValue}
              onChange={(e) => setStatusValue(e.target.value)}
              className="w-full rounded-xl border border-[#e2e2ea] bg-[#faf9fd] px-3 py-2 text-xs text-[#141416]"
            >
              {Object.entries(LOAN_STATUS_META).map(([val, meta]) => (
                <option key={val} value={val}>
                  {meta.label}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-3">
            <label
              htmlFor="servicing-officer"
              className="mb-1 block text-xs font-medium text-[#5c5f66]"
            >
              Servicing Officer
            </label>
            <select
              id="servicing-officer"
              value={officerValue}
              onChange={(e) => setOfficerValue(e.target.value)}
              className="w-full rounded-xl border border-[#e2e2ea] bg-[#faf9fd] px-3 py-2 text-xs text-[#141416]"
            >
              <option value="">Unassigned</option>
              {officers.map((off) => (
                <option key={off._id} value={off._id}>
                  {off.name}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-4">
            <label
              htmlFor="servicing-summary-notes"
              className="mb-1 block text-xs font-medium text-[#5c5f66]"
            >
              Summary Note
            </label>
            <input
              id="servicing-summary-notes"
              type="text"
              value={statusNotes}
              onChange={(e) => setStatusNotes(e.target.value)}
              placeholder="Current servicing focus or note"
              className="w-full rounded-xl border border-[#e2e2ea] bg-[#faf9fd] px-3 py-2 text-xs text-[#141416]"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-full bg-[#141416] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#2a2a30] disabled:opacity-50"
            >
              Save Status
            </button>
          </div>
        </form>
      </div>

      {notice.message && (
        <div
          role={notice.type === "error" ? "alert" : "status"}
          className={`rounded-2xl border px-4 py-3 text-sm ${
            notice.type === "error"
              ? "border-[#f6aea9] bg-[#fce8e6] text-[#c5221f]"
              : "border-[#ceead6] bg-[#e8f6ee] text-[#16794c]"
          }`}
        >
          {notice.message}
        </div>
      )}

      {/* Workspace Section Tabs */}
      <div
        role="tablist"
        aria-label="Loan servicing sections"
        className="flex flex-wrap gap-1.5 rounded-2xl border border-[#ececf1] bg-white p-2"
      >
        {WORKSPACE_TABS.map((tab) => {
          const active = activeTab === tab.id;
          const tabBadge =
            tab.id === "alerts" && openAlertsCount > 0 ? openAlertsCount : null;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium transition ${
                active
                  ? "bg-[#f2ecff] text-[#4b29d6]"
                  : "text-[#5c5f66] hover:bg-[#f7f5fc] hover:text-[#141416]"
              }`}
            >
              <span>{tab.label}</span>
              {tabBadge !== null && (
                <span className="rounded-full bg-[#c5221f] px-1.5 py-0.5 text-[10px] text-white">
                  {tabBadge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* B — REPAYMENT SCHEDULE MONITORING */}
      {activeTab === "schedule" && (
        <section className="space-y-4 rounded-3xl border border-[#ececf1] bg-white p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-[#141416]">
                Repayment Schedule Monitoring
              </h3>
              <p className="mt-0.5 text-xs text-[#5c5f66]">
                Monitor and verify borrower payment adherence. Actual payment collection and investor distribution are handled through Repayment Management.
              </p>
            </div>
            <span className="rounded-full bg-[#faf9fd] px-3 py-1 text-[11px] font-medium text-[#5c5f66]">
              {loan.repaymentSchedule?.length || 0} installments
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#ececf1] text-[#757882]">
                  <th className="py-3 pr-3">#</th>
                  <th className="py-3 pr-3">Scheduled Date</th>
                  <th className="py-3 pr-3">Expected Interest</th>
                  <th className="py-3 pr-3">Expected Principal</th>
                  <th className="py-3 pr-3">Actual Received</th>
                  <th className="py-3 pr-3">Status</th>
                  <th className="py-3 pr-3">Remaining Balance</th>
                  <th className="py-3 pr-3">Ref / Notes</th>
                  <th className="py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f2f2f6]">
                {(loan.repaymentSchedule || []).map((item) => {
                  const meta = REPAYMENT_STATUS_META[item.status] || {
                    label: item.status,
                    chip: "bg-[#f1f3f4] text-[#5c5f66]",
                  };
                  return (
                    <tr key={item._id} className="hover:bg-[#faf8ff]">
                      <td className="py-3 pr-3 font-mono text-[#757882]">
                        {item.installmentNumber}
                      </td>
                      <td className="py-3 pr-3 font-medium text-[#141416]">
                        {formatDate(item.dueDate)}
                      </td>
                      <td className="py-3 pr-3 text-[#5c5f66]">
                        {formatCurrencyExact(item.expectedInterest)}
                      </td>
                      <td className="py-3 pr-3 text-[#5c5f66]">
                        {formatCurrencyExact(item.expectedPrincipal)}
                      </td>
                      <td className="py-3 pr-3 font-semibold text-[#141416]">
                        {formatCurrencyExact(item.actualReceived)}
                      </td>
                      <td className="py-3 pr-3">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-medium ${meta.chip}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-[#5c5f66]">
                        {formatCurrencyExact(item.remainingBalance)}
                      </td>
                      <td className="max-w-[180px] truncate py-3 pr-3 text-[#757882]">
                        {item.referenceCode || item.verificationNote || "—"}
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => startEditInstallment(item)}
                          className="rounded-full border border-[#d6cef5] bg-[#faf8ff] px-3 py-1 text-[11px] font-medium text-[#4b29d6] hover:bg-[#f2ecff]"
                        >
                          Verify
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {editingInstallment && (
            <form
              onSubmit={handleSaveInstallment}
              className="grid gap-3 rounded-2xl border border-[#d6cef5] bg-[#faf8ff] p-4 sm:grid-cols-3"
            >
              <h4 className="sm:col-span-3 text-sm font-semibold text-[#141416]">
                Update Payment Verification Record
              </h4>
              <div>
                <label className="mb-1 block text-xs text-[#5c5f66]">Status</label>
                <select
                  value={repaymentForm.status}
                  onChange={(e) =>
                    setRepaymentForm((p) => ({ ...p, status: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs"
                >
                  {Object.entries(REPAYMENT_STATUS_META).map(([val, meta]) => (
                    <option key={val} value={val}>
                      {meta.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#5c5f66]">
                  Actual Amount Received (USD)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={repaymentForm.actualReceived}
                  onChange={(e) =>
                    setRepaymentForm((p) => ({ ...p, actualReceived: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#5c5f66]">
                  Payment Date
                </label>
                <input
                  type="date"
                  value={repaymentForm.paymentDate}
                  onChange={(e) =>
                    setRepaymentForm((p) => ({ ...p, paymentDate: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#5c5f66]">
                  Repayment Ref Code
                </label>
                <input
                  type="text"
                  value={repaymentForm.referenceCode}
                  onChange={(e) =>
                    setRepaymentForm((p) => ({ ...p, referenceCode: e.target.value }))
                  }
                  placeholder="e.g. REP-0042-04"
                  className="w-full rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-[#5c5f66]">
                  Optional On-Chain Settlement Ref (Tx Hash)
                </label>
                <input
                  type="text"
                  value={repaymentForm.onChainRef}
                  onChange={(e) =>
                    setRepaymentForm((p) => ({ ...p, onChainRef: e.target.value }))
                  }
                  placeholder="0x... (optional illustrative audit reference)"
                  className="w-full rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 font-mono text-xs"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs text-[#5c5f66]">
                  Verification Note
                </label>
                <input
                  type="text"
                  value={repaymentForm.verificationNote}
                  onChange={(e) =>
                    setRepaymentForm((p) => ({
                      ...p,
                      verificationNote: e.target.value,
                    }))
                  }
                  placeholder="Notes from repayment verification review"
                  className="w-full rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs"
                />
              </div>
              <label className="sm:col-span-3 flex items-center gap-2 text-xs text-[#5c5f66]">
                <input
                  type="checkbox"
                  checked={repaymentForm.publishToInvestors}
                  onChange={(e) =>
                    setRepaymentForm((p) => ({
                      ...p,
                      publishToInvestors: e.target.checked,
                    }))
                  }
                />
                Publish summary update to investor dashboard
              </label>
              <div className="sm:col-span-3 flex gap-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-full bg-[#141416] px-5 py-2 text-xs font-medium text-white disabled:opacity-50"
                >
                  Save Verification
                </button>
                <button
                  type="button"
                  onClick={() => setEditingInstallment(null)}
                  className="rounded-full border border-[#e2e2ea] bg-white px-4 py-2 text-xs text-[#5c5f66]"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* C — BORROWER PERFORMANCE MONITORING */}
      {activeTab === "performance" && (
        <div className="grid gap-5 lg:grid-cols-12">
          <section className="space-y-4 rounded-3xl border border-[#ececf1] bg-white p-6 lg:col-span-7">
            <h3 className="text-base font-semibold text-[#141416]">
              Borrower Performance Reports
            </h3>
            {(loan.performanceReports || []).length === 0 ? (
              <p className="rounded-2xl bg-[#faf9fd] p-5 text-xs text-[#5c5f66]">
                No performance observations recorded yet.
              </p>
            ) : (
              <div className="space-y-3">
                {loan.performanceReports.map((rep, idx) => {
                  const meta = PERF_STATUS_META[rep.status] || {
                    label: rep.status,
                    chip: "bg-[#f1f3f4] text-[#5c5f66]",
                  };
                  return (
                    <article
                      key={rep._id || idx}
                      className="rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-[#141416]">
                            {rep.reportingPeriod}
                          </p>
                          <p className="text-[11px] text-[#757882]">
                            Recorded {formatDateTime(rep.recordedAt)} by{" "}
                            {rep.recordedByName || "Servicing Officer"}
                          </p>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${meta.chip}`}
                        >
                          {meta.label}
                        </span>
                      </div>
                      <p className="mt-3 text-xs leading-relaxed text-[#141416]">
                        {rep.observation}
                      </p>
                      <dl className="mt-3 grid gap-2 text-[11px] text-[#5c5f66] sm:grid-cols-2">
                        {rep.projectProgress && (
                          <div>
                            <dt className="font-medium text-[#141416]">Project Progress</dt>
                            <dd>{rep.projectProgress}</dd>
                          </div>
                        )}
                        {rep.revenueSummary && (
                          <div>
                            <dt className="font-medium text-[#141416]">Revenue</dt>
                            <dd>{rep.revenueSummary}</dd>
                          </div>
                        )}
                        {rep.cashFlowStatus && (
                          <div>
                            <dt className="font-medium text-[#141416]">Cash Flow</dt>
                            <dd>{rep.cashFlowStatus}</dd>
                          </div>
                        )}
                        {rep.financialObligationsStatus && (
                          <div>
                            <dt className="font-medium text-[#141416]">Obligations</dt>
                            <dd>{rep.financialObligationsStatus}</dd>
                          </div>
                        )}
                      </dl>
                      {rep.issuesIdentified && (
                        <p className="mt-2 rounded-xl bg-[#fef7e0] px-3 py-1.5 text-[11px] text-[#9a4b00]">
                          Issues: {rep.issuesIdentified}
                        </p>
                      )}
                      {rep.publishedToInvestors && (
                        <p className="mt-2 text-[10px] font-medium text-[#4b29d6]">
                          Published to Investor Dashboard
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <form
            onSubmit={handleAddPerformance}
            className="space-y-3 rounded-3xl border border-[#ececf1] bg-white p-6 lg:col-span-5"
          >
            <h3 className="text-base font-semibold text-[#141416]">
              Record Performance Observation
            </h3>
            <div>
              <label className="mb-1 block text-xs text-[#5c5f66]">
                Reporting Period *
              </label>
              <input
                type="text"
                required
                value={perfForm.reportingPeriod}
                onChange={(e) =>
                  setPerfForm((p) => ({ ...p, reportingPeriod: e.target.value }))
                }
                placeholder="e.g. January 2027"
                className="w-full rounded-xl border border-[#e2e2ea] bg-[#faf9fd] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#5c5f66]">Health Status</label>
              <select
                value={perfForm.status}
                onChange={(e) => setPerfForm((p) => ({ ...p, status: e.target.value }))}
                className="w-full rounded-xl border border-[#e2e2ea] bg-[#faf9fd] px-3 py-2 text-xs"
              >
                {Object.entries(PERF_STATUS_META).map(([val, meta]) => (
                  <option key={val} value={val}>
                    {meta.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#5c5f66]">Project Progress</label>
              <input
                type="text"
                value={perfForm.projectProgress}
                onChange={(e) =>
                  setPerfForm((p) => ({ ...p, projectProgress: e.target.value }))
                }
                placeholder="Is project progressing as promised?"
                className="w-full rounded-xl border border-[#e2e2ea] bg-[#faf9fd] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#5c5f66]">Revenue &amp; Cash Flow</label>
              <input
                type="text"
                value={perfForm.revenueSummary}
                onChange={(e) =>
                  setPerfForm((p) => ({ ...p, revenueSummary: e.target.value }))
                }
                placeholder="Expected vs actual revenue / occupancy"
                className="w-full rounded-xl border border-[#e2e2ea] bg-[#faf9fd] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#5c5f66]">
                Cash Flow Sufficiency
              </label>
              <input
                type="text"
                value={perfForm.cashFlowStatus}
                onChange={(e) =>
                  setPerfForm((p) => ({ ...p, cashFlowStatus: e.target.value }))
                }
                placeholder="Reserve / DSCR buffer status"
                className="w-full rounded-xl border border-[#e2e2ea] bg-[#faf9fd] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#5c5f66]">
                Servicing Observation *
              </label>
              <textarea
                required
                rows={3}
                value={perfForm.observation}
                onChange={(e) =>
                  setPerfForm((p) => ({ ...p, observation: e.target.value }))
                }
                placeholder="Summarize borrower health, findings, and requested follow-ups"
                className="w-full rounded-xl border border-[#e2e2ea] bg-[#faf9fd] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#5c5f66]">
                Issues Identified (if any)
              </label>
              <input
                type="text"
                value={perfForm.issuesIdentified}
                onChange={(e) =>
                  setPerfForm((p) => ({ ...p, issuesIdentified: e.target.value }))
                }
                className="w-full rounded-xl border border-[#e2e2ea] bg-[#faf9fd] px-3 py-2 text-xs"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-[#5c5f66]">
              <input
                type="checkbox"
                checked={perfForm.publishToInvestors}
                onChange={(e) =>
                  setPerfForm((p) => ({
                    ...p,
                    publishToInvestors: e.target.checked,
                  }))
                }
              />
              Publish update to investor dashboard
            </label>
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-full bg-[#141416] px-5 py-2.5 text-xs font-medium text-white disabled:opacity-50"
            >
              Save Performance Report
            </button>
          </form>
        </div>
      )}

      {/* D — COLLATERAL & COVENANT MONITORING */}
      {activeTab === "collateral" && (
        <div className="space-y-5">
          {/* Collateral Section */}
          <section className="rounded-3xl border border-[#ececf1] bg-white p-6">
            <h3 className="text-base font-semibold text-[#141416]">
              Collateral Monitoring
            </h3>
            <p className="mt-0.5 text-xs text-[#5c5f66]">
              Track valuations, insurance validity, physical condition, ownership, and lien status for secured assets.
            </p>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {(loan.collaterals || []).map((col) => {
                const delta =
                  col.previousValuation > 0
                    ? ((col.latestValuation - col.previousValuation) /
                        col.previousValuation) *
                      100
                    : 0;
                return (
                  <article
                    key={col._id}
                    className="rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-[#141416]">
                          {col.assetName}
                        </p>
                        <p className="text-[11px] text-[#757882]">
                          {formatLabel(col.assetType)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => startEditCollateral(col)}
                        className="rounded-full border border-[#d6cef5] bg-white px-3 py-1 text-[11px] font-medium text-[#4b29d6]"
                      >
                        Edit
                      </button>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="text-[11px] text-[#757882]">Valuation</span>
                        <p className="font-semibold text-[#141416]">
                          {formatCurrency(col.latestValuation)}{" "}
                          {delta !== 0 && (
                            <span
                              className={`text-[10px] ${
                                delta < 0 ? "text-[#c5221f]" : "text-[#16794c]"
                              }`}
                            >
                              ({delta > 0 ? "+" : ""}
                              {delta.toFixed(1)}%)
                            </span>
                          )}
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] text-[#757882]">Insurance</span>
                        <p className="font-medium text-[#141416]">
                          {formatLabel(col.insuranceStatus)}
                          {col.insuranceExpiryDate
                            ? ` (${formatDate(col.insuranceExpiryDate)})`
                            : ""}
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] text-[#757882]">Condition</span>
                        <p className="font-medium text-[#141416]">
                          {formatLabel(col.conditionStatus)}
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] text-[#757882]">Lien Status</span>
                        <p className="font-medium text-[#141416]">
                          {formatLabel(col.lienStatus)}
                        </p>
                      </div>
                    </div>
                    {(col.ownershipNotes || col.valueChangeNotes) && (
                      <p className="mt-2.5 text-[11px] text-[#5c5f66]">
                        {col.valueChangeNotes || col.ownershipNotes}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>

            <form
              onSubmit={handleSaveCollateral}
              className="mt-5 grid gap-3 rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-4 sm:grid-cols-3"
            >
              <h4 className="sm:col-span-3 text-xs font-semibold text-[#141416]">
                {editingColId ? "Edit Collateral Record" : "+ Add Collateral Asset"}
              </h4>
              <input
                type="text"
                required
                value={colForm.assetName}
                onChange={(e) =>
                  setColForm((p) => ({ ...p, assetName: e.target.value }))
                }
                placeholder="Asset name *"
                className="rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs"
              />
              <select
                value={colForm.assetType}
                onChange={(e) =>
                  setColForm((p) => ({ ...p, assetType: e.target.value }))
                }
                className="rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs"
              >
                <option value="commercial_property">Commercial Property</option>
                <option value="residential_property">Residential Property</option>
                <option value="equipment">Equipment</option>
                <option value="business_asset">Business Asset</option>
                <option value="other">Other</option>
              </select>
              <input
                type="number"
                min="0"
                value={colForm.latestValuation}
                onChange={(e) =>
                  setColForm((p) => ({ ...p, latestValuation: e.target.value }))
                }
                placeholder="Latest valuation (USD)"
                className="rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs"
              />
              <select
                value={colForm.insuranceStatus}
                onChange={(e) =>
                  setColForm((p) => ({ ...p, insuranceStatus: e.target.value }))
                }
                className="rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs"
              >
                <option value="valid">Insurance Valid</option>
                <option value="expiring_soon">Expiring Soon</option>
                <option value="expired">Expired</option>
                <option value="missing">Missing</option>
              </select>
              <select
                value={colForm.conditionStatus}
                onChange={(e) =>
                  setColForm((p) => ({ ...p, conditionStatus: e.target.value }))
                }
                className="rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs"
              >
                <option value="good">Condition: Good</option>
                <option value="fair">Condition: Fair</option>
                <option value="requires_inspection">Requires Inspection</option>
                <option value="impaired">Impaired</option>
              </select>
              <select
                value={colForm.lienStatus}
                onChange={(e) =>
                  setColForm((p) => ({ ...p, lienStatus: e.target.value }))
                }
                className="rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs"
              >
                <option value="perfected">Lien Perfected</option>
                <option value="pending">Lien Pending</option>
                <option value="issue_identified">Lien Issue Identified</option>
                <option value="released">Lien Released</option>
              </select>
              <input
                type="date"
                value={colForm.insuranceExpiryDate}
                onChange={(e) =>
                  setColForm((p) => ({
                    ...p,
                    insuranceExpiryDate: e.target.value,
                  }))
                }
                className="rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={colForm.valueChangeNotes}
                onChange={(e) =>
                  setColForm((p) => ({ ...p, valueChangeNotes: e.target.value }))
                }
                placeholder="Ownership, lien, or value change notes"
                className="sm:col-span-2 rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs"
              />
              <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs text-[#5c5f66]">
                  <input
                    type="checkbox"
                    checked={colForm.publishToInvestors}
                    onChange={(e) =>
                      setColForm((p) => ({
                        ...p,
                        publishToInvestors: e.target.checked,
                      }))
                    }
                  />
                  Publish collateral update to investors
                </label>
                <div className="flex gap-2">
                  {editingColId && (
                    <button
                      type="button"
                      onClick={() => setEditingColId(null)}
                      className="rounded-full border border-[#e2e2ea] bg-white px-4 py-1.5 text-xs text-[#5c5f66]"
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-full bg-[#141416] px-5 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                  >
                    {editingColId ? "Update Collateral" : "Add Collateral"}
                  </button>
                </div>
              </div>
            </form>
          </section>

          {/* Covenant Section */}
          <section className="rounded-3xl border border-[#ececf1] bg-white p-6">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-[#141416]">
                  Covenant Monitoring
                </h3>
                <p className="mt-0.5 text-xs text-[#5c5f66]">
                  A covenant violation flags the loan for review — it does not automatically place the loan in default. Consequences are governed by the loan agreement.
                </p>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#ececf1] text-[#757882]">
                    <th className="py-2.5 pr-3">Covenant</th>
                    <th className="py-2.5 pr-3">Category</th>
                    <th className="py-2.5 pr-3">Threshold</th>
                    <th className="py-2.5 pr-3">Current Value</th>
                    <th className="py-2.5 pr-3">Due Date</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5 text-right">Quick Update</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f2f2f6]">
                  {(loan.covenants || []).map((cov) => {
                    const meta = COVENANT_STATUS_META[cov.status] || {
                      label: cov.status,
                      chip: "bg-[#f1f3f4] text-[#5c5f66]",
                    };
                    return (
                      <tr key={cov._id}>
                        <td className="py-3 pr-3">
                          <p className="font-medium text-[#141416]">{cov.name}</p>
                          {cov.notes && (
                            <p className="text-[11px] text-[#757882]">{cov.notes}</p>
                          )}
                        </td>
                        <td className="py-3 pr-3 text-[#5c5f66]">
                          {formatLabel(cov.category)}
                        </td>
                        <td className="py-3 pr-3 text-[#5c5f66]">
                          {cov.threshold || "—"}
                        </td>
                        <td className="py-3 pr-3 font-medium text-[#141416]">
                          {cov.currentValue || "—"}
                        </td>
                        <td className="py-3 pr-3 text-[#5c5f66]">
                          {cov.dueDate ? formatDate(cov.dueDate) : "Ongoing"}
                        </td>
                        <td className="py-3 pr-3">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-medium ${meta.chip}`}
                          >
                            {meta.label}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <select
                            aria-label={`Update status for ${cov.name}`}
                            value={cov.status}
                            disabled={busy}
                            onChange={(e) =>
                              handleQuickCovenantStatus(cov, e.target.value)
                            }
                            className="rounded-lg border border-[#e2e2ea] bg-[#faf9fd] px-2 py-1 text-[11px]"
                          >
                            <option value="compliant">Compliant</option>
                            <option value="pending">Pending</option>
                            <option value="due">Due</option>
                            <option value="violated">Violated</option>
                            <option value="waived">Waived</option>
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <form
              onSubmit={handleAddCovenant}
              className="mt-5 grid gap-3 rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-4 sm:grid-cols-4"
            >
              <h4 className="sm:col-span-4 text-xs font-semibold text-[#141416]">
                + Add Covenant
              </h4>
              <input
                type="text"
                required
                value={covForm.name}
                onChange={(e) =>
                  setCovForm((p) => ({ ...p, name: e.target.value }))
                }
                placeholder="Covenant name *"
                className="rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs"
              />
              <select
                value={covForm.category}
                onChange={(e) =>
                  setCovForm((p) => ({ ...p, category: e.target.value }))
                }
                className="rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs"
              >
                <option value="financial">Financial</option>
                <option value="reporting">Reporting</option>
                <option value="insurance">Insurance</option>
                <option value="collateral">Collateral</option>
                <option value="operational">Operational</option>
                <option value="other">Other</option>
              </select>
              <input
                type="text"
                value={covForm.threshold}
                onChange={(e) =>
                  setCovForm((p) => ({ ...p, threshold: e.target.value }))
                }
                placeholder="Threshold (e.g. >= 1.25x)"
                className="rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs"
              />
              <select
                value={covForm.status}
                onChange={(e) =>
                  setCovForm((p) => ({ ...p, status: e.target.value }))
                }
                className="rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs"
              >
                <option value="compliant">Compliant</option>
                <option value="pending">Pending</option>
                <option value="due">Due</option>
                <option value="violated">Violated</option>
                <option value="waived">Waived</option>
              </select>
              <input
                type="text"
                value={covForm.currentValue}
                onChange={(e) =>
                  setCovForm((p) => ({ ...p, currentValue: e.target.value }))
                }
                placeholder="Current value"
                className="rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs"
              />
              <input
                type="date"
                value={covForm.dueDate}
                onChange={(e) =>
                  setCovForm((p) => ({ ...p, dueDate: e.target.value }))
                }
                className="rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={covForm.notes}
                onChange={(e) =>
                  setCovForm((p) => ({ ...p, notes: e.target.value }))
                }
                placeholder="Notes"
                className="rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={busy}
                className="rounded-full bg-[#141416] px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
              >
                Add Covenant
              </button>
            </form>
          </section>
        </div>
      )}

      {/* E — FINANCIAL DOCUMENTS & REPORTS */}
      {activeTab === "documents" && (
        <div className="space-y-5">
          <section className="rounded-3xl border border-[#ececf1] bg-white p-6">
            <h3 className="text-base font-semibold text-[#141416]">
              Financial Documents &amp; Ongoing Reports
            </h3>
            <p className="mt-0.5 text-xs text-[#5c5f66]">
              Off-chain continuous documentation maintained after deal funding. Optional SHA-256 hashes can be anchored for tamper-evident audit references.
            </p>

            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#ececf1] text-[#757882]">
                    <th className="py-2.5 pr-3">Upload Date</th>
                    <th className="py-2.5 pr-3">Document &amp; Category</th>
                    <th className="py-2.5 pr-3">Submitted By</th>
                    <th className="py-2.5 pr-3">Reviewed By</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5 pr-3">Comments</th>
                    <th className="py-2.5 text-right">Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f2f2f6]">
                  {documents.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-[#757882]">
                        No documents uploaded for this loan yet.
                      </td>
                    </tr>
                  ) : (
                    documents.map((doc) => {
                      const meta = DOC_STATUS_META[doc.verificationStatus] || {
                        label: doc.verificationStatus,
                        chip: "bg-[#f1f3f4] text-[#5c5f66]",
                      };
                      return (
                        <tr key={doc._id}>
                          <td className="py-3 pr-3 text-[#5c5f66]">
                            {formatDate(doc.uploadDate)}
                          </td>
                          <td className="py-3 pr-3">
                            <p className="font-medium text-[#141416]">{doc.title}</p>
                            <p className="text-[11px] text-[#757882]">
                              {formatDocCategory(doc.category)} • {doc.fileName}
                            </p>
                          </td>
                          <td className="py-3 pr-3 text-[#5c5f66]">
                            {doc.submittedByName || formatLabel(doc.submittedByRole) || "—"}
                          </td>
                          <td className="py-3 pr-3 text-[#5c5f66]">
                            {doc.reviewedByName || "Pending"}
                          </td>
                          <td className="py-3 pr-3">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-medium ${meta.chip}`}
                            >
                              {meta.label}
                            </span>
                          </td>
                          <td className="max-w-[180px] truncate py-3 pr-3 text-[#757882]">
                            {doc.adminComments || "—"}
                          </td>
                          <td className="py-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setReviewingDocId(doc._id);
                                setDocReviewForm({
                                  verificationStatus: doc.verificationStatus || "verified",
                                  adminComments: doc.adminComments || "",
                                  publishToInvestors: false,
                                });
                              }}
                              className="rounded-full border border-[#d6cef5] bg-[#faf8ff] px-3 py-1 text-[11px] font-medium text-[#4b29d6]"
                            >
                              Review
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {reviewingDocId && (
              <form
                onSubmit={handleReviewDocument}
                className="mt-4 grid gap-3 rounded-2xl border border-[#d6cef5] bg-[#faf8ff] p-4 sm:grid-cols-3"
              >
                <h4 className="sm:col-span-3 text-xs font-semibold text-[#141416]">
                  Review Document
                </h4>
                <select
                  value={docReviewForm.verificationStatus}
                  onChange={(e) =>
                    setDocReviewForm((p) => ({
                      ...p,
                      verificationStatus: e.target.value,
                    }))
                  }
                  className="rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs"
                >
                  <option value="verified">Verified</option>
                  <option value="pending_review">Pending Review</option>
                  <option value="more_info_required">More Info Required</option>
                  <option value="rejected">Rejected</option>
                </select>
                <input
                  type="text"
                  value={docReviewForm.adminComments}
                  onChange={(e) =>
                    setDocReviewForm((p) => ({ ...p, adminComments: e.target.value }))
                  }
                  placeholder="Review comments"
                  className="sm:col-span-2 rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs"
                />
                <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-xs text-[#5c5f66]">
                    <input
                      type="checkbox"
                      checked={docReviewForm.publishToInvestors}
                      onChange={(e) =>
                        setDocReviewForm((p) => ({
                          ...p,
                          publishToInvestors: e.target.checked,
                        }))
                      }
                    />
                    Notify investors that report is reviewed
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setReviewingDocId(null)}
                      className="rounded-full border border-[#e2e2ea] bg-white px-4 py-1.5 text-xs text-[#5c5f66]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="rounded-full bg-[#141416] px-4 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                    >
                      Save Review
                    </button>
                  </div>
                </div>
              </form>
            )}

            <form
              onSubmit={handleAddDocument}
              className="mt-5 grid gap-3 rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-4 sm:grid-cols-3"
            >
              <h4 className="sm:col-span-3 text-xs font-semibold text-[#141416]">
                + Log Ongoing Servicing Document Metadata
              </h4>
              <input
                type="text"
                required
                value={docForm.title}
                onChange={(e) => setDocForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="Document title *"
                className="rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs"
              />
              <select
                value={docForm.category}
                onChange={(e) =>
                  setDocForm((p) => ({ ...p, category: e.target.value }))
                }
                className="rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs"
              >
                <option value="monthly_financial">Monthly Financial Statement</option>
                <option value="quarterly_report">Quarterly Borrower Report</option>
                <option value="bank_statement">Bank Statement / Payment Evidence</option>
                <option value="valuation_update">Property Valuation Update</option>
                <option value="insurance">Insurance Document</option>
                <option value="inspection_report">Inspection Report</option>
                <option value="compliance_certificate">Compliance Certificate</option>
              </select>
              <input
                type="text"
                required
                value={docForm.fileName}
                onChange={(e) =>
                  setDocForm((p) => ({ ...p, fileName: e.target.value }))
                }
                placeholder="Filename (e.g. q4-report.pdf) *"
                className="rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={docForm.submittedByName}
                onChange={(e) =>
                  setDocForm((p) => ({ ...p, submittedByName: e.target.value }))
                }
                placeholder="Submitted by"
                className="rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={docForm.documentHash}
                onChange={(e) =>
                  setDocForm((p) => ({ ...p, documentHash: e.target.value }))
                }
                placeholder="Optional SHA-256 audit hash"
                className="sm:col-span-2 rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 font-mono text-xs"
              />
              <div className="sm:col-span-3 flex justify-end">
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-full bg-[#141416] px-5 py-2 text-xs font-medium text-white disabled:opacity-50"
                >
                  Upload Metadata
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* F — ALERTS & RISK MONITORING */}
      {activeTab === "alerts" && (
        <div className="grid gap-5 lg:grid-cols-12">
          <section className="space-y-3 rounded-3xl border border-[#ececf1] bg-white p-6 lg:col-span-8">
            <h3 className="text-base font-semibold text-[#141416]">
              Alerts &amp; Risk Monitoring
            </h3>
            <p className="text-xs text-[#5c5f66]">
              Automatically triggered for upcoming/overdue payments, missing reports, covenant breaches, collateral issues, and financial deterioration.
            </p>
            {(loan.alerts || []).length === 0 ? (
              <p className="rounded-2xl bg-[#faf9fd] p-5 text-xs text-[#5c5f66]">
                No alerts recorded for this loan.
              </p>
            ) : (
              <div className="space-y-3">
                {loan.alerts.map((alert) => {
                  const sevMeta = ALERT_SEVERITY_META[alert.severity] || {
                    label: alert.severity,
                    chip: "bg-[#f1f3f4] text-[#5c5f66]",
                  };
                  const stMeta = ALERT_STATUS_META[alert.status] || {
                    label: alert.status,
                    chip: "bg-[#f1f3f4] text-[#5c5f66]",
                  };
                  return (
                    <article
                      key={alert._id}
                      className="rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${sevMeta.chip}`}
                            >
                              {sevMeta.label}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${stMeta.chip}`}
                            >
                              {stMeta.label}
                            </span>
                            {alert.autoGenerated && (
                              <span className="rounded-full bg-white px-2 py-0.5 text-[10px] text-[#757882]">
                                Auto-detected
                              </span>
                            )}
                          </div>
                          <p className="mt-1.5 text-sm font-semibold text-[#141416]">
                            {alert.title}
                          </p>
                          <p className="mt-0.5 text-xs text-[#5c5f66]">
                            {alert.trigger}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <select
                            aria-label={`Assign alert ${alert.title}`}
                            value={alert.assignedTo || ""}
                            disabled={busy}
                            onChange={(e) =>
                              handleUpdateAlert(alert._id, {
                                assignedToId: e.target.value || null,
                              })
                            }
                            className="rounded-lg border border-[#e2e2ea] bg-white px-2 py-1 text-[11px]"
                          >
                            <option value="">Unassigned</option>
                            {officers.map((o) => (
                              <option key={o._id} value={o._id}>
                                {o.name}
                              </option>
                            ))}
                          </select>
                          <select
                            aria-label={`Update status for alert ${alert.title}`}
                            value={alert.status}
                            disabled={busy}
                            onChange={(e) =>
                              handleUpdateAlert(alert._id, {
                                status: e.target.value,
                              })
                            }
                            className="rounded-lg border border-[#e2e2ea] bg-white px-2 py-1 text-[11px]"
                          >
                            <option value="open">Open</option>
                            <option value="assigned">Assigned</option>
                            <option value="in_progress">In Progress</option>
                            <option value="resolved">Resolved</option>
                            <option value="dismissed">Dismissed</option>
                          </select>
                        </div>
                      </div>
                      {alert.resolutionNotes && (
                        <p className="mt-2 text-[11px] text-[#16794c]">
                          Resolution: {alert.resolutionNotes}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <form
            onSubmit={handleCreateAlert}
            className="space-y-3 rounded-3xl border border-[#ececf1] bg-white p-6 lg:col-span-4"
          >
            <h3 className="text-base font-semibold text-[#141416]">
              Raise Manual Alert
            </h3>
            <select
              value={alertForm.type}
              onChange={(e) =>
                setAlertForm((p) => ({ ...p, type: e.target.value }))
              }
              className="w-full rounded-xl border border-[#e2e2ea] bg-[#faf9fd] px-3 py-2 text-xs"
            >
              <option value="missing_report">Missing report</option>
              <option value="payment_approaching">Payment approaching</option>
              <option value="payment_overdue">Payment overdue</option>
              <option value="covenant_breach">Covenant breach</option>
              <option value="collateral_issue">Collateral issue</option>
              <option value="financial_deterioration">Financial deterioration</option>
              <option value="custom">Custom</option>
            </select>
            <select
              value={alertForm.severity}
              onChange={(e) =>
                setAlertForm((p) => ({ ...p, severity: e.target.value }))
              }
              className="w-full rounded-xl border border-[#e2e2ea] bg-[#faf9fd] px-3 py-2 text-xs"
            >
              <option value="low">Severity: Low</option>
              <option value="medium">Severity: Medium</option>
              <option value="high">Severity: High</option>
              <option value="critical">Severity: Critical</option>
            </select>
            <input
              type="text"
              required
              value={alertForm.title}
              onChange={(e) =>
                setAlertForm((p) => ({ ...p, title: e.target.value }))
              }
              placeholder="Alert title *"
              className="w-full rounded-xl border border-[#e2e2ea] bg-[#faf9fd] px-3 py-2 text-xs"
            />
            <textarea
              rows={3}
              value={alertForm.trigger}
              onChange={(e) =>
                setAlertForm((p) => ({ ...p, trigger: e.target.value }))
              }
              placeholder="Trigger details / risk note"
              className="w-full rounded-xl border border-[#e2e2ea] bg-[#faf9fd] px-3 py-2 text-xs"
            />
            <select
              value={alertForm.assignedToId}
              onChange={(e) =>
                setAlertForm((p) => ({ ...p, assignedToId: e.target.value }))
              }
              className="w-full rounded-xl border border-[#e2e2ea] bg-[#faf9fd] px-3 py-2 text-xs"
            >
              <option value="">Assign later</option>
              {officers.map((o) => (
                <option key={o._id} value={o._id}>
                  {o.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-full bg-[#141416] px-5 py-2.5 text-xs font-medium text-white disabled:opacity-50"
            >
              Create Alert
            </button>
          </form>
        </div>
      )}

      {/* G — BORROWER COMMUNICATION */}
      {activeTab === "communication" && (
        <div className="grid gap-5 lg:grid-cols-12">
          <section className="space-y-3 rounded-3xl border border-[#ececf1] bg-white p-6 lg:col-span-7">
            <h3 className="text-base font-semibold text-[#141416]">
              Borrower Communication Log
            </h3>
            {(loan.communications || []).length === 0 ? (
              <p className="rounded-2xl bg-[#faf9fd] p-5 text-xs text-[#5c5f66]">
                No communications saved for this loan yet.
              </p>
            ) : (
              <div className="space-y-3">
                {loan.communications.map((comm) => (
                  <article
                    key={comm._id}
                    className="rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-[#f2ecff] px-2 py-0.5 text-[10px] font-medium text-[#4b29d6]">
                          {formatLabel(comm.category)}
                        </span>
                        <span className="rounded-full bg-white px-2 py-0.5 text-[10px] text-[#5c5f66]">
                          {formatLabel(comm.direction)} • {formatLabel(comm.channel)}
                        </span>
                        {!comm.visibleToBorrower && (
                          <span className="rounded-full bg-[#fce8e6] px-2 py-0.5 text-[10px] font-medium text-[#c5221f]">
                            Internal Only
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-[#757882]">
                        {formatDateTime(comm.loggedAt)}
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-semibold text-[#141416]">
                      {comm.subject}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#5c5f66]">
                      {comm.message}
                    </p>
                    <p className="mt-2 text-[11px] text-[#757882]">
                      Logged by {comm.loggedByName || "Servicing Officer"} • Status:{" "}
                      {formatLabel(comm.status)}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>

          <form
            onSubmit={handleAddCommunication}
            className="space-y-3 rounded-3xl border border-[#ececf1] bg-white p-6 lg:col-span-5"
          >
            <h3 className="text-base font-semibold text-[#141416]">
              Log Borrower Communication
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={commForm.direction}
                onChange={(e) =>
                  setCommForm((p) => ({ ...p, direction: e.target.value }))
                }
                className="rounded-xl border border-[#e2e2ea] bg-[#faf9fd] px-3 py-2 text-xs"
              >
                <option value="outbound">Outbound</option>
                <option value="inbound">Inbound</option>
                <option value="internal_note">Internal Note</option>
              </select>
              <select
                value={commForm.channel}
                onChange={(e) =>
                  setCommForm((p) => ({ ...p, channel: e.target.value }))
                }
                className="rounded-xl border border-[#e2e2ea] bg-[#faf9fd] px-3 py-2 text-xs"
              >
                <option value="email">Email</option>
                <option value="portal_message">Portal Message</option>
                <option value="phone">Phone</option>
                <option value="meeting">Meeting</option>
                <option value="letter">Formal Letter</option>
              </select>
            </div>
            <select
              value={commForm.category}
              onChange={(e) =>
                setCommForm((p) => ({ ...p, category: e.target.value }))
              }
              className="w-full rounded-xl border border-[#e2e2ea] bg-[#faf9fd] px-3 py-2 text-xs"
            >
              <option value="missing_document">Request missing financial documents</option>
              <option value="repayment_reminder">Send repayment reminder</option>
              <option value="financial_explanation">Ask about financial deterioration</option>
              <option value="collateral_update">Request collateral information</option>
              <option value="covenant_notice">Notify about covenant violation</option>
              <option value="repayment_difficulty">Record repayment difficulty discussion</option>
              <option value="general">General</option>
            </select>
            <input
              type="text"
              required
              value={commForm.subject}
              onChange={(e) =>
                setCommForm((p) => ({ ...p, subject: e.target.value }))
              }
              placeholder="Subject *"
              className="w-full rounded-xl border border-[#e2e2ea] bg-[#faf9fd] px-3 py-2 text-xs"
            />
            <textarea
              required
              rows={4}
              value={commForm.message}
              onChange={(e) =>
                setCommForm((p) => ({ ...p, message: e.target.value }))
              }
              placeholder="Communication message or call summary *"
              className="w-full rounded-xl border border-[#e2e2ea] bg-[#faf9fd] px-3 py-2 text-xs"
            />
            <label className="flex items-center gap-2 text-xs text-[#5c5f66]">
              <input
                type="checkbox"
                checked={commForm.visibleToBorrower}
                onChange={(e) =>
                  setCommForm((p) => ({
                    ...p,
                    visibleToBorrower: e.target.checked,
                  }))
                }
              />
              Visible to borrower on their dashboard
            </label>
            <label className="flex items-center gap-2 text-xs text-[#5c5f66]">
              <input
                type="checkbox"
                checked={commForm.publishToInvestors}
                onChange={(e) =>
                  setCommForm((p) => ({
                    ...p,
                    publishToInvestors: e.target.checked,
                  }))
                }
              />
              Publish summary update to investors
            </label>
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-full bg-[#141416] px-5 py-2.5 text-xs font-medium text-white disabled:opacity-50"
            >
              Save Communication
            </button>
          </form>
        </div>
      )}

      {/* H — SERVICING ACTIVITY LOG */}
      {activeTab === "activity" && (
        <section className="rounded-3xl border border-[#ececf1] bg-white p-6">
          <h3 className="text-base font-semibold text-[#141416]">
            Servicing Activity Log
          </h3>
          <p className="mt-0.5 text-xs text-[#5c5f66]">
            Immutable audit trail of servicing actions for accountability and compliance.
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#ececf1] text-[#757882]">
                  <th className="py-2.5 pr-4">Date</th>
                  <th className="py-2.5 pr-4">Activity</th>
                  <th className="py-2.5 pr-4">Performed By</th>
                  <th className="py-2.5">Event Type</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f2f2f6]">
                {activityLog.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-[#757882]">
                      No activity logged yet.
                    </td>
                  </tr>
                ) : (
                  activityLog.map((ev) => (
                    <tr key={ev._id}>
                      <td className="py-3 pr-4 whitespace-nowrap text-[#5c5f66]">
                        {formatDateTime(ev.createdAt)}
                      </td>
                      <td className="py-3 pr-4 font-medium text-[#141416]">
                        {ev.summary}
                      </td>
                      <td className="py-3 pr-4 text-[#5c5f66]">
                        {ev.actorName || ev.actorEmail || formatLabel(ev.actorRole)}
                      </td>
                      <td className="py-3 font-mono text-[10px] text-[#757882]">
                        {ev.eventType}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* SECTIONS 4 & 5 — INVESTOR UPDATES & BLOCKCHAIN AUDIT REFS */}
      {activeTab === "investor_chain" && (
        <div className="grid gap-5 lg:grid-cols-2">
          {/* Investor Updates Preview & Publisher */}
          <section className="space-y-4 rounded-3xl border border-[#ececf1] bg-white p-6">
            <div>
              <h3 className="text-base font-semibold text-[#141416]">
                Investor-Facing Servicing Updates
              </h3>
              <p className="mt-0.5 text-xs text-[#5c5f66]">
                Investors holding positions in {loan.loanId} see these published updates directly on their dashboard without contacting Accrelith.
              </p>
            </div>

            <div className="space-y-3">
              {(loan.investorUpdates || []).map((upd, idx) => {
                const badge = INVESTOR_BADGE_META[upd.statusBadge] || {
                  label: upd.statusBadge,
                  chip: "bg-[#f2ecff] text-[#4b29d6]",
                };
                return (
                  <article
                    key={upd._id || idx}
                    className="rounded-2xl border border-[#e6e0f8] bg-[#faf8ff] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${badge.chip}`}
                      >
                        {badge.label}
                      </span>
                      <span className="text-[11px] text-[#757882]">
                        {formatDate(upd.publishedAt)}
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-semibold text-[#141416]">
                      {upd.title}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#5c5f66]">
                      {upd.summary}
                    </p>
                    {upd.actionsTaken?.length > 0 && (
                      <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[11px] text-[#141416]">
                        {upd.actionsTaken.map((act, i) => (
                          <li key={i}>{act}</li>
                        ))}
                      </ul>
                    )}
                    {upd.nextUpdate && (
                      <p className="mt-2 text-[11px] text-[#757882]">
                        Next update: <span className="text-[#141416]">{upd.nextUpdate}</span>
                      </p>
                    )}
                  </article>
                );
              })}
            </div>

            <form
              onSubmit={handlePublishInvestorUpdate}
              className="space-y-2.5 rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-4"
            >
              <h4 className="text-xs font-semibold text-[#141416]">
                + Publish Custom Investor Update
              </h4>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={invUpdateForm.eventType}
                  onChange={(e) =>
                    setInvUpdateForm((p) => ({ ...p, eventType: e.target.value }))
                  }
                  className="rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs"
                >
                  <option value="monitoring_completed">Monthly monitoring completed</option>
                  <option value="report_available">Financial report reviewed</option>
                  <option value="collateral_updated">Collateral valuation updated</option>
                  <option value="covenant_issue">Covenant issue identified</option>
                  <option value="repayment_issue">Repayment delay / action status</option>
                  <option value="recovery_initiated">Recovery initiated</option>
                </select>
                <select
                  value={invUpdateForm.statusBadge}
                  onChange={(e) =>
                    setInvUpdateForm((p) => ({ ...p, statusBadge: e.target.value }))
                  }
                  className="rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs"
                >
                  <option value="on_track">On track</option>
                  <option value="update">Update</option>
                  <option value="attention_required">Attention required</option>
                  <option value="critical">Critical update</option>
                  <option value="recovery">Recovery update</option>
                </select>
              </div>
              <input
                type="text"
                required
                value={invUpdateForm.title}
                onChange={(e) =>
                  setInvUpdateForm((p) => ({ ...p, title: e.target.value }))
                }
                placeholder="Update heading *"
                className="w-full rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs"
              />
              <textarea
                required
                rows={3}
                value={invUpdateForm.summary}
                onChange={(e) =>
                  setInvUpdateForm((p) => ({ ...p, summary: e.target.value }))
                }
                placeholder="Investor-safe summary *"
                className="w-full rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs"
              />
              <textarea
                rows={2}
                value={invUpdateForm.actionsText}
                onChange={(e) =>
                  setInvUpdateForm((p) => ({ ...p, actionsText: e.target.value }))
                }
                placeholder="Actions taken (one per line)"
                className="w-full rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={invUpdateForm.nextUpdate}
                onChange={(e) =>
                  setInvUpdateForm((p) => ({ ...p, nextUpdate: e.target.value }))
                }
                placeholder="Next update timing"
                className="w-full rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-full bg-[#141416] px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
              >
                Publish to Investor Dashboard
              </button>
            </form>
          </section>

          {/* Off-Chain vs On-Chain Audit Refs */}
          <section className="space-y-4 rounded-3xl border border-[#ececf1] bg-white p-6">
            <div>
              <h3 className="text-base font-semibold text-[#141416]">
                Blockchain Audit References (Illustrative)
              </h3>
              <p className="mt-0.5 text-xs text-[#5c5f66]">
                Financial reports, inspections, and admin observations remain off-chain. Selected audit hashes and settlement references can be recorded here for tamper-evident traceability.
              </p>
            </div>

            <div className="space-y-2.5">
              {(loan.onChainAuditRefs || []).map((ref, idx) => (
                <div
                  key={ref._id || idx}
                  className="rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[#141416]">
                      {ref.label}
                    </p>
                    <span className="rounded-full bg-[#f2ecff] px-2 py-0.5 text-[10px] text-[#4b29d6]">
                      {ref.network}
                    </span>
                  </div>
                  <p className="mt-1 break-all font-mono text-[11px] text-[#4b29d6]">
                    {ref.txHash}
                  </p>
                  {ref.note && (
                    <p className="mt-1 text-[11px] text-[#5c5f66]">{ref.note}</p>
                  )}
                  <p className="mt-1 text-[10px] text-[#757882]">
                    {formatDateTime(ref.recordedAt)} • {ref.recordedByName}
                  </p>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleAddChainRef}
              className="space-y-2.5 rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-4"
            >
              <h4 className="text-xs font-semibold text-[#141416]">
                + Record Audit Hash Reference
              </h4>
              <input
                type="text"
                required
                value={chainForm.label}
                onChange={(e) =>
                  setChainForm((p) => ({ ...p, label: e.target.value }))
                }
                placeholder="Reference label *"
                className="w-full rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs"
              />
              <input
                type="text"
                required
                value={chainForm.txHash}
                onChange={(e) =>
                  setChainForm((p) => ({ ...p, txHash: e.target.value }))
                }
                placeholder="Tx hash or SHA-256 fingerprint *"
                className="w-full rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 font-mono text-xs"
              />
              <input
                type="text"
                value={chainForm.note}
                onChange={(e) =>
                  setChainForm((p) => ({ ...p, note: e.target.value }))
                }
                placeholder="Note (e.g. anchors Q4 financial report)"
                className="w-full rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-full bg-[#141416] px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
              >
                Record Hash Reference
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
