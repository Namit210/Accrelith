"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileText,
  Mail,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/formatters";
import {
  ACCOUNT_STATUS_META,
  CHECK_STATUS_META,
  DELIVERY_STATUS_META,
  INVESTMENT_STATUS_META,
  INVESTOR_TYPE_BADGE,
  INVESTOR_TYPE_LABELS,
  KYC_STATUS_META,
  computeInvestmentSummary,
  formatShortDateTime,
} from "./investorUtils";
import { DocumentPreviewModal, StatusBadge } from "./InvestorPrimitives";

const PROFILE_TABS = [
  { id: "overview", label: "Overview" },
  { id: "compliance", label: "KYC & Compliance" },
  { id: "investments", label: "Investments" },
  { id: "activity", label: "Activity & Notes" },
  { id: "communications", label: "Communications" },
];

export default function InvestorProfileDrawer({
  investor,
  investorIndex,
  totalInList,
  onPrev,
  onNext,
  auditEntries = [],
  onClose,
  onTriggerAction,
  onAddNote,
  activeTab: controlledTab,
  onTabChange,
}) {
  const ref = useRef(null);
  const pressedOutsideRef = useRef(false);
  const titleId = useId();
  const noteInputId = useId();

  const [localTab, setLocalTab] = useState("overview");
  const activeTab = controlledTab ?? localTab;
  const setActiveTab = onTabChange ?? setLocalTab;
  const [previewDoc, setPreviewDoc] = useState(null);
  const [noteText, setNoteText] = useState("");
  const [noteError, setNoteError] = useState("");

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (investor && !dialog.open) {
      dialog.showModal();
    } else if (!investor && dialog.open) {
      dialog.close();
    }
  }, [investor]);

  const summary = useMemo(() => computeInvestmentSummary(investor), [investor]);

  if (!investor) return null;

  const isOutside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  function handleSaveNote(e) {
    e.preventDefault();
    const trimmed = noteText.trim();
    if (!trimmed) {
      setNoteError("Write a note before saving.");
      return;
    }
    onAddNote(investor.id, trimmed);
    setNoteText("");
    setNoteError("");
  }

  const { compliance } = investor;
  const isSuspended = investor.accountStatus === "suspended";
  const isFlagged = investor.accountStatus === "flagged";

  return (
    <>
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
        className="ml-auto mr-0 my-0 h-dvh max-h-dvh w-full max-w-3xl border-l border-[#e6e6eb] bg-white p-0 text-[#141416] shadow-[0_0_50px_rgba(20,20,22,0.16)]"
      >
        <div className="flex h-full flex-col">
          {/* Header */}
          <div className="border-b border-[#e6e6eb] bg-[#f8f9fb] px-6 py-4">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-[#5c5f66]">{investor.id}</span>
                  <span
                    className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                      INVESTOR_TYPE_BADGE[investor.investorType] || INVESTOR_TYPE_BADGE.retail
                    }`}
                  >
                    {INVESTOR_TYPE_LABELS[investor.investorType] || investor.investorType}
                  </span>
                  <StatusBadge meta={KYC_STATUS_META[investor.kycStatus]} size="xs" />
                  <StatusBadge meta={ACCOUNT_STATUS_META[investor.accountStatus]} size="xs" />
                </div>
                <h1 id={titleId} className="mt-2 truncate text-lg font-semibold text-[#141416]">
                  {investor.name}
                </h1>
                <p className="mt-0.5 text-xs text-[#5c5f66]">
                  {investor.email} · {investor.country}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {totalInList > 1 && (
                  <div className="mr-1 inline-flex items-center rounded-lg border border-[#e6e6eb] bg-white">
                    <button
                      type="button"
                      onClick={onPrev}
                      disabled={investorIndex <= 0}
                      aria-label="Previous investor"
                      className="inline-flex h-8 w-8 items-center justify-center text-[#5c5f66] transition hover:bg-[#f4f5f7] hover:text-[#141416] disabled:opacity-35"
                    >
                      <ChevronLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                    <span className="px-1.5 text-[11px] text-[#5c5f66] tabular-nums">
                      {investorIndex + 1}/{totalInList}
                    </span>
                    <button
                      type="button"
                      onClick={onNext}
                      disabled={investorIndex >= totalInList - 1}
                      aria-label="Next investor"
                      className="inline-flex h-8 w-8 items-center justify-center text-[#5c5f66] transition hover:bg-[#f4f5f7] hover:text-[#141416] disabled:opacity-35"
                    >
                      <ChevronRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close investor profile"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#e6e6eb] bg-white text-[#5c5f66] transition hover:bg-[#f4f5f7] hover:text-[#141416]"
                >
                  <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Admin Actions Bar */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {investor.kycStatus !== "verified" && (
                <button
                  type="button"
                  onClick={() => onTriggerAction("approve_kyc", investor)}
                  className="rounded-lg bg-[#16794c] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#115e3b]"
                >
                  Approve KYC
                </button>
              )}
              {investor.kycStatus !== "rejected" && (
                <button
                  type="button"
                  onClick={() => onTriggerAction("reject_kyc", investor)}
                  className="rounded-lg border border-[#f6c9c5] bg-white px-3 py-1.5 text-xs font-medium text-[#b42318] transition hover:bg-[#fce8e6]"
                >
                  Reject KYC
                </button>
              )}
              <button
                type="button"
                onClick={() => onTriggerAction("request_docs", investor)}
                className="rounded-lg border border-[#d0d5dd] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] transition hover:bg-[#f4f5f7]"
              >
                Request Documents
              </button>
              <button
                type="button"
                onClick={() =>
                  onTriggerAction(isFlagged ? "clear_flag" : "flag_account", investor)
                }
                className="rounded-lg border border-[#d0d5dd] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] transition hover:bg-[#f4f5f7]"
              >
                {isFlagged ? "Clear Flag" : "Flag Account"}
              </button>
              <button
                type="button"
                onClick={() =>
                  onTriggerAction(
                    isSuspended ? "reactivate_account" : "suspend_account",
                    investor
                  )
                }
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  isSuspended
                    ? "border-[#ccebd8] bg-[#e8f6ee] text-[#16794c] hover:bg-[#d8f1e2]"
                    : "border-[#e6e6eb] bg-white text-[#5c5f66] hover:border-[#f6c9c5] hover:bg-[#fce8e6] hover:text-[#b42318]"
                }`}
              >
                {isSuspended ? "Reactivate Account" : "Suspend Account"}
              </button>
            </div>
          </div>

          {/* Contractual Safeguard Banner when Suspended */}
          {isSuspended && (
            <div className="flex items-start gap-2.5 border-b border-[#f3dca0] bg-[#fef7e0]/60 px-6 py-2.5 text-xs text-[#7d4900]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>
                <strong>Account suspended.</strong> New subscriptions are disabled. Existing investments ({formatCurrency(summary.totalInvested)}) and contractual repayment rights remain fully intact.
              </span>
            </div>
          )}

          {/* Profile Tabs */}
          <div className="border-b border-[#e6e6eb] bg-white px-6">
            <div
              role="tablist"
              aria-label="Investor profile sections"
              className="flex gap-5 overflow-x-auto"
            >
              {PROFILE_TABS.map((tab) => {
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    id={`inv-profile-tab-${tab.id}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveTab(tab.id)}
                    className={`shrink-0 border-b-2 py-3 text-xs font-medium transition ${
                      selected
                        ? "border-[#141416] text-[#141416]"
                        : "border-transparent text-[#5c5f66] hover:text-[#141416]"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto px-6 py-5">
            {/* TAB 1: OVERVIEW */}
            <div
              role="tabpanel"
              aria-labelledby="inv-profile-tab-overview"
              hidden={activeTab !== "overview"}
            >
              <div className="space-y-6">
                {/* Personal Information */}
                <section>
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[#5c5f66]">
                    Personal Information
                  </h2>
                  <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-4 rounded-xl border border-[#e6e6eb] bg-white p-4 text-xs sm:grid-cols-2">
                    <div>
                      <dt className="text-[#757882]">Full Name / Entity</dt>
                      <dd className="mt-0.5 font-medium text-[#141416]">{investor.name}</dd>
                    </div>
                    {investor.contactPerson && (
                      <div>
                        <dt className="text-[#757882]">Primary Contact</dt>
                        <dd className="mt-0.5 font-medium text-[#141416]">{investor.contactPerson}</dd>
                      </div>
                    )}
                    <div>
                      <dt className="text-[#757882]">Email</dt>
                      <dd className="mt-0.5 font-medium text-[#141416]">{investor.email}</dd>
                    </div>
                    <div>
                      <dt className="text-[#757882]">Phone</dt>
                      <dd className="mt-0.5 font-medium text-[#141416] tabular-nums">{investor.phone}</dd>
                    </div>
                    <div>
                      <dt className="text-[#757882]">Country</dt>
                      <dd className="mt-0.5 font-medium text-[#141416]">{investor.country}</dd>
                    </div>
                    <div>
                      <dt className="text-[#757882]">Investor Type</dt>
                      <dd className="mt-0.5 font-medium text-[#141416]">
                        {INVESTOR_TYPE_LABELS[investor.investorType] || investor.investorType}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#757882]">Registration Date</dt>
                      <dd className="mt-0.5 font-medium text-[#141416]">{formatDate(investor.registeredAt)}</dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="text-[#757882]">Registered Address</dt>
                      <dd className="mt-0.5 font-medium text-[#141416]">{investor.address}</dd>
                    </div>
                  </dl>
                </section>

                {/* Investment Overview */}
                <section>
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-[#5c5f66]">
                      Investment Overview
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab("investments")}
                      className="text-xs font-medium text-[#4b29d6] hover:underline"
                    >
                      View history
                    </button>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    <div className="rounded-xl border border-[#e6e6eb] p-3">
                      <p className="text-[11px] text-[#757882]">Total Invested</p>
                      <p className="mt-1 text-base font-semibold text-[#141416] tabular-nums">
                        {formatCurrency(summary.totalInvested)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#e6e6eb] p-3">
                      <p className="text-[11px] text-[#757882]">Active Investments</p>
                      <p className="mt-1 text-base font-semibold text-[#141416] tabular-nums">
                        {summary.activeInvestments}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#e6e6eb] p-3">
                      <p className="text-[11px] text-[#757882]">Outstanding Principal</p>
                      <p className="mt-1 text-base font-semibold text-[#141416] tabular-nums">
                        {formatCurrency(summary.outstandingPrincipal)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#e6e6eb] p-3">
                      <p className="text-[11px] text-[#757882]">Principal Repaid</p>
                      <p className="mt-1 text-base font-semibold text-[#141416] tabular-nums">
                        {formatCurrency(summary.principalRepaid)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#e6e6eb] p-3">
                      <p className="text-[11px] text-[#757882]">Returns Received</p>
                      <p className="mt-1 text-base font-semibold text-[#16794c] tabular-nums">
                        {formatCurrency(summary.returnsReceived)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#e6e6eb] p-3">
                      <p className="text-[11px] text-[#757882]">Pending Distributions</p>
                      <p className="mt-1 text-base font-semibold text-[#141416] tabular-nums">
                        {formatCurrency(summary.pendingDistributions)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#e6e6eb] p-3 col-span-2 sm:col-span-1 lg:col-span-2">
                      <p className="text-[11px] text-[#757882]">Default-Affected</p>
                      <p
                        className={`mt-1 text-base font-semibold tabular-nums ${
                          summary.defaultAffected > 0 ? "text-[#b42318]" : "text-[#141416]"
                        }`}
                      >
                        {summary.defaultAffected}{" "}
                        <span className="text-xs font-normal text-[#757882]">
                          {summary.defaultAffected === 1 ? "deal" : "deals"}
                        </span>
                      </p>
                    </div>
                  </div>
                </section>

                {/* Separation of Identity & Accreditation Summary */}
                <section>
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-[#5c5f66]">
                      Compliance Snapshot
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab("compliance")}
                      className="text-xs font-medium text-[#4b29d6] hover:underline"
                    >
                      Open KYC details
                    </button>
                  </div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div className="flex items-center justify-between rounded-xl border border-[#e6e6eb] px-4 py-3">
                      <div>
                        <p className="text-xs font-medium text-[#141416]">Identity Verification</p>
                        <p className="text-[11px] text-[#757882]">{compliance.identity.reference}</p>
                      </div>
                      <StatusBadge meta={CHECK_STATUS_META[compliance.identity.status]} size="xs" />
                    </div>
                    <div className="flex items-center justify-between rounded-xl border border-[#e6e6eb] px-4 py-3">
                      <div>
                        <p className="text-xs font-medium text-[#141416]">Accreditation Verification</p>
                        <p className="text-[11px] text-[#757882]">Tracked separately from identity</p>
                      </div>
                      <StatusBadge meta={CHECK_STATUS_META[compliance.accreditation.status]} size="xs" />
                    </div>
                  </div>
                </section>
              </div>
            </div>

            {/* TAB 2: KYC & COMPLIANCE */}
            <div
              role="tabpanel"
              aria-labelledby="inv-profile-tab-compliance"
              hidden={activeTab !== "compliance"}
            >
              <div className="space-y-5">
                {/* Identity & Core KYC */}
                <section className="rounded-xl border border-[#e6e6eb] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ececf1] pb-3">
                    <div>
                      <h2 className="text-sm font-semibold text-[#141416]">
                        Identity Verification (KYC / KYB)
                      </h2>
                      <p className="text-xs text-[#757882]">{compliance.identity.method}</p>
                    </div>
                    <StatusBadge meta={CHECK_STATUS_META[compliance.identity.status]} size="xs" />
                  </div>
                  <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-3">
                    <div>
                      <dt className="text-[#757882]">Reference</dt>
                      <dd className="mt-0.5 font-mono text-[#141416]">{compliance.identity.reference}</dd>
                    </div>
                    <div>
                      <dt className="text-[#757882]">Verified On</dt>
                      <dd className="mt-0.5 text-[#141416]">
                        {compliance.identity.verifiedAt ? formatDate(compliance.identity.verifiedAt) : "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#757882]">Expires</dt>
                      <dd className="mt-0.5 text-[#141416]">
                        {compliance.identity.expiryDate ? formatDate(compliance.identity.expiryDate) : "—"}
                      </dd>
                    </div>
                  </dl>
                  <p className="mt-3 text-xs leading-relaxed text-[#5c5f66]">{compliance.identity.details}</p>
                </section>

                {/* Address & AML Grid */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <section className="rounded-xl border border-[#e6e6eb] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs font-semibold text-[#141416]">Address Verification</h3>
                      <StatusBadge meta={CHECK_STATUS_META[compliance.address.status]} size="xs" />
                    </div>
                    <p className="mt-2 text-[11px] font-medium text-[#344054]">{compliance.address.method}</p>
                    <p className="mt-1 text-xs leading-relaxed text-[#5c5f66]">{compliance.address.details}</p>
                  </section>

                  <section className="rounded-xl border border-[#e6e6eb] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs font-semibold text-[#141416]">AML Screening</h3>
                      <StatusBadge meta={CHECK_STATUS_META[compliance.aml.status]} size="xs" />
                    </div>
                    <p className="mt-2 text-[11px] font-medium text-[#344054]">
                      {compliance.aml.provider} · Risk: {compliance.aml.riskScore}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#5c5f66]">{compliance.aml.details}</p>
                    <p className="mt-2 text-[11px] text-[#757882]">
                      Last screened: {compliance.aml.lastScreened}
                    </p>
                  </section>
                </div>

                {/* Accreditation (Explicitly Separate from Identity) */}
                <section className="rounded-xl border border-[#e6e6eb] bg-[#f8f9fb]/60 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e6e6eb] pb-3">
                    <div>
                      <h2 className="text-sm font-semibold text-[#141416]">
                        Accreditation Verification
                      </h2>
                      <p className="text-[11px] text-[#5c5f66]">
                        Evaluated independently from identity verification to determine deal eligibility.
                      </p>
                    </div>
                    <StatusBadge meta={CHECK_STATUS_META[compliance.accreditation.status]} size="xs" />
                  </div>
                  <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
                    <div>
                      <dt className="text-[#757882]">Qualification Basis</dt>
                      <dd className="mt-0.5 font-medium text-[#141416]">{compliance.accreditation.basis}</dd>
                    </div>
                    <div>
                      <dt className="text-[#757882]">Verification Source</dt>
                      <dd className="mt-0.5 text-[#141416]">{compliance.accreditation.verifier}</dd>
                    </div>
                    <div>
                      <dt className="text-[#757882]">Verified On</dt>
                      <dd className="mt-0.5 text-[#141416]">
                        {compliance.accreditation.verifiedAt
                          ? formatDate(compliance.accreditation.verifiedAt)
                          : "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#757882]">Expiry Date</dt>
                      <dd className="mt-0.5 text-[#141416]">
                        {compliance.accreditation.expiryDate
                          ? formatDate(compliance.accreditation.expiryDate)
                          : "—"}
                      </dd>
                    </div>
                  </dl>
                  <p className="mt-3 text-xs leading-relaxed text-[#5c5f66]">{compliance.accreditation.details}</p>
                </section>

                {/* Uploaded Documents */}
                <section>
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[#5c5f66]">
                    Uploaded Documents
                  </h2>
                  {compliance.documents.length === 0 ? (
                    <p className="mt-2 text-xs text-[#757882]">No documents uploaded yet.</p>
                  ) : (
                    <ul className="mt-2.5 divide-y divide-[#ececf1] rounded-xl border border-[#e6e6eb] bg-white">
                      {compliance.documents.map((doc) => (
                        <li key={doc.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <FileText className="h-4 w-4 shrink-0 text-[#5c5f66]" strokeWidth={1.75} aria-hidden="true" />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-medium text-[#141416]">{doc.name}</p>
                              <p className="text-[11px] text-[#757882]">
                                {doc.category} · {doc.size} · {formatDate(doc.uploadedAt)}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <StatusBadge meta={CHECK_STATUS_META[doc.status]} size="xs" />
                            <button
                              type="button"
                              onClick={() => setPreviewDoc(doc)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#d0d5dd] bg-white px-2.5 py-1 text-xs font-medium text-[#344054] hover:bg-[#f4f5f7]"
                            >
                              <Eye className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                              Preview
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                {/* Verification History */}
                <section>
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[#5c5f66]">
                    Verification History
                  </h2>
                  <ol className="mt-2.5 space-y-2.5 rounded-xl border border-[#e6e6eb] p-4">
                    {compliance.history.map((item) => (
                      <li key={item.id} className="flex gap-3 text-xs">
                        <span className="w-24 shrink-0 font-mono text-[11px] text-[#757882] tabular-nums">
                          {item.date}
                        </span>
                        <div className="min-w-0">
                          <p className="text-[#141416]">{item.event}</p>
                          <p className="text-[11px] text-[#757882]">{item.actor}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </section>
              </div>
            </div>

            {/* TAB 3: INVESTMENTS */}
            <div
              role="tabpanel"
              aria-labelledby="inv-profile-tab-investments"
              hidden={activeTab !== "investments"}
            >
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-[#e6e6eb] p-3">
                    <p className="text-[11px] text-[#757882]">Total Invested</p>
                    <p className="mt-1 text-base font-semibold text-[#141416] tabular-nums">
                      {formatCurrency(summary.totalInvested)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#e6e6eb] p-3">
                    <p className="text-[11px] text-[#757882]">Outstanding Principal</p>
                    <p className="mt-1 text-base font-semibold text-[#141416] tabular-nums">
                      {formatCurrency(summary.outstandingPrincipal)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#e6e6eb] p-3 col-span-2 sm:col-span-1">
                    <p className="text-[11px] text-[#757882]">Pending Distributions</p>
                    <p className="mt-1 text-base font-semibold text-[#141416] tabular-nums">
                      {formatCurrency(summary.pendingDistributions)}
                    </p>
                  </div>
                </div>

                {investor.investments.length === 0 ? (
                  <div className="rounded-xl border border-[#e6e6eb] bg-[#f8f9fb] px-6 py-10 text-center text-xs text-[#5c5f66]">
                    No deal allocations recorded for this investor yet.
                  </div>
                ) : (
                  <div tabIndex={0} role="region" aria-labelledby="inv-history-caption" className="overflow-x-auto rounded-xl border border-[#e6e6eb]">
                    <table className="min-w-[560px] w-full border-collapse text-left text-xs">
                      <caption id="inv-history-caption" className="visually-hidden">
                        Investment history for {investor.name}
                      </caption>
                      <thead className="border-b border-[#e6e6eb] bg-[#f8f9fb] text-[#5c5f66]">
                        <tr>
                          <th scope="col" className="px-3.5 py-2.5 font-medium">Deal ID</th>
                          <th scope="col" className="px-3.5 py-2.5 font-medium">Deal Name</th>
                          <th scope="col" className="px-3.5 py-2.5 text-right font-medium">Invested</th>
                          <th scope="col" className="px-3.5 py-2.5 font-medium">Date</th>
                          <th scope="col" className="px-3.5 py-2.5 font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#ececf1]">
                        {investor.investments.map((item) => (
                          <tr key={`${item.dealId}-${item.date}`} className="hover:bg-[#faf9fd]">
                            <td className="whitespace-nowrap px-3.5 py-3 font-mono text-[11px] text-[#5c5f66]">
                              {item.dealId}
                            </td>
                            <td className="px-3.5 py-3 font-medium text-[#141416]">
                              {item.dealName}
                            </td>
                            <td className="whitespace-nowrap px-3.5 py-3 text-right font-medium text-[#141416] tabular-nums">
                              {formatCurrency(item.amount)}
                            </td>
                            <td className="whitespace-nowrap px-3.5 py-3 text-[#5c5f66]">
                              {formatDate(item.date)}
                            </td>
                            <td className="whitespace-nowrap px-3.5 py-3">
                              <StatusBadge meta={INVESTMENT_STATUS_META[item.status]} size="xs" />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {isSuspended && investor.investments.length > 0 && (
                  <p className="text-[11px] leading-relaxed text-[#5c5f66]">
                    Note: Contractual repayment schedules and distribution entitlements remain preserved despite account suspension.
                  </p>
                )}
              </div>
            </div>

            {/* TAB 4: ACTIVITY & NOTES */}
            <div
              role="tabpanel"
              aria-labelledby="inv-profile-tab-activity"
              hidden={activeTab !== "activity"}
            >
              <div className="space-y-5">
                {/* Account Activity Summary */}
                <dl className="grid gap-4 rounded-xl border border-[#e6e6eb] p-4 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-[#757882]">Last Login</dt>
                    <dd className="mt-0.5 font-medium text-[#141416] tabular-nums">
                      {formatShortDateTime(investor.lastLogin)}
                    </dd>
                    <dd className="mt-0.5 text-[11px] text-[#757882]">{investor.lastLoginMeta}</dd>
                  </div>
                  <div>
                    <dt className="text-[#757882]">Registration Date</dt>
                    <dd className="mt-0.5 font-medium text-[#141416]">
                      {formatDate(investor.registeredAt)}
                    </dd>
                  </div>
                </dl>

                {/* Unusual Activity */}
                {investor.unusualActivity.length > 0 && (
                  <section className="rounded-xl border border-[#f3dca0] bg-[#fef7e0]/45 p-4">
                    <h2 className="flex items-center gap-2 text-xs font-semibold text-[#9a5b00]">
                      <AlertTriangle className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      Unusual Activity
                    </h2>
                    <ul className="mt-2.5 space-y-2 text-xs">
                      {investor.unusualActivity.map((ua) => (
                        <li key={ua.id} className="rounded-lg border border-[#f3dca0] bg-white p-3">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-medium text-[#141416]">{ua.title}</p>
                            <span className="font-mono text-[10px] text-[#757882]">{ua.date}</span>
                          </div>
                          <p className="mt-1 text-[#5c5f66]">{ua.detail}</p>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {/* Compliance Alerts */}
                {investor.complianceAlerts.length > 0 && (
                  <section className="rounded-xl border border-[#e6e6eb] p-4">
                    <h2 className="flex items-center gap-2 text-xs font-semibold text-[#141416]">
                      <ShieldAlert className="h-4 w-4 text-[#5c5f66]" strokeWidth={1.75} aria-hidden="true" />
                      Compliance Alerts
                    </h2>
                    <ul className="mt-2.5 space-y-2 text-xs">
                      {investor.complianceAlerts.map((alert) => (
                        <li key={alert.id} className="rounded-lg border border-[#ececf1] bg-[#f8f9fb] p-3">
                          <p className="font-medium text-[#141416]">{alert.title}</p>
                          <p className="mt-0.5 text-[#5c5f66]">{alert.detail}</p>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {/* Internal Admin Notes */}
                <section>
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[#5c5f66]">
                    Internal Admin Notes
                  </h2>
                  <form onSubmit={handleSaveNote} className="mt-2.5 space-y-2">
                    <label htmlFor={noteInputId} className="visually-hidden">
                      Add internal admin note
                    </label>
                    <textarea
                      id={noteInputId}
                      rows={2}
                      value={noteText}
                      onChange={(e) => {
                        setNoteText(e.target.value);
                        if (noteError) setNoteError("");
                      }}
                      placeholder="Add an internal compliance or servicing note (not visible to investor)..."
                      className="w-full rounded-xl border border-[#d0d5dd] px-3 py-2 text-xs text-[#141416] placeholder:text-[#757882]"
                    />
                    {noteError && <p className="text-xs text-[#b42318]">{noteError}</p>}
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        className="rounded-lg bg-[#141416] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-[#2a2a30]"
                      >
                        Add Internal Note
                      </button>
                    </div>
                  </form>

                  {investor.notes.length === 0 ? (
                    <p className="mt-3 text-xs text-[#757882]">No internal notes recorded yet.</p>
                  ) : (
                    <ul className="mt-3 space-y-2">
                      {investor.notes.map((n) => (
                        <li key={n.id} className="rounded-xl border border-[#e6e6eb] bg-[#f8f9fb] p-3 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-[#141416]">{n.author}</span>
                            <span className="font-mono text-[10px] text-[#757882]">{n.date}</span>
                          </div>
                          <p className="mt-1 leading-relaxed text-[#344054]">{n.text}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                {/* Investor-scoped Audit Log */}
                {auditEntries.length > 0 && (
                  <section>
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-[#5c5f66]">
                      Audit History
                    </h2>
                    <ul className="mt-2.5 divide-y divide-[#ececf1] rounded-xl border border-[#e6e6eb]">
                      {auditEntries.map((a) => (
                        <li key={a.id} className="px-4 py-2.5 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-medium text-[#141416]">{a.action}</span>
                            <span className="font-mono text-[10px] text-[#757882]">{a.timestamp}</span>
                          </div>
                          <p className="mt-0.5 text-[#5c5f66]">{a.details}</p>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>
            </div>

            {/* TAB 5: COMMUNICATIONS */}
            <div
              role="tabpanel"
              aria-labelledby="inv-profile-tab-communications"
              hidden={activeTab !== "communications"}
            >
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-[#141416]">Notification History</h2>
                    <p className="text-xs text-[#5c5f66]">
                      Messages dispatched to {investor.email}. Automated emails log here on KYC & account actions.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onTriggerAction("request_docs", investor)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#d0d5dd] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] hover:bg-[#f4f5f7]"
                  >
                    <Mail className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    Send Document Request
                  </button>
                </div>

                {investor.communications.length === 0 ? (
                  <p className="rounded-xl border border-[#e6e6eb] bg-[#f8f9fb] px-6 py-10 text-center text-xs text-[#5c5f66]">
                    No notifications sent to this investor yet.
                  </p>
                ) : (
                  <div tabIndex={0} role="region" aria-labelledby="inv-comms-caption" className="overflow-x-auto rounded-xl border border-[#e6e6eb]">
                    <table className="min-w-[540px] w-full border-collapse text-left text-xs">
                      <caption id="inv-comms-caption" className="visually-hidden">
                        Notification history for {investor.name}
                      </caption>
                      <thead className="border-b border-[#e6e6eb] bg-[#f8f9fb] text-[#5c5f66]">
                        <tr>
                          <th scope="col" className="px-3.5 py-2.5 font-medium">Date</th>
                          <th scope="col" className="px-3.5 py-2.5 font-medium">Purpose</th>
                          <th scope="col" className="px-3.5 py-2.5 font-medium">Message</th>
                          <th scope="col" className="px-3.5 py-2.5 font-medium">Delivery</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#ececf1]">
                        {investor.communications.map((msg) => (
                          <tr key={msg.id} className="hover:bg-[#faf9fd]">
                            <td className="whitespace-nowrap px-3.5 py-3 text-[#5c5f66]">
                              {formatDate(msg.date)}
                            </td>
                            <td className="whitespace-nowrap px-3.5 py-3 font-medium text-[#344054]">
                              {msg.purpose}
                            </td>
                            <td className="px-3.5 py-3 text-[#141416]">
                              {msg.subject}
                            </td>
                            <td className="whitespace-nowrap px-3.5 py-3">
                              <StatusBadge meta={DELIVERY_STATUS_META[msg.status]} size="xs" />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </dialog>

      <DocumentPreviewModal
        doc={previewDoc}
        investorName={investor.name}
        onClose={() => setPreviewDoc(null)}
      />
    </>
  );
}
