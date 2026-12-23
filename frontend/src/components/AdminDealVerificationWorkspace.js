"use client";

import { useEffect, useMemo, useState } from "react";
import { API_URL, apiFetch } from "@/lib/api";
import {
  formatAssetType,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatDocCategory,
  formatFileSize,
} from "@/lib/formatters";

export const VERIFICATION_STATUS_META = {
  pending_verification: {
    label: "Pending verification",
    chip: "bg-[#fef7e0] text-[#b06000]",
  },
  in_review: {
    label: "In review",
    chip: "bg-[#e8f0fe] text-[#1a56db]",
  },
  more_info_required: {
    label: "More information required",
    chip: "bg-[#fff4e5] text-[#9a4b00]",
  },
  approved: {
    label: "Approved",
    chip: "bg-[#e8f6ee] text-[#16794c]",
  },
  rejected: {
    label: "Rejected",
    chip: "bg-[#fce8e6] text-[#c5221f]",
  },
};

export const RISK_BADGE_META = {
  unassessed: { label: "Unassessed", chip: "bg-[#f1f3f4] text-[#5c5f66]" },
  low: { label: "Low risk", chip: "bg-[#e8f6ee] text-[#16794c]" },
  medium: { label: "Medium risk", chip: "bg-[#fef7e0] text-[#b06000]" },
  high: { label: "High risk", chip: "bg-[#fff0e6] text-[#b44300]" },
  critical: { label: "Critical risk", chip: "bg-[#fce8e6] text-[#c5221f]" },
};

const ITEM_STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "verified", label: "Verified" },
  { value: "issue_found", label: "Issue Found" },
  { value: "more_info_required", label: "More Info Required" },
  { value: "not_applicable", label: "N/A" },
];

const ITEM_STATUS_CHIP = {
  pending: "bg-[#f1f3f4] text-[#5c5f66]",
  verified: "bg-[#e8f6ee] text-[#16794c]",
  issue_found: "bg-[#fce8e6] text-[#c5221f]",
  more_info_required: "bg-[#fff4e5] text-[#9a4b00]",
  not_applicable: "bg-[#f1f3f4] text-[#757882]",
};

const DOC_STATUS_META = {
  pending_review: { label: "Pending review", chip: "bg-[#fef7e0] text-[#b06000]" },
  verified: { label: "Verified", chip: "bg-[#e8f6ee] text-[#16794c]" },
  rejected: { label: "Rejected", chip: "bg-[#fce8e6] text-[#c5221f]" },
  more_info_required: { label: "More info required", chip: "bg-[#fff4e5] text-[#9a4b00]" },
};

const SECTION_FIELDS = {
  borrower: [
    {
      key: "fullName",
      label: "Borrower Name",
      placeholder: "Legal full name of borrower or primary contact",
      multiline: false,
    },
    {
      key: "businessName",
      label: "Business / Entity Name",
      placeholder: "Registered borrowing entity or LLC",
      multiline: false,
    },
    {
      key: "taxDetails",
      label: "Tax Details (EIN / TIN / Tax ID)",
      placeholder: "Tax identification number, jurisdiction & filing status",
      multiline: false,
    },
    {
      key: "financialHistory",
      label: "Financial History (Available Financial Records)",
      placeholder: "Summary of reviewed bank records, prior loans, credit & fundraising history",
      multiline: true,
    },
  ],
  property: [
    {
      key: "ownership",
      label: "Property Ownership",
      placeholder: "Title holder name, vesting type, ownership verification source",
      multiline: false,
    },
    {
      key: "address",
      label: "Property Address",
      placeholder: "Full street address, city, state/province, country",
      multiline: false,
    },
    {
      key: "marketValue",
      label: "Market Value",
      placeholder: "Appraised value, valuation date, appraiser name",
      multiline: false,
    },
    {
      key: "titleVerification",
      label: "Title Verification",
      placeholder: "Deed verification, title company report number, encumbrances",
      multiline: false,
    },
    {
      key: "existingMortgageCheck",
      label: "Existing Mortgage Check",
      placeholder: "Senior/junior mortgages, payoff balance, priority status",
      multiline: true,
    },
    {
      key: "propertyCondition",
      label: "Property Condition",
      placeholder: "Inspection findings, occupancy, deferred maintenance",
      multiline: true,
    },
    {
      key: "insurance",
      label: "Insurance",
      placeholder: "Carrier, policy number, coverage amount, expiry date",
      multiline: false,
    },
  ],
  financial: [
    {
      key: "financialStatements",
      label: "Financial Statements",
      placeholder: "Audited/unaudited P&L, balance sheet, tax returns reviewed",
      multiline: true,
    },
    {
      key: "existingLiabilities",
      label: "Existing Liabilities & Outstanding Loans",
      placeholder: "Debt schedule, lenders, maturities, monthly debt service",
      multiline: true,
    },
    {
      key: "incomeAndCashFlow",
      label: "Income & Cash Flow",
      placeholder: "Rent roll, NOI, operating expenses, net monthly cash flow",
      multiline: true,
    },
    {
      key: "repaymentSource",
      label: "Repayment Source",
      placeholder: "Primary & secondary exit/repayment strategy (refinance, sale, cash flow)",
      multiline: false,
    },
    {
      key: "ltvRatio",
      label: "LTV Ratio",
      placeholder: "Loan-to-value calculation and supporting collateral basis",
      multiline: false,
    },
    {
      key: "debtRepaymentCapacity",
      label: "Debt Repayment Capacity (DSCR)",
      placeholder: "DSCR calculation, interest reserve, stress-test coverage",
      multiline: false,
    },
  ],
  legal: [
    {
      key: "loanAgreement",
      label: "Loan Agreement",
      placeholder: "Execution status, governing law, key covenants & maturity terms",
      multiline: false,
    },
    {
      key: "securityAgreement",
      label: "Mortgage or Security Agreement",
      placeholder: "Collateral description, deed of trust / mortgage execution status",
      multiline: false,
    },
    {
      key: "titleAndLienSearch",
      label: "Property Title & Lien Search",
      placeholder: "Search date, provider, tax/mechanic/judgment lien findings",
      multiline: true,
    },
    {
      key: "borrowerAuthorization",
      label: "Borrower Authorization",
      placeholder: "Board resolution, operating agreement, signing authority verified",
      multiline: false,
    },
    {
      key: "spvDocs",
      label: "SPV Docs (if SPV is used)",
      placeholder: "Formation certificate, operating agreement, cap table, EIN",
      multiline: true,
      requiresSpv: true,
    },
    {
      key: "securityRegistration",
      label: "Security Registration Evidence",
      placeholder: "UCC filing / county recording receipt, registration reference",
      multiline: false,
    },
    {
      key: "legalOpinion",
      label: "Legal Opinion or Review",
      placeholder: "Counsel name, opinion date, enforceability confirmation",
      multiline: true,
    },
    {
      key: "regulatoryDocs",
      label: "Relevant Regulatory & Offering Documentation",
      placeholder: "PPM, subscription docs, exemption filings, compliance checks",
      multiline: true,
    },
  ],
};

const WORKSPACE_TABS = [
  { id: "borrower", code: "A", label: "Borrower" },
  { id: "property", code: "B", label: "Property" },
  { id: "financial", code: "C", label: "Financial" },
  { id: "legal", code: "D", label: "Legal & Security" },
  { id: "documents", code: "E", label: "Documents" },
  { id: "risk", code: "F", label: "Risk & Decision" },
  { id: "audit", code: "•", label: "Audit Trail" },
];

const RISK_DIMENSIONS = [
  { key: "borrower", label: "Borrower Risk" },
  { key: "property", label: "Property Risk" },
  { key: "financial", label: "Financial Risk" },
  { key: "legal", label: "Legal & Security Risk" },
  { key: "overall", label: "Overall Risk Rating" },
];

const INITIAL_NEW_DOC = {
  title: "",
  category: "legal",
  fileName: "",
  description: "",
  visibility: "admin",
  isPublished: false,
};

function buildSectionDraft(section, verificationSection = {}) {
  const draft = {};
  if (section === "legal") {
    draft.spvUsed = Boolean(verificationSection?.spvUsed);
  }
  for (const field of SECTION_FIELDS[section] || []) {
    const existing = verificationSection?.[field.key] || {};
    draft[field.key] = {
      value: existing.value || "",
      status: existing.status || (field.requiresSpv && !verificationSection?.spvUsed ? "not_applicable" : "pending"),
      notes: existing.notes || "",
    };
  }
  return draft;
}

function buildRiskDraft(risk = {}) {
  const draft = { internalNotes: risk?.internalNotes || "" };
  for (const dim of RISK_DIMENSIONS) {
    draft[dim.key] = {
      level: risk?.[dim.key]?.level || "unassessed",
      notes: risk?.[dim.key]?.notes || "",
    };
  }
  return draft;
}

function ChecklistSectionForm({
  section,
  title,
  description,
  serverData,
  saving,
  onSave,
}) {
  const [draft, setDraft] = useState(() => buildSectionDraft(section, serverData));

  const fields = SECTION_FIELDS[section] || [];

  function updateField(key, patch) {
    setDraft((prev) => ({
      ...prev,
      [key]: { ...prev[key], ...patch },
    }));
  }

  function handleSpvToggle(checked) {
    setDraft((prev) => ({
      ...prev,
      spvUsed: checked,
      spvDocs: {
        ...prev.spvDocs,
        status: checked
          ? prev.spvDocs?.status === "not_applicable"
            ? "pending"
            : prev.spvDocs?.status || "pending"
          : "not_applicable",
      },
    }));
  }

  function handleSubmit(e) {
    e.preventDefault();
    onSave(section, draft);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#ececf1] pb-4">
        <div>
          <h3 className="text-lg font-semibold text-[#141416]">{title}</h3>
          <p className="mt-0.5 text-sm text-[#5c5f66]">{description}</p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="rounded-full bg-[#141416] px-5 py-2 text-xs font-medium text-white transition hover:bg-[#2a2a30] disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save Verification"}
        </button>
      </div>

      {section === "legal" && (
        <label className="flex items-center gap-3 rounded-2xl border border-[#ececf1] bg-[#faf9fd] px-4 py-3 text-sm text-[#141416]">
          <input
            type="checkbox"
            checked={Boolean(draft.spvUsed)}
            onChange={(e) => handleSpvToggle(e.target.checked)}
            className="h-4 w-4 accent-[#623cea]"
          />
          <span>
            <strong className="font-medium">SPV is used for this deal</strong>
            <span className="ml-2 text-xs text-[#5c5f66]">
              (Enables mandatory SPV Docs verification below)
            </span>
          </span>
        </label>
      )}

      <div className="space-y-4">
        {fields.map((field) => {
          const item = draft[field.key] || { value: "", status: "pending", notes: "" };
          const meta = serverData?.[field.key] || {};
          const disabledSpv = field.requiresSpv && !draft.spvUsed;
          const statusChip = ITEM_STATUS_CHIP[item.status] || ITEM_STATUS_CHIP.pending;

          return (
            <div
              key={field.key}
              className={`rounded-2xl border p-4 transition ${
                item.status === "issue_found"
                  ? "border-[#f6aea9] bg-[#fffafa]"
                  : item.status === "more_info_required"
                    ? "border-[#fdd69b] bg-[#fffdf7]"
                    : item.status === "verified"
                      ? "border-[#ceead6] bg-[#fafffc]"
                      : "border-[#ececf1] bg-white"
              } ${disabledSpv ? "opacity-65" : ""}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor={`ver-${section}-${field.key}`}
                  className="text-sm font-medium text-[#141416]"
                >
                  {field.label}
                </label>

                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${statusChip}`}
                  >
                    {ITEM_STATUS_OPTIONS.find((o) => o.value === item.status)?.label || item.status}
                  </span>
                  <select
                    aria-label={`Verification status for ${field.label}`}
                    value={item.status}
                    disabled={disabledSpv}
                    onChange={(e) => updateField(field.key, { status: e.target.value })}
                    className="rounded-full border border-[#dadce0] bg-white px-3 py-1 text-xs text-[#141416]"
                  >
                    {ITEM_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-3 grid gap-3 lg:grid-cols-2">
                <div>
                  <span className="mb-1 block text-[11px] font-medium text-[#757882]">
                    Verified Details / Record Value
                  </span>
                  {field.multiline ? (
                    <textarea
                      id={`ver-${section}-${field.key}`}
                      rows={2}
                      disabled={disabledSpv}
                      value={item.value}
                      onChange={(e) => updateField(field.key, { value: e.target.value })}
                      placeholder={disabledSpv ? "Not applicable (no SPV)" : field.placeholder}
                      className="w-full rounded-xl border border-[#dadce0] bg-white px-3 py-2 text-sm text-[#141416] placeholder-[#9a9da6]"
                    />
                  ) : (
                    <input
                      id={`ver-${section}-${field.key}`}
                      type="text"
                      disabled={disabledSpv}
                      value={item.value}
                      onChange={(e) => updateField(field.key, { value: e.target.value })}
                      placeholder={disabledSpv ? "Not applicable (no SPV)" : field.placeholder}
                      className="w-full rounded-xl border border-[#dadce0] bg-white px-3 py-2 text-sm text-[#141416] placeholder-[#9a9da6]"
                    />
                  )}
                </div>

                <div>
                  <span className="mb-1 block text-[11px] font-medium text-[#757882]">
                    Reviewer Notes / Issues Found
                  </span>
                  {field.multiline ? (
                    <textarea
                      aria-label={`Notes for ${field.label}`}
                      rows={2}
                      disabled={disabledSpv}
                      value={item.notes}
                      onChange={(e) => updateField(field.key, { notes: e.target.value })}
                      placeholder="Record checks performed, discrepancies, or evidence references..."
                      className="w-full rounded-xl border border-[#dadce0] bg-white px-3 py-2 text-sm text-[#141416] placeholder-[#9a9da6]"
                    />
                  ) : (
                    <input
                      aria-label={`Notes for ${field.label}`}
                      type="text"
                      disabled={disabledSpv}
                      value={item.notes}
                      onChange={(e) => updateField(field.key, { notes: e.target.value })}
                      placeholder="Record checks performed, discrepancies, or evidence references..."
                      className="w-full rounded-xl border border-[#dadce0] bg-white px-3 py-2 text-sm text-[#141416] placeholder-[#9a9da6]"
                    />
                  )}
                </div>
              </div>

              {meta?.checkedAt && (
                <p className="mt-2 text-[11px] text-[#757882]">
                  Last checked by{" "}
                  <span className="font-medium text-[#5c5f66]">
                    {meta.checkedByName || meta.checkedByEmail || "Admin"}
                  </span>{" "}
                  on {formatDateTime(meta.checkedAt)}
                </p>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex justify-end border-t border-[#ececf1] pt-4">
        <button
          type="submit"
          disabled={saving}
          className="rounded-full bg-[#141416] px-6 py-2.5 text-xs font-medium text-white transition hover:bg-[#2a2a30] disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save Section Changes"}
        </button>
      </div>
    </form>
  );
}

function DocumentVerificationCard({
  doc,
  busy,
  onVerifyAction,
  onAddVersion,
  onPreview,
  onDownload,
}) {
  const [comments, setComments] = useState(doc.adminComments || "");
  const [rejectionReason, setRejectionReason] = useState(doc.rejectionReason || "");
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showVersionForm, setShowVersionForm] = useState(false);
  const [versionForm, setVersionForm] = useState({
    fileName: "",
    fileType: doc.fileType || "PDF",
    fileSize: String(doc.fileSize || 0),
    note: "",
  });

  const meta = DOC_STATUS_META[doc.verificationStatus] || DOC_STATUS_META.pending_review;
  const history = Array.isArray(doc.versionHistory) ? [...doc.versionHistory].reverse() : [];

  function submitVersion(e) {
    e.preventDefault();
    onAddVersion(doc._id, versionForm, () => {
      setShowVersionForm(false);
      setVersionForm({
        fileName: "",
        fileType: doc.fileType || "PDF",
        fileSize: String(doc.fileSize || 0),
        note: "",
      });
    });
  }

  return (
    <article className="rounded-2xl border border-[#ececf1] bg-white p-4 shadow-[0_2px_10px_rgba(20,20,22,0.02)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-sm font-semibold text-[#141416]">{doc.title}</h4>
            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${meta.chip}`}>
              {meta.label}
            </span>
            <span className="rounded-full bg-[#f2ecff] px-2 py-0.5 font-mono text-[11px] font-medium text-[#4b29d6]">
              v{doc.version || 1}
            </span>
            <span className="rounded-full bg-[#f5f5f8] px-2 py-0.5 text-[11px] text-[#5c5f66]">
              {doc.visibility}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#5c5f66]">
            {formatDocCategory(doc.category)} • {doc.fileName} ({doc.fileType},{" "}
            {formatFileSize(doc.fileSize)}) • Uploaded {formatDate(doc.createdAt)}
          </p>
          {doc.description && (
            <p className="mt-1 text-xs text-[#757882]">{doc.description}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onPreview(doc)}
            className="rounded-full border border-[#dadce0] bg-white px-3 py-1 text-xs font-medium text-[#141416] hover:bg-[#f7f5fc]"
          >
            Preview
          </button>
          <button
            type="button"
            onClick={() => onDownload(doc)}
            className="rounded-full border border-[#dadce0] bg-white px-3 py-1 text-xs font-medium text-[#5e3bee] hover:bg-[#f2ecff]"
          >
            Download
          </button>
          <button
            type="button"
            onClick={() => setShowVersionForm((v) => !v)}
            className="rounded-full border border-[#dadce0] bg-white px-3 py-1 text-xs font-medium text-[#5c5f66] hover:bg-[#f7f5fc]"
          >
            {showVersionForm ? "Cancel Version" : "+ New Version"}
          </button>
          <button
            type="button"
            onClick={() => setShowHistory((h) => !h)}
            className="rounded-full border border-[#dadce0] bg-white px-3 py-1 text-xs font-medium text-[#5c5f66] hover:bg-[#f7f5fc]"
          >
            {showHistory ? "Hide History" : `History (${history.length})`}
          </button>
        </div>
      </div>

      {/* Review notes & rejection reason */}
      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <div>
          <label
            htmlFor={`doc-comment-${doc._id}`}
            className="mb-1 block text-[11px] font-medium text-[#757882]"
          >
            Admin Comments
          </label>
          <input
            id={`doc-comment-${doc._id}`}
            type="text"
            value={comments}
            onChange={(e) => setComments(e.target.value)}
            placeholder="Add verification notes or requested clarification..."
            className="w-full rounded-xl border border-[#dadce0] bg-[#faf9fd] px-3 py-2 text-xs text-[#141416]"
          />
        </div>

        {(showRejectBox || doc.verificationStatus === "rejected" || rejectionReason) && (
          <div>
            <label
              htmlFor={`doc-reject-${doc._id}`}
              className="mb-1 block text-[11px] font-medium text-[#c5221f]"
            >
              Rejection Reason {showRejectBox ? "*" : ""}
            </label>
            <input
              id={`doc-reject-${doc._id}`}
              type="text"
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Explain why this document was rejected..."
              className="w-full rounded-xl border border-[#f6aea9] bg-[#fffafa] px-3 py-2 text-xs text-[#141416]"
            />
          </div>
        )}
      </div>

      {/* Verification actions */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#f1f3f4] pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setShowRejectBox(false);
              onVerifyAction(doc._id, {
                verificationStatus: "verified",
                adminComments: comments,
              });
            }}
            className="rounded-full bg-[#16794c] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#12623d] disabled:opacity-50"
          >
            Mark Verified
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setShowRejectBox(false);
              onVerifyAction(doc._id, {
                verificationStatus: "more_info_required",
                adminComments: comments || "Additional documentation or clarification required.",
              });
            }}
            className="rounded-full bg-[#fff4e5] px-3.5 py-1.5 text-xs font-medium text-[#9a4b00] hover:bg-[#ffe8c7] disabled:opacity-50"
          >
            More Info Required
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (!showRejectBox && rejectionReason.trim().length < 3) {
                setShowRejectBox(true);
                return;
              }
              onVerifyAction(doc._id, {
                verificationStatus: "rejected",
                adminComments: comments,
                rejectionReason,
              });
            }}
            className="rounded-full bg-[#fce8e6] px-3.5 py-1.5 text-xs font-medium text-[#c5221f] hover:bg-[#f9d2cf] disabled:opacity-50"
          >
            {showRejectBox ? "Confirm Reject" : "Reject"}
          </button>
        </div>

        {doc.reviewedAt && (
          <p className="text-[11px] text-[#757882]">
            Reviewed by{" "}
            <span className="font-medium text-[#5c5f66]">
              {doc.reviewedByName || doc.reviewedByEmail || "Admin"}
            </span>{" "}
            • {formatDateTime(doc.reviewedAt)}
          </p>
        )}
      </div>

      {/* Add new version form */}
      {showVersionForm && (
        <form
          onSubmit={submitVersion}
          className="mt-4 grid gap-3 rounded-2xl border border-[#e2ddf5] bg-[#faf9fd] p-3.5 sm:grid-cols-2"
        >
          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#5c5f66]">
              New Version Filename *
            </label>
            <input
              type="text"
              required
              value={versionForm.fileName}
              onChange={(e) => setVersionForm((p) => ({ ...p, fileName: e.target.value }))}
              placeholder="e.g. loan-agreement-v2.pdf"
              className="w-full rounded-xl border border-[#dadce0] bg-white px-3 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#5c5f66]">
              File Type
            </label>
            <input
              type="text"
              value={versionForm.fileType}
              onChange={(e) => setVersionForm((p) => ({ ...p, fileType: e.target.value }))}
              className="w-full rounded-xl border border-[#dadce0] bg-white px-3 py-1.5 text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-[11px] font-medium text-[#5c5f66]">
              Version Change Note
            </label>
            <input
              type="text"
              value={versionForm.note}
              onChange={(e) => setVersionForm((p) => ({ ...p, note: e.target.value }))}
              placeholder="Summarize what changed in this revision..."
              className="w-full rounded-xl border border-[#dadce0] bg-white px-3 py-1.5 text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={busy}
              className="rounded-full bg-[#141416] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#2a2a30] disabled:opacity-50"
            >
              Upload Version v{(doc.version || 1) + 1}
            </button>
          </div>
        </form>
      )}

      {/* Version History */}
      {showHistory && (
        <div className="mt-4 rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-3.5">
          <p className="text-xs font-semibold text-[#141416]">Version History</p>
          {history.length === 0 ? (
            <p className="mt-2 text-xs text-[#757882]">No version history recorded.</p>
          ) : (
            <ol className="mt-2 space-y-2">
              {history.map((entry, idx) => {
                const entryMeta =
                  DOC_STATUS_META[entry.verificationStatus] || DOC_STATUS_META.pending_review;
                return (
                  <li
                    key={`${entry.version}-${entry.updatedAt}-${idx}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-mono font-semibold text-[#4b29d6]">
                        v{entry.version}
                      </span>{" "}
                      <span className="font-medium text-[#141416]">{entry.fileName}</span>
                      {entry.note && (
                        <span className="ml-2 text-[#5c5f66]">— {entry.note}</span>
                      )}
                      <p className="mt-0.5 text-[11px] text-[#757882]">
                        {entry.updatedByName || entry.updatedByEmail || "System"} •{" "}
                        {formatDateTime(entry.updatedAt)}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${entryMeta.chip}`}
                    >
                      {entryMeta.label}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      )}
    </article>
  );
}

export default function AdminDealVerificationWorkspace({
  dealId,
  onBack,
  onUpdated,
}) {
  const [workspaceTab, setWorkspaceTab] = useState("borrower");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState({ type: "", message: "" });
  const [data, setData] = useState(null);
  const [savingSection, setSavingSection] = useState(null);
  const [busyDocId, setBusyDocId] = useState(null);
  const [previewDoc, setPreviewDoc] = useState(null);
  const [newDocForm, setNewDocForm] = useState(INITIAL_NEW_DOC);
  const [addingDoc, setAddingDoc] = useState(false);

  // Risk & Decision state
  const [riskDraft, setRiskDraft] = useState(() => buildRiskDraft({}));
  const [decisionStatus, setDecisionStatus] = useState("approved");
  const [decisionReason, setDecisionReason] = useState("");
  const [decisionNotes, setDecisionNotes] = useState("");
  const [publishOnApprove, setPublishOnApprove] = useState(true);
  const [submittingDecision, setSubmittingDecision] = useState(false);

  // Audit filter
  const [auditFilter, setAuditFilter] = useState("all");

  useEffect(() => {
    let active = true;
    apiFetch(`/admin/verification/deals/${dealId}`)
      .then((res) => {
        if (!active) return;
        setData(res);
        setError("");
        setRiskDraft(buildRiskDraft(res.verification?.risk));
        setDecisionStatus(
          res.verification?.status === "pending_verification"
            ? "approved"
            : res.verification?.status || "approved"
        );
        setDecisionReason(res.verification?.decision?.reason || "");
        setDecisionNotes(
          res.verification?.decision?.internalNotes ||
            res.verification?.risk?.internalNotes ||
            ""
        );
        setPublishOnApprove(res.deal?.status !== "open");
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || "Unable to load deal verification workspace");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [dealId]);

  const deal = data?.deal;
  const verification = data?.verification;
  const progress = data?.progress || { total: 0, verified: 0, issues: 0, moreInfo: 0, percent: 0 };
  const documents = useMemo(() => data?.documents || [], [data?.documents]);
  const auditEvents = useMemo(() => data?.auditEvents || [], [data?.auditEvents]);

  const allIssues = useMemo(() => {
    const checklistIssues = verification?.issuesFound || [];
    const docIssues = documents
      .filter(
        (d) =>
          d.verificationStatus === "rejected" ||
          d.verificationStatus === "more_info_required"
      )
      .map((d) => ({
        section: "document",
        itemKey: d._id,
        itemLabel: d.title,
        status: d.verificationStatus,
        description:
          d.verificationStatus === "rejected"
            ? d.rejectionReason || d.adminComments || "Document rejected"
            : d.adminComments || "More information requested",
        recordedByName: d.reviewedByName,
        recordedByEmail: d.reviewedByEmail,
        recordedAt: d.reviewedAt || d.updatedAt,
      }));
    return [...checklistIssues, ...docIssues];
  }, [verification?.issuesFound, documents]);

  const filteredAudit = useMemo(() => {
    if (auditFilter === "issues") {
      return auditEvents.filter(
        (ev) =>
          ev.eventType === "DEAL_VERIFICATION_ISSUE_RECORDED" ||
          ev.metadata?.newStatus === "rejected" ||
          ev.metadata?.newStatus === "more_info_required"
      );
    }
    if (auditFilter === "decisions") {
      return auditEvents.filter(
        (ev) =>
          ev.eventType === "DEAL_VERIFICATION_AUTHORIZED" ||
          ev.eventType === "DEAL_VERIFICATION_STATUS_CHANGED"
      );
    }
    return auditEvents;
  }, [auditEvents, auditFilter]);

  async function refreshDetail() {
    const res = await apiFetch(`/admin/verification/deals/${dealId}`);
    setData(res);
    setRiskDraft(buildRiskDraft(res.verification?.risk));
    onUpdated?.();
  }

  async function handleSaveSection(section, payload) {
    setSavingSection(section);
    setNotice({ type: "", message: "" });
    try {
      const res = await apiFetch(`/admin/verification/deals/${dealId}/sections/${section}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      setData((prev) => ({
        ...prev,
        verification: res.verification,
        progress: res.progress,
        auditEvents: res.auditEvents,
      }));
      if (section === "risk") {
        setRiskDraft(buildRiskDraft(res.verification?.risk));
      }
      setNotice({ type: "success", message: res.message || "Section saved." });
      onUpdated?.();
    } catch (err) {
      setNotice({
        type: "error",
        message: err.message || `Failed to save ${section} verification`,
      });
    } finally {
      setSavingSection(null);
    }
  }

  async function handleDecisionSubmit(e) {
    e.preventDefault();
    setSubmittingDecision(true);
    setNotice({ type: "", message: "" });
    try {
      const res = await apiFetch(`/admin/verification/deals/${dealId}/decision`, {
        method: "POST",
        body: JSON.stringify({
          status: decisionStatus,
          reason: decisionReason,
          internalNotes: decisionNotes,
          publishDeal: decisionStatus === "approved" ? publishOnApprove : false,
        }),
      });
      setData((prev) => ({
        ...prev,
        deal: res.deal,
        verification: res.verification,
        progress: res.progress,
        auditEvents: res.auditEvents,
      }));
      setNotice({ type: "success", message: res.message });
      onUpdated?.();
    } catch (err) {
      setNotice({
        type: "error",
        message: err.message || "Failed to record verification decision",
      });
    } finally {
      setSubmittingDecision(false);
    }
  }

  async function handleDocVerify(docId, payload) {
    setBusyDocId(docId);
    setNotice({ type: "", message: "" });
    try {
      const res = await apiFetch(`/admin/verification/documents/${docId}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      setData((prev) => ({
        ...prev,
        documents: prev.documents.map((d) => (d._id === docId ? res.document : d)),
        auditEvents: res.auditEvents,
      }));
      setNotice({ type: "success", message: res.message });
      onUpdated?.();
    } catch (err) {
      setNotice({
        type: "error",
        message: err.message || "Failed to update document verification",
      });
    } finally {
      setBusyDocId(null);
    }
  }

  async function handleAddVersion(docId, versionForm, onSuccess) {
    setBusyDocId(docId);
    setNotice({ type: "", message: "" });
    try {
      const res = await apiFetch(`/admin/verification/documents/${docId}/versions`, {
        method: "POST",
        body: JSON.stringify({
          fileName: versionForm.fileName,
          fileType: versionForm.fileType,
          fileSize: Number(versionForm.fileSize) || 0,
          note: versionForm.note,
        }),
      });
      setData((prev) => ({
        ...prev,
        documents: prev.documents.map((d) => (d._id === docId ? res.document : d)),
        auditEvents: res.auditEvents,
      }));
      setNotice({ type: "success", message: res.message });
      onSuccess?.();
      onUpdated?.();
    } catch (err) {
      setNotice({
        type: "error",
        message: err.message || "Failed to add document version",
      });
    } finally {
      setBusyDocId(null);
    }
  }

  async function handleAddDocument(e) {
    e.preventDefault();
    setAddingDoc(true);
    setNotice({ type: "", message: "" });
    try {
      await apiFetch(`/admin/deals/${dealId}/documents`, {
        method: "POST",
        body: JSON.stringify(newDocForm),
      });
      setNewDocForm(INITIAL_NEW_DOC);
      await refreshDetail();
      setNotice({ type: "success", message: "Document added to verification queue." });
    } catch (err) {
      setNotice({
        type: "error",
        message: err.message || "Failed to add document",
      });
    } finally {
      setAddingDoc(false);
    }
  }

  async function handleDownloadDoc(doc) {
    try {
      const response = await fetch(
        `${API_URL}/admin/verification/documents/${doc._id}/download`,
        { credentials: "include" }
      );
      if (!response.ok) {
        throw new Error("Unable to download document record");
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${deal?.dealCode || "deal"}-${doc.title.replace(/[^a-zA-Z0-9._-]/g, "_")}-v${doc.version || 1}.txt`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setNotice({
        type: "error",
        message: err.message || "Failed to download document",
      });
    }
  }

  if (loading) {
    return (
      <div className="rounded-3xl border border-[#ececf1] bg-white p-8 text-sm text-[#5c5f66]">
        Loading deal verification workspace...
      </div>
    );
  }

  if (error || !deal || !verification) {
    return (
      <div className="space-y-4 rounded-3xl border border-[#f6aea9] bg-white p-6">
        <button
          type="button"
          onClick={onBack}
          className="rounded-full border border-[#dadce0] px-4 py-1.5 text-xs font-medium text-[#141416]"
        >
          ← Back to Queue
        </button>
        <p className="text-sm text-[#c5221f]">{error || "Deal verification record unavailable."}</p>
      </div>
    );
  }

  const verMeta =
    VERIFICATION_STATUS_META[verification.status] ||
    VERIFICATION_STATUS_META.pending_verification;
  const riskMeta =
    RISK_BADGE_META[verification.risk?.overall?.level || "unassessed"] ||
    RISK_BADGE_META.unassessed;
  const verifiedDocsCount = documents.filter((d) => d.verificationStatus === "verified").length;

  return (
    <div className="space-y-5">
      {/* Header Summary Card */}
      <div className="rounded-3xl border border-[#ececf1] bg-white p-6 shadow-[0_8px_24px_rgba(20,20,22,0.03)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <button
              type="button"
              onClick={onBack}
              className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-[#e2e2ea] bg-[#faf9fd] px-3.5 py-1 text-xs font-medium text-[#5c5f66] hover:bg-[#f2ecff] hover:text-[#4b29d6]"
            >
              ← Back to Deal Verification Queue
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-xs font-semibold text-[#5e3bee]">
                {deal.dealCode}
              </span>
              <h2 className="text-xl font-semibold text-[#141416]">{deal.title}</h2>
              <span className={`rounded-full px-3 py-0.5 text-xs font-medium ${verMeta.chip}`}>
                {verMeta.label}
              </span>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${riskMeta.chip}`}>
                {riskMeta.label}
              </span>
            </div>

            <p className="mt-1.5 text-xs text-[#5c5f66]">
              {deal.borrowerName} • {formatAssetType(deal.assetType)} • {deal.location} •{" "}
              {formatCurrency(deal.targetAmount)} • {deal.targetAPY}% APY • {deal.LTV}% LTV •{" "}
              {deal.durationMonths} mo
            </p>
          </div>

          <div className="text-right text-xs text-[#5c5f66]">
            <p className="font-medium text-[#141416]">
              Marketplace: <span className="capitalize">{deal.status.replace("_", " ")}</span>
            </p>
            {verification.lastReviewedAt && (
              <p className="mt-1">
                Last checked: {verification.lastReviewedByName || verification.lastReviewedByEmail} (
                {formatDateTime(verification.lastReviewedAt)})
              </p>
            )}
            {verification.decision?.authorizedAt && (
              <p className="mt-0.5 font-medium text-[#16794c]">
                Authorized by:{" "}
                {verification.decision.authorizedByName || verification.decision.authorizedByEmail}{" "}
                ({formatDateTime(verification.decision.authorizedAt)})
              </p>
            )}
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="mt-5 grid gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-3.5">
            <p className="text-[11px] font-medium text-[#757882]">Checklist Verified</p>
            <div className="mt-1 flex items-baseline justify-between">
              <p className="text-lg font-semibold text-[#141416]">
                {progress.verified}/{progress.total}
              </p>
              <span className="text-xs font-medium text-[#5e3bee]">{progress.percent}%</span>
            </div>
            <div className="mt-2 h-1.5 rounded-full bg-[#e6e6eb]">
              <div
                className="h-full rounded-full bg-[#623cea] transition-all"
                style={{ width: `${progress.percent}%` }}
              />
            </div>
          </div>

          <div className="rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-3.5">
            <p className="text-[11px] font-medium text-[#757882]">Documents Verified</p>
            <p className="mt-1 text-lg font-semibold text-[#141416]">
              {verifiedDocsCount}/{documents.length}
            </p>
            <p className="mt-0.5 text-[11px] text-[#757882]">
              {documents.filter((d) => d.verificationStatus === "rejected").length} rejected
            </p>
          </div>

          <div className="rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-3.5">
            <p className="text-[11px] font-medium text-[#757882]">Issues Found</p>
            <p
              className={`mt-1 text-lg font-semibold ${
                allIssues.length > 0 ? "text-[#c5221f]" : "text-[#16794c]"
              }`}
            >
              {allIssues.length}
            </p>
            <p className="mt-0.5 text-[11px] text-[#757882]">
              Across checklists & documents
            </p>
          </div>

          <div className="rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-3.5">
            <p className="text-[11px] font-medium text-[#757882]">Audit Evidence</p>
            <p className="mt-1 text-lg font-semibold text-[#141416]">{auditEvents.length}</p>
            <p className="mt-0.5 text-[11px] text-[#757882]">Recorded verification events</p>
          </div>
        </div>

        {/* Workspace Section Tabs */}
        <div
          role="tablist"
          aria-label="Deal verification sections"
          className="mt-5 flex flex-wrap gap-1.5 border-t border-[#ececf1] pt-4"
        >
          {WORKSPACE_TABS.map((tab) => {
            const active = workspaceTab === tab.id;
            const countBadge =
              tab.id === "documents"
                ? documents.length
                : tab.id === "audit"
                  ? auditEvents.length
                  : null;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setWorkspaceTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium transition ${
                  active
                    ? "bg-[#141416] text-white"
                    : "bg-[#f5f5f8] text-[#5c5f66] hover:bg-[#ebe6fa] hover:text-[#4b29d6]"
                }`}
              >
                <span className="opacity-75">{tab.code}</span>
                <span>{tab.label}</span>
                {countBadge !== null && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                      active ? "bg-white/20 text-white" : "bg-white text-[#5c5f66]"
                    }`}
                  >
                    {countBadge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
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

      {/* Workspace Active Panel */}
      <div className="rounded-3xl border border-[#ececf1] bg-white p-6">
        {workspaceTab === "borrower" && (
          <ChecklistSectionForm
            key={`borrower-${verification.lastReviewedAt || "init"}`}
            section="borrower"
            title="A. Borrower Verification"
            description="Verify borrower identity, legal entity name, tax details, and available financial history records."
            serverData={verification.borrower}
            saving={savingSection === "borrower"}
            onSave={handleSaveSection}
          />
        )}

        {workspaceTab === "property" && (
          <ChecklistSectionForm
            key={`property-${verification.lastReviewedAt || "init"}`}
            section="property"
            title="B. Property Verification"
            description="Confirm property ownership, address, market valuation, title status, existing mortgages, condition, and insurance coverage."
            serverData={verification.property}
            saving={savingSection === "property"}
            onSave={handleSaveSection}
          />
        )}

        {workspaceTab === "financial" && (
          <ChecklistSectionForm
            key={`financial-${verification.lastReviewedAt || "init"}`}
            section="financial"
            title="C. Financial Verification"
            description="Review financial statements, existing liabilities, income and cash flow, repayment source, LTV ratio, and debt repayment capacity."
            serverData={verification.financial}
            saving={savingSection === "financial"}
            onSave={handleSaveSection}
          />
        )}

        {workspaceTab === "legal" && (
          <ChecklistSectionForm
            key={`legal-${verification.lastReviewedAt || "init"}`}
            section="legal"
            title="D. Legal & Security Verification"
            description="Confirm loan and security agreements, title/lien search, borrower authorization, SPV documents (if applicable), registration evidence, legal opinion, and regulatory filings."
            serverData={verification.legal}
            saving={savingSection === "legal"}
            onSave={handleSaveSection}
          />
        )}

        {workspaceTab === "documents" && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#ececf1] pb-4">
              <div>
                <h3 className="text-lg font-semibold text-[#141416]">
                  E. Document Verification
                </h3>
                <p className="mt-0.5 text-sm text-[#5c5f66]">
                  Preview/download records, verify or reject documents, track admin comments, and inspect full version history.
                </p>
              </div>
              <span className="rounded-full bg-[#f2ecff] px-3 py-1 text-xs font-medium text-[#4b29d6]">
                {verifiedDocsCount} of {documents.length} verified
              </span>
            </div>

            {documents.length === 0 ? (
              <p className="rounded-2xl bg-[#faf9fd] p-6 text-center text-sm text-[#5c5f66]">
                No documents attached to this deal yet. Add one below to begin document verification.
              </p>
            ) : (
              <div className="space-y-3.5">
                {documents.map((doc) => (
                  <DocumentVerificationCard
                    key={`${doc._id}-${doc.version || 1}-${doc.updatedAt || ""}`}
                    doc={doc}
                    busy={busyDocId === doc._id}
                    onVerifyAction={handleDocVerify}
                    onAddVersion={handleAddVersion}
                    onPreview={setPreviewDoc}
                    onDownload={handleDownloadDoc}
                  />
                ))}
              </div>
            )}

            {/* Add Document Form */}
            <form
              onSubmit={handleAddDocument}
              className="rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-4"
            >
              <h4 className="text-sm font-semibold text-[#141416]">
                Add Document to Verification Package
              </h4>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <input
                  type="text"
                  required
                  value={newDocForm.title}
                  onChange={(e) => setNewDocForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Document title *"
                  className="rounded-xl border border-[#dadce0] bg-white px-3 py-2 text-sm"
                />
                <select
                  value={newDocForm.category}
                  onChange={(e) => setNewDocForm((p) => ({ ...p, category: e.target.value }))}
                  className="rounded-xl border border-[#dadce0] bg-white px-3 py-2 text-sm"
                >
                  <option value="loan_summary">Loan Summary</option>
                  <option value="property">Property</option>
                  <option value="financial">Financial</option>
                  <option value="legal">Legal</option>
                  <option value="due_diligence">Due Diligence</option>
                  <option value="other">Other</option>
                </select>
                <input
                  type="text"
                  required
                  value={newDocForm.fileName}
                  onChange={(e) => setNewDocForm((p) => ({ ...p, fileName: e.target.value }))}
                  placeholder="Filename e.g. title-report.pdf *"
                  className="rounded-xl border border-[#dadce0] bg-white px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={newDocForm.description}
                  onChange={(e) => setNewDocForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Description (optional)"
                  className="rounded-xl border border-[#dadce0] bg-white px-3 py-2 text-sm sm:col-span-2"
                />
                <button
                  type="submit"
                  disabled={addingDoc}
                  className="rounded-full bg-[#141416] px-4 py-2 text-xs font-medium text-white hover:bg-[#2a2a30] disabled:opacity-50"
                >
                  {addingDoc ? "Adding..." : "+ Add Document"}
                </button>
              </div>
            </form>
          </div>
        )}

        {workspaceTab === "risk" && (
          <div className="space-y-8">
            {/* Risk Assessment Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveSection("risk", riskDraft);
              }}
              className="space-y-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#ececf1] pb-4">
                <div>
                  <h3 className="text-lg font-semibold text-[#141416]">
                    F. Risk Assessment
                  </h3>
                  <p className="mt-0.5 text-sm text-[#5c5f66]">
                    Rate borrower, property, financial, legal, and overall risk with rationale and internal notes.
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={savingSection === "risk"}
                  className="rounded-full bg-[#141416] px-5 py-2 text-xs font-medium text-white hover:bg-[#2a2a30] disabled:opacity-50"
                >
                  {savingSection === "risk" ? "Saving..." : "Save Risk Assessment"}
                </button>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {RISK_DIMENSIONS.map((dim) => {
                  const val = riskDraft[dim.key] || { level: "unassessed", notes: "" };
                  const badge = RISK_BADGE_META[val.level] || RISK_BADGE_META.unassessed;
                  const meta = verification.risk?.[dim.key];
                  return (
                    <div
                      key={dim.key}
                      className={`rounded-2xl border p-4 ${
                        dim.key === "overall"
                          ? "border-[#d6cef5] bg-[#faf8ff] md:col-span-2"
                          : "border-[#ececf1] bg-white"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label
                          htmlFor={`risk-${dim.key}`}
                          className="text-sm font-semibold text-[#141416]"
                        >
                          {dim.label}
                        </label>
                        <div className="flex items-center gap-2">
                          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${badge.chip}`}>
                            {badge.label}
                          </span>
                          <select
                            id={`risk-${dim.key}`}
                            value={val.level}
                            onChange={(e) =>
                              setRiskDraft((prev) => ({
                                ...prev,
                                [dim.key]: { ...prev[dim.key], level: e.target.value },
                              }))
                            }
                            className="rounded-full border border-[#dadce0] bg-white px-3 py-1 text-xs"
                          >
                            <option value="unassessed">Unassessed</option>
                            <option value="low">Low</option>
                            <option value="medium">Medium</option>
                            <option value="high">High</option>
                            <option value="critical">Critical</option>
                          </select>
                        </div>
                      </div>
                      <textarea
                        rows={2}
                        aria-label={`${dim.label} rationale`}
                        value={val.notes}
                        onChange={(e) =>
                          setRiskDraft((prev) => ({
                            ...prev,
                            [dim.key]: { ...prev[dim.key], notes: e.target.value },
                          }))
                        }
                        placeholder={`Explain ${dim.label.toLowerCase()} drivers and mitigants...`}
                        className="mt-2.5 w-full rounded-xl border border-[#dadce0] bg-white px-3 py-2 text-xs text-[#141416]"
                      />
                      {meta?.assessedAt && (
                        <p className="mt-1.5 text-[11px] text-[#757882]">
                          Assessed by {meta.assessedByName || meta.assessedByEmail || "Admin"} •{" "}
                          {formatDateTime(meta.assessedAt)}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              <div>
                <label
                  htmlFor="risk-internal-notes"
                  className="mb-1.5 block text-sm font-medium text-[#141416]"
                >
                  Internal Notes Explaining Assessment
                </label>
                <textarea
                  id="risk-internal-notes"
                  rows={3}
                  value={riskDraft.internalNotes}
                  onChange={(e) =>
                    setRiskDraft((prev) => ({ ...prev, internalNotes: e.target.value }))
                  }
                  placeholder="Internal underwriting memo, exceptions, conditions precedent, or committee notes (never visible to public/investors)..."
                  className="w-full rounded-2xl border border-[#dadce0] bg-[#faf9fd] px-3.5 py-2.5 text-sm text-[#141416]"
                />
              </div>
            </form>

            {/* Open Issues Summary */}
            {allIssues.length > 0 && (
              <div className="rounded-2xl border border-[#f6aea9] bg-[#fffafa] p-4">
                <h4 className="text-sm font-semibold text-[#c5221f]">
                  Active Issues Flagged ({allIssues.length})
                </h4>
                <ul className="mt-2 space-y-1.5 text-xs text-[#5c5f66]">
                  {allIssues.map((issue, idx) => (
                    <li key={`${issue.section}-${issue.itemKey}-${idx}`}>
                      <span className="font-semibold uppercase text-[#c5221f]">
                        [{issue.section}]
                      </span>{" "}
                      <span className="font-medium text-[#141416]">{issue.itemLabel}:</span>{" "}
                      {issue.description}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Final Authorization & Decision Box */}
            <form
              onSubmit={handleDecisionSubmit}
              className="rounded-3xl border border-[#d6cef5] bg-[#faf8ff] p-5 space-y-4"
            >
              <div>
                <h3 className="text-base font-semibold text-[#141416]">
                  Verification Decision & Authorization
                </h3>
                <p className="mt-0.5 text-xs text-[#5c5f66]">
                  Your identity and timestamp will be permanently logged in the Accrelith audit trail as the authorizing reviewer.
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="decision-status"
                    className="mb-1 block text-xs font-medium text-[#5c5f66]"
                  >
                    Decision Status
                  </label>
                  <select
                    id="decision-status"
                    value={decisionStatus}
                    onChange={(e) => setDecisionStatus(e.target.value)}
                    className="w-full rounded-xl border border-[#dadce0] bg-white px-3.5 py-2.5 text-sm font-medium text-[#141416]"
                  >
                    <option value="pending_verification">Pending verification</option>
                    <option value="in_review">In review</option>
                    <option value="more_info_required">More information required</option>
                    <option value="approved">Approved</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </div>

                {decisionStatus === "approved" && deal.status !== "open" && (
                  <label className="flex items-center gap-2.5 self-end rounded-xl border border-[#ceead6] bg-[#e8f6ee] px-3.5 py-2.5 text-xs font-medium text-[#16794c]">
                    <input
                      type="checkbox"
                      checked={publishOnApprove}
                      onChange={(e) => setPublishOnApprove(e.target.checked)}
                      className="h-4 w-4 accent-[#16794c]"
                    />
                    Also publish deal to Marketplace (status: Open)
                  </label>
                )}
              </div>

              <div>
                <label
                  htmlFor="decision-reason"
                  className="mb-1 block text-xs font-medium text-[#5c5f66]"
                >
                  Decision Reason / Conditions{" "}
                  {(decisionStatus === "rejected" || decisionStatus === "more_info_required") && (
                    <span className="text-[#c5221f]">*</span>
                  )}
                </label>
                <textarea
                  id="decision-reason"
                  rows={2}
                  required={
                    decisionStatus === "rejected" || decisionStatus === "more_info_required"
                  }
                  value={decisionReason}
                  onChange={(e) => setDecisionReason(e.target.value)}
                  placeholder="Summarize approval conditions, missing information, or rejection rationale..."
                  className="w-full rounded-xl border border-[#dadce0] bg-white px-3.5 py-2 text-sm text-[#141416]"
                />
              </div>

              <div>
                <label
                  htmlFor="decision-notes"
                  className="mb-1 block text-xs font-medium text-[#5c5f66]"
                >
                  Internal Authorization Notes
                </label>
                <textarea
                  id="decision-notes"
                  rows={2}
                  value={decisionNotes}
                  onChange={(e) => setDecisionNotes(e.target.value)}
                  placeholder="Internal notes explaining the final decision..."
                  className="w-full rounded-xl border border-[#dadce0] bg-white px-3.5 py-2 text-sm text-[#141416]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="submit"
                  disabled={submittingDecision}
                  className={`rounded-full px-6 py-2.5 text-sm font-medium text-white transition disabled:opacity-50 ${
                    decisionStatus === "rejected"
                      ? "bg-[#c5221f] hover:bg-[#a51c19]"
                      : decisionStatus === "approved"
                        ? "bg-[#16794c] hover:bg-[#12623d]"
                        : "bg-[#141416] hover:bg-[#2a2a30]"
                  }`}
                >
                  {submittingDecision
                    ? "Recording Decision..."
                    : decisionStatus === "approved"
                      ? "Authorize Approval"
                      : decisionStatus === "rejected"
                        ? "Authorize Rejection"
                        : "Update Verification Status"}
                </button>

                {verification.decision?.authorizedAt && (
                  <p className="text-xs text-[#5c5f66]">
                    Last authorized by{" "}
                    <span className="font-semibold text-[#141416]">
                      {verification.decision.authorizedByName ||
                        verification.decision.authorizedByEmail}
                    </span>{" "}
                    on {formatDateTime(verification.decision.authorizedAt)}
                  </p>
                )}
              </div>
            </form>
          </div>
        )}

        {workspaceTab === "audit" && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ececf1] pb-4">
              <div>
                <h3 className="text-lg font-semibold text-[#141416]">
                  Verification Audit Trail & Issues Evidence
                </h3>
                <p className="mt-0.5 text-sm text-[#5c5f66]">
                  Immutable record of what was checked, who checked it, what issues were found, and who authorized each decision.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {[
                  { id: "all", label: "All Events" },
                  { id: "issues", label: "Issues Flagged" },
                  { id: "decisions", label: "Decisions" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAuditFilter(opt.id)}
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      auditFilter === opt.id
                        ? "bg-[#f2ecff] text-[#4b29d6]"
                        : "bg-[#f5f5f8] text-[#5c5f66]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {allIssues.length > 0 && (
              <div className="rounded-2xl border border-[#f6aea9] bg-[#fffafa] p-4">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-[#c5221f]">
                  Current Unresolved Issues ({allIssues.length})
                </h4>
                <ul className="mt-2.5 divide-y divide-[#f9dedc] text-xs">
                  {allIssues.map((issue, idx) => (
                    <li
                      key={`${issue.section}-${issue.itemKey}-${idx}`}
                      className="flex flex-wrap items-center justify-between gap-2 py-2"
                    >
                      <div>
                        <span className="font-semibold capitalize text-[#c5221f]">
                          {issue.section}
                        </span>{" "}
                        • <span className="font-medium text-[#141416]">{issue.itemLabel}</span>:{" "}
                        <span className="text-[#5c5f66]">{issue.description}</span>
                      </div>
                      <span className="text-[11px] text-[#757882]">
                        {issue.recordedByName || issue.recordedByEmail || "Admin"} •{" "}
                        {formatDateTime(issue.recordedAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {filteredAudit.length === 0 ? (
              <p className="rounded-2xl bg-[#faf9fd] p-6 text-center text-sm text-[#5c5f66]">
                No audit events match this filter yet.
              </p>
            ) : (
              <ol className="space-y-3">
                {filteredAudit.map((ev) => (
                  <li
                    key={ev._id}
                    className="rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-4 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                            ev.eventType === "DEAL_VERIFICATION_AUTHORIZED"
                              ? "bg-[#e8f6ee] text-[#16794c]"
                              : ev.eventType === "DEAL_VERIFICATION_ISSUE_RECORDED"
                                ? "bg-[#fce8e6] text-[#c5221f]"
                                : "bg-[#e8f0fe] text-[#1a56db]"
                          }`}
                        >
                          {ev.eventType.replace(/_/g, " ")}
                        </span>
                        <span className="font-medium text-[#141416]">{ev.summary}</span>
                      </div>
                      <span className="text-[11px] text-[#757882]">
                        {formatDateTime(ev.createdAt)}
                      </span>
                    </div>

                    <p className="mt-1.5 text-[11px] text-[#5c5f66]">
                      Actor:{" "}
                      <span className="font-medium text-[#141416]">
                        {ev.actor?.name || ev.actorEmail || "Administrator"}
                      </span>{" "}
                      ({ev.actorEmail || ev.actor?.email || ev.actorRole})
                    </p>

                    {Array.isArray(ev.metadata?.changedItems) &&
                      ev.metadata.changedItems.length > 0 && (
                        <ul className="mt-2 flex flex-wrap gap-1.5">
                          {ev.metadata.changedItems.map((ci, i) => (
                            <li
                              key={`${ci.key}-${i}`}
                              className="rounded-full bg-white px-2.5 py-0.5 text-[10px] text-[#5c5f66] border border-[#ececf1]"
                            >
                              {ci.label}
                              {ci.newStatus ? `: ${ci.newStatus.replace(/_/g, " ")}` : ""}
                              {ci.newLevel ? `: ${ci.newLevel}` : ""}
                            </li>
                          ))}
                        </ul>
                      )}

                    {ev.metadata?.reason && (
                      <p className="mt-2 rounded-xl bg-white px-3 py-1.5 text-[11px] text-[#141416]">
                        <span className="font-semibold">Reason:</span> {ev.metadata.reason}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
      </div>

      {/* Document Preview Modal */}
      {previewDoc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="doc-preview-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-lg rounded-3xl border border-[#ececf1] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-[#ececf1] pb-3">
              <div>
                <h3 id="doc-preview-title" className="text-base font-semibold text-[#141416]">
                  {previewDoc.title}
                </h3>
                <p className="mt-0.5 text-xs text-[#5c5f66]">
                  {formatDocCategory(previewDoc.category)} • v{previewDoc.version || 1}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="rounded-full border border-[#dadce0] px-3 py-1 text-xs font-medium text-[#5c5f66] hover:bg-[#f7f5fc]"
              >
                Close
              </button>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <div>
                <dt className="text-[#757882]">Filename</dt>
                <dd className="font-mono font-medium text-[#141416]">{previewDoc.fileName}</dd>
              </div>
              <div>
                <dt className="text-[#757882]">Type & Size</dt>
                <dd className="font-medium text-[#141416]">
                  {previewDoc.fileType} • {formatFileSize(previewDoc.fileSize)}
                </dd>
              </div>
              <div>
                <dt className="text-[#757882]">Upload Date</dt>
                <dd className="font-medium text-[#141416]">
                  {formatDateTime(previewDoc.createdAt)}
                </dd>
              </div>
              <div>
                <dt className="text-[#757882]">Verification Status</dt>
                <dd>
                  <span
                    className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                      (
                        DOC_STATUS_META[previewDoc.verificationStatus] ||
                        DOC_STATUS_META.pending_review
                      ).chip
                    }`}
                  >
                    {(
                      DOC_STATUS_META[previewDoc.verificationStatus] ||
                      DOC_STATUS_META.pending_review
                    ).label}
                  </span>
                </dd>
              </div>
            </dl>

            {previewDoc.description && (
              <p className="mt-3 rounded-xl bg-[#faf9fd] p-3 text-xs text-[#5c5f66]">
                {previewDoc.description}
              </p>
            )}

            <p className="mt-3 rounded-xl border border-[#fde68a] bg-[#fffbeb] p-3 text-xs text-[#92400e]">
              {previewDoc.hasExternalFile
                ? "An external file URL is linked to this record. Use Download to open it."
                : "Demo prototype notice: No binary file is stored yet. Clicking Download saves a verification dossier summary (.txt) with metadata and version history."}
            </p>

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => handleDownloadDoc(previewDoc)}
                className="rounded-full bg-[#141416] px-4 py-2 text-xs font-medium text-white hover:bg-[#2a2a30]"
              >
                Download Record
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
