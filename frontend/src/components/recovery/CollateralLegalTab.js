"use client";

import { useState } from "react";
import { FileText, Gavel, ShieldCheck } from "lucide-react";
import {
  DocumentUploadField,
  RecoveryBadge,
  RecoveryModal,
} from "./RecoveryPrimitives";
import {
  calculateValuationDeltaPct,
  formatMoney,
  formatShortDate,
  todayIsoDate,
} from "./recoveryUtils";

export default function CollateralLegalTab({
  cases,
  legalProceedings,
  onUpdateValuation,
  onUpdateLegalProceeding,
}) {
  const [valModalCase, setValModalCase] = useState(null);
  const [valForm, setValForm] = useState({ latestValuation: "", valuationDate: todayIsoDate(), note: "" });

  const [legalModalRow, setLegalModalRow] = useState(null);
  const [legalForm, setLegalForm] = useState({
    status: "active_litigation",
    nextActionDate: "",
    additionalExpense: "",
    notes: "",
    newDocs: [],
  });

  function openValModal(c) {
    setValModalCase(c);
    setValForm({
      latestValuation: String(c.collateral.latestValuation),
      valuationDate: todayIsoDate(),
      note: c.collateral.docNotes || "",
    });
  }

  function openLegalModal(row) {
    setLegalModalRow(row);
    setLegalForm({
      status: row.status,
      nextActionDate: row.nextActionDate,
      additionalExpense: "",
      notes: row.notes,
      newDocs: [],
    });
  }

  const totalLegalExpenses = legalProceedings.reduce(
    (sum, item) => sum + Number(item.legalExpenses || 0),
    0
  );

  return (
    <div className="space-y-6">
      {/* Subsection 1: Collateral */}
      <section className="rounded-xl border border-[#e6e6eb] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e6e6eb] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#e6e6eb] bg-[#f8f9fb] text-[#344054]">
              <ShieldCheck className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-[#141416]">Collateral</h2>
              <p className="text-xs text-[#757882]">
                Security valuations, lien positions, and perfection status
              </p>
            </div>
          </div>
          <span className="text-xs text-[#5c5f66] tabular-nums">
            {cases.length} collateral records
          </span>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="collateral-table-caption"
          className="overflow-x-auto"
        >
          <table className="min-w-[880px] w-full border-collapse text-left text-xs">
            <caption id="collateral-table-caption" className="visually-hidden">
              Collateral valuation and security status table
            </caption>
            <thead className="border-b border-[#e6e6eb] bg-[#f8f9fb] text-[#5c5f66]">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">Deal ID</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Collateral Type</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Original Valuation</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Latest Valuation</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Valuation Date</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Lien Position</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Security Documentation</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef0f3]">
              {cases.map((c) => {
                const delta = calculateValuationDeltaPct(
                  c.collateral.originalValuation,
                  c.collateral.latestValuation
                );
                return (
                  <tr key={c.id} className="align-top transition hover:bg-[#f8f9fb]">
                    <th scope="row" className="whitespace-nowrap px-4 py-3.5 font-mono font-medium text-[#141416]">
                      {c.dealId}
                    </th>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-[#141416]">{c.collateral.type}</p>
                      <p className="mt-0.5 text-[11px] text-[#757882]">{c.collateral.location}</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right tabular-nums text-[#5c5f66]">
                      {formatMoney(c.collateral.originalValuation)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right tabular-nums">
                      <p className="font-medium text-[#141416]">
                        {formatMoney(c.collateral.latestValuation)}
                      </p>
                      <p
                        className={`text-[11px] ${
                          delta < -10 ? "text-[#b42318]" : delta > 0 ? "text-[#16794c]" : "text-[#757882]"
                        }`}
                      >
                        {delta >= 0 ? "+" : ""}
                        {delta.toFixed(1)}%
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-[#5c5f66]">
                      {formatShortDate(c.collateral.valuationDate)}
                    </td>
                    <td className="px-4 py-3.5 text-[#344054]">{c.collateral.lienPosition}</td>
                    <td className="px-4 py-3.5">
                      <RecoveryBadge status={c.collateral.securityStatus} size="xs" />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => openValModal(c)}
                        className="rounded-lg border border-[#d0d5dd] bg-white px-2.5 py-1.5 text-xs font-medium text-[#344054] hover:bg-[#f4f5f7]"
                      >
                        Update
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Subsection 2: Legal Proceedings */}
      <section className="rounded-xl border border-[#e6e6eb] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e6e6eb] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#e6e6eb] bg-[#f8f9fb] text-[#344054]">
              <Gavel className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-[#141416]">Legal Proceedings</h2>
              <p className="text-xs text-[#757882]">
                External counsel mandates, active litigation milestones, and legal expenses
              </p>
            </div>
          </div>
          <span className="text-xs text-[#5c5f66] tabular-nums">
            Total legal expenses:{" "}
            <strong className="font-semibold text-[#141416]">
              {formatMoney(totalLegalExpenses)}
            </strong>
          </span>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="legal-table-caption"
          className="overflow-x-auto"
        >
          <table className="min-w-[940px] w-full border-collapse text-left text-xs">
            <caption id="legal-table-caption" className="visually-hidden">
              Legal proceedings tracking table
            </caption>
            <thead className="border-b border-[#e6e6eb] bg-[#f8f9fb] text-[#5c5f66]">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">Case Reference</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Law Firm / Representative</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Proceedings Status</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Date Initiated</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Next Action Date</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Legal Expenses</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Supporting Documents</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef0f3]">
              {legalProceedings.map((row) => (
                <tr key={row.id} className="align-top transition hover:bg-[#f8f9fb]">
                  <th scope="row" className="whitespace-nowrap px-4 py-3.5">
                    <p className="font-mono font-medium text-[#141416]">{row.caseRef}</p>
                    <p className="mt-0.5 font-mono text-[11px] font-normal text-[#757882]">
                      {row.dealId}
                    </p>
                  </th>
                  <td className="px-4 py-3.5">
                    <p className="font-medium text-[#141416]">{row.lawFirm}</p>
                    <p className="mt-0.5 text-[11px] text-[#5c5f66]">{row.representative}</p>
                  </td>
                  <td className="px-4 py-3.5">
                    <RecoveryBadge status={row.status} size="xs" />
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-[#5c5f66]">
                    {formatShortDate(row.dateInitiated)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 font-medium text-[#141416]">
                    {formatShortDate(row.nextActionDate)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-right font-medium tabular-nums text-[#141416]">
                    {formatMoney(row.legalExpenses)}
                  </td>
                  <td className="px-4 py-3.5">
                    <ul className="space-y-1">
                      {row.documents.map((doc, idx) => (
                        <li
                          key={`${doc}-${idx}`}
                          className="inline-flex max-w-[190px] items-center gap-1 rounded border border-[#e6e6eb] bg-[#f8f9fb] px-2 py-0.5 text-[11px] text-[#344054]"
                        >
                          <FileText className="h-3 w-3 shrink-0 text-[#757882]" strokeWidth={1.75} aria-hidden="true" />
                          <span className="truncate">{doc}</span>
                        </li>
                      ))}
                    </ul>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => openLegalModal(row)}
                      className="rounded-lg border border-[#d0d5dd] bg-white px-2.5 py-1.5 text-xs font-medium text-[#344054] hover:bg-[#f4f5f7]"
                    >
                      Log Update
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Update Valuation Modal */}
      <RecoveryModal
        open={Boolean(valModalCase)}
        onClose={() => setValModalCase(null)}
        maxWidth="max-w-lg"
        title={`Update Collateral Valuation — ${valModalCase?.dealId || ""}`}
        subtitle={valModalCase?.collateral.type}
        footer={
          <>
            <button
              type="button"
              onClick={() => setValModalCase(null)}
              className="rounded-lg border border-[#d0d5dd] bg-white px-4 py-2 text-xs font-medium text-[#344054]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                const amt = Number(valForm.latestValuation);
                if (!Number.isFinite(amt) || amt <= 0) return;
                onUpdateValuation(valModalCase.dealId, amt, valForm.valuationDate, valForm.note);
                setValModalCase(null);
              }}
              className="rounded-lg bg-[#141416] px-4 py-2 text-xs font-medium text-white hover:bg-[#2a2a30]"
            >
              Save Valuation
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="val-amount" className="block text-xs font-medium text-[#344054]">
                Latest Appraisal (USD) *
              </label>
              <input
                id="val-amount"
                type="number"
                min="1"
                required
                value={valForm.latestValuation}
                onChange={(e) => setValForm((p) => ({ ...p, latestValuation: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
              />
            </div>
            <div>
              <label htmlFor="val-date" className="block text-xs font-medium text-[#344054]">
                Valuation Date *
              </label>
              <input
                id="val-date"
                type="date"
                required
                value={valForm.valuationDate}
                onChange={(e) => setValForm((p) => ({ ...p, valuationDate: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
              />
            </div>
          </div>
          <div>
            <label htmlFor="val-note" className="block text-xs font-medium text-[#344054]">
              Documentation / Appraiser Notes
            </label>
            <textarea
              id="val-note"
              rows={3}
              value={valForm.note}
              onChange={(e) => setValForm((p) => ({ ...p, note: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
            />
          </div>
        </div>
      </RecoveryModal>

      {/* Log Legal Update Modal */}
      <RecoveryModal
        open={Boolean(legalModalRow)}
        onClose={() => setLegalModalRow(null)}
        maxWidth="max-w-lg"
        title={`Legal Update — ${legalModalRow?.caseRef || ""}`}
        subtitle={`${legalModalRow?.lawFirm || ""} (${legalModalRow?.dealId || ""})`}
        footer={
          <>
            <button
              type="button"
              onClick={() => setLegalModalRow(null)}
              className="rounded-lg border border-[#d0d5dd] bg-white px-4 py-2 text-xs font-medium text-[#344054]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onUpdateLegalProceeding(legalModalRow.id, {
                  status: legalForm.status,
                  nextActionDate: legalForm.nextActionDate,
                  additionalExpense: Number(legalForm.additionalExpense) || 0,
                  notes: legalForm.notes,
                  newDocs: legalForm.newDocs.map((d) => d.name),
                });
                setLegalModalRow(null);
              }}
              className="rounded-lg bg-[#141416] px-4 py-2 text-xs font-medium text-white hover:bg-[#2a2a30]"
            >
              Save Legal Update
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="leg-status" className="block text-xs font-medium text-[#344054]">
                Proceedings Status
              </label>
              <select
                id="leg-status"
                value={legalForm.status}
                onChange={(e) => setLegalForm((p) => ({ ...p, status: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
              >
                <option value="demand_letter">Demand Letter Issued</option>
                <option value="filing_prepared">Filing Prepared</option>
                <option value="active_litigation">Active Litigation</option>
                <option value="stay_negotiation">Stay / Negotiation</option>
                <option value="judgment_entered">Judgment Entered</option>
                <option value="settled">Settled</option>
              </select>
            </div>
            <div>
              <label htmlFor="leg-next-date" className="block text-xs font-medium text-[#344054]">
                Next Action Date
              </label>
              <input
                id="leg-next-date"
                type="date"
                value={legalForm.nextActionDate}
                onChange={(e) => setLegalForm((p) => ({ ...p, nextActionDate: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="leg-expense" className="block text-xs font-medium text-[#344054]">
              Add Legal Expense (USD, optional)
            </label>
            <input
              id="leg-expense"
              type="number"
              min="0"
              placeholder="0"
              value={legalForm.additionalExpense}
              onChange={(e) => setLegalForm((p) => ({ ...p, additionalExpense: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
            />
          </div>

          <div>
            <label htmlFor="leg-notes" className="block text-xs font-medium text-[#344054]">
              Counsel Summary Notes
            </label>
            <textarea
              id="leg-notes"
              rows={3}
              value={legalForm.notes}
              onChange={(e) => setLegalForm((p) => ({ ...p, notes: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#141416]"
            />
          </div>

          <DocumentUploadField
            id="leg-docs"
            documents={legalForm.newDocs}
            onAddFiles={(files) =>
              setLegalForm((p) => ({ ...p, newDocs: [...p.newDocs, ...files] }))
            }
            onRemove={(idx) =>
              setLegalForm((p) => ({
                ...p,
                newDocs: p.newDocs.filter((_, i) => i !== idx),
              }))
            }
          />
        </div>
      </RecoveryModal>
    </div>
  );
}
