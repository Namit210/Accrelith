"use client";

import { useMemo, useState } from "react";
import { RepaymentModal, StatusBadge } from "./RepaymentPrimitives";
import { formatMoney } from "./repaymentUtils";

export default function PaymentVerificationTab({
  verifications,
  onVerifyPayment,
  onRejectPayment,
  onSaveRemarks,
}) {
  const [statusFilter, setStatusFilter] = useState("all");
  const [detailItem, setDetailItem] = useState(null);
  const [proofItem, setProofItem] = useState(null);
  const [verifyTarget, setVerifyTarget] = useState(null);
  const [reconciledChecked, setReconciledChecked] = useState(false);
  const [verifyRemarks, setVerifyRemarks] = useState("");
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectRemarks, setRejectRemarks] = useState("");
  const [rejectError, setRejectError] = useState("");
  const [remarkDraft, setRemarkDraft] = useState("");

  const counts = useMemo(() => {
    return {
      all: verifications.length,
      pending: verifications.filter((v) => v.verificationStatus === "pending").length,
      verified: verifications.filter((v) => v.verificationStatus === "verified").length,
      rejected: verifications.filter((v) => v.verificationStatus === "rejected").length,
    };
  }, [verifications]);

  const filtered = useMemo(() => {
    if (statusFilter === "all") return verifications;
    return verifications.filter((v) => v.verificationStatus === statusFilter);
  }, [verifications, statusFilter]);

  function openVerifyDialog(item) {
    setVerifyTarget(item);
    setReconciledChecked(false);
    setVerifyRemarks(item.internalRemarks || "");
  }

  function confirmVerify() {
    if (!verifyTarget || !reconciledChecked) return;
    onVerifyPayment(verifyTarget.id, verifyRemarks.trim());
    setVerifyTarget(null);
    setReconciledChecked(false);
    setVerifyRemarks("");
  }

  function openRejectDialog(item) {
    setRejectTarget(item);
    setRejectRemarks("");
    setRejectError("");
  }

  function confirmReject() {
    if (!rejectTarget) return;
    if (!rejectRemarks.trim()) {
      setRejectError("Internal remarks are mandatory when rejecting a payment.");
      return;
    }
    onRejectPayment(rejectTarget.id, rejectRemarks.trim());
    setRejectTarget(null);
    setRejectRemarks("");
    setRejectError("");
  }

  return (
    <div className="space-y-5">
      {/* Bank Reconciliation Safeguard Notice */}
      <div className="rounded-2xl border border-[#fde2b8] bg-[#fffaf0] px-5 py-3.5 text-xs text-[#92400e]">
        <p className="font-semibold text-[#78350f]">
          Bank Reconciliation Control Required
        </p>
        <p className="mt-0.5">
          A borrower-uploaded payment screenshot alone does <strong>not</strong> establish
          successful payment. Confirm receipt only after reconciling the bank transaction
          reference and settled amount against escrow or payment-provider records.
        </p>
      </div>

      <div className="rounded-3xl border border-[#ececf1] bg-white p-5 shadow-[0_6px_20px_rgba(20,20,22,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#141416]">
              Submitted Payments Queue
            </h2>
            <p className="mt-0.5 text-xs text-[#5c5f66]">
              Cross-check uploaded proofs against bank/payment-provider settlement feeds
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { id: "all", label: `All (${counts.all})` },
              { id: "pending", label: `Pending (${counts.pending})` },
              { id: "verified", label: `Verified (${counts.verified})` },
              { id: "rejected", label: `Rejected (${counts.rejected})` },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setStatusFilter(pill.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  statusFilter === pill.id
                    ? "bg-[#f2ecff] text-[#4b29d6]"
                    : "border border-[#e2e2ea] bg-white text-[#5c5f66] hover:bg-[#faf9fd]"
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="payment-verification-caption"
          className="mt-5 overflow-x-auto"
        >
          <table className="min-w-[1040px] w-full border-collapse text-left text-xs">
            <caption id="payment-verification-caption" className="visually-hidden">
              Borrower payments awaiting verification and bank reconciliation
            </caption>
            <thead>
              <tr className="border-b border-[#ececf1] bg-[#faf9fd] text-[#5c5f66]">
                <th scope="col" className="px-3 py-2.5 font-medium">Transaction ID</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Deal / Borrower</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Expected</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Actual Received</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Date &amp; Method</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Bank Reference / Feed</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Proof</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Status</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1f3f4]">
              {filtered.map((item) => {
                const variance = item.actualAmountReceived - item.expectedAmount;
                return (
                  <tr key={item.id} className="align-top hover:bg-[#f9f7ff]">
                    <th scope="row" className="whitespace-nowrap px-3 py-3.5 font-mono font-medium text-[#141416]">
                      {item.transactionId}
                    </th>
                    <td className="px-3 py-3.5">
                      <span className="font-mono font-medium text-[#4b29d6]">
                        {item.dealId}
                      </span>
                      <p className="mt-0.5 font-medium text-[#141416]">
                        {item.borrowerName}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-right text-[#444746] tabular-nums">
                      {formatMoney(item.expectedAmount, true)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-right tabular-nums">
                      <p
                        className={`font-semibold ${
                          variance < 0 ? "text-[#b45309]" : "text-[#16794c]"
                        }`}
                      >
                        {formatMoney(item.actualAmountReceived, true)}
                      </p>
                      {variance !== 0 && (
                        <p className="text-[11px] font-medium text-[#c5221f]">
                          {formatMoney(variance, true)} diff
                        </p>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-[#444746]">
                      <p className="tabular-nums">{item.paymentDate}</p>
                      <p className="text-[11px] text-[#757882]">{item.paymentMethod}</p>
                    </td>
                    <td className="px-3 py-3.5">
                      <p className="font-mono text-[11px] font-medium text-[#141416]">
                        {item.bankReference}
                      </p>
                      <div className="mt-1">
                        <StatusBadge status={item.providerFeedStatus} size="xs" />
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5">
                      <button
                        type="button"
                        onClick={() => setProofItem(item)}
                        className="rounded-full border border-[#dfd3ff] bg-[#faf8ff] px-3 py-1 text-[11px] font-medium text-[#4b29d6] hover:bg-[#f2ecff]"
                      >
                        View proof
                      </button>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5">
                      <StatusBadge status={item.verificationStatus} size="xs" />
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-right">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setDetailItem(item);
                            setRemarkDraft(item.internalRemarks || "");
                          }}
                          className="rounded-full border border-[#e2e2ea] bg-white px-2.5 py-1 text-[11px] font-medium text-[#444746] hover:bg-[#f7f5fc]"
                        >
                          Details
                        </button>
                        {item.verificationStatus === "pending" && (
                          <>
                            <button
                              type="button"
                              onClick={() => openVerifyDialog(item)}
                              className="rounded-full bg-[#16794c] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#146540]"
                            >
                              Verify
                            </button>
                            <button
                              type="button"
                              onClick={() => openRejectDialog(item)}
                              className="rounded-full border border-[#f0a8a2] bg-[#fce8e6] px-2.5 py-1 text-[11px] font-medium text-[#c5221f] hover:bg-[#f9d5d2]"
                            >
                              Reject
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payment Details + Internal Remarks Modal */}
      <RepaymentModal
        open={Boolean(detailItem)}
        title={detailItem ? `Payment Details — ${detailItem.transactionId}` : ""}
        subtitle={detailItem ? `${detailItem.dealId} • ${detailItem.borrowerName}` : ""}
        onClose={() => setDetailItem(null)}
        footer={
          detailItem && (
            <>
              <button
                type="button"
                onClick={() => {
                  onSaveRemarks(detailItem.id, remarkDraft.trim());
                  setDetailItem((prev) =>
                    prev ? { ...prev, internalRemarks: remarkDraft.trim() } : null
                  );
                }}
                className="rounded-full bg-[#141416] px-4 py-2 text-xs font-medium text-white hover:bg-[#2a2a30]"
              >
                Save Remarks
              </button>
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                className="rounded-full border border-[#e2e2ea] bg-white px-4 py-2 text-xs font-medium text-[#444746] hover:bg-[#f7f5fc]"
              >
                Close
              </button>
            </>
          )
        }
      >
        {detailItem && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={detailItem.verificationStatus} />
              <StatusBadge status={detailItem.providerFeedStatus} />
            </div>

            <div className="rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-4">
              <p className="font-semibold text-[#141416]">Bank / Payment-Provider Feed Note</p>
              <p className="mt-1 text-[#444746]">{detailItem.providerFeedNote}</p>
            </div>

            <dl className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[#ececf1] p-3">
                <dt className="text-[#757882]">Expected Repayment</dt>
                <dd className="mt-0.5 text-sm font-semibold text-[#141416] tabular-nums">
                  {formatMoney(detailItem.expectedAmount, true)}
                </dd>
              </div>
              <div className="rounded-xl border border-[#ececf1] p-3">
                <dt className="text-[#757882]">Actual Amount Received</dt>
                <dd className="mt-0.5 text-sm font-semibold text-[#16794c] tabular-nums">
                  {formatMoney(detailItem.actualAmountReceived, true)}
                </dd>
              </div>
              <div className="rounded-xl border border-[#ececf1] p-3">
                <dt className="text-[#757882]">Bank Transaction Reference</dt>
                <dd className="mt-0.5 font-mono font-medium text-[#141416]">
                  {detailItem.bankReference}
                </dd>
              </div>
              <div className="rounded-xl border border-[#ececf1] p-3">
                <dt className="text-[#757882]">Submitted By</dt>
                <dd className="mt-0.5 text-[#141416]">{detailItem.submittedBy}</dd>
              </div>
            </dl>

            <div>
              <label
                htmlFor="ver-internal-remarks"
                className="mb-1 block font-medium text-[#141416]"
              >
                Internal Admin Remarks
              </label>
              <textarea
                id="ver-internal-remarks"
                rows={3}
                value={remarkDraft}
                onChange={(e) => setRemarkDraft(e.target.value)}
                placeholder="Document reconciliation observations, bank batch ID, or follow-up notes..."
                className="w-full rounded-2xl border border-[#e2e2ea] bg-white px-3.5 py-2.5 text-xs text-[#141416]"
              />
            </div>
          </div>
        )}
      </RepaymentModal>

      {/* Mock Uploaded Payment Proof Preview Modal */}
      <RepaymentModal
        open={Boolean(proofItem)}
        title="Uploaded Payment Proof Preview"
        subtitle={proofItem ? `${proofItem.uploadedProof.fileName} (${proofItem.uploadedProof.fileSize})` : ""}
        onClose={() => setProofItem(null)}
        maxWidth="max-w-lg"
        footer={
          <button
            type="button"
            onClick={() => setProofItem(null)}
            className="rounded-full border border-[#e2e2ea] bg-white px-4 py-2 text-xs font-medium text-[#444746] hover:bg-[#f7f5fc]"
          >
            Close Preview
          </button>
        }
      >
        {proofItem && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-[#fde2b8] bg-[#fffaf0] px-3.5 py-2.5 text-[11px] text-[#92400e]">
              Reminder: Visual proof is supplementary only and cannot verify settlement by itself.
            </div>
            <div className="rounded-2xl border border-dashed border-[#d4d4dc] bg-[#faf9fd] p-5">
              <div className="flex items-center justify-between border-b border-[#e6e6eb] pb-3">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-[#757882]">
                    Simulated Receipt Document
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-[#141416]">
                    {proofItem.paymentMethod} Confirmation
                  </p>
                </div>
                <span className="font-mono text-sm font-semibold text-[#141416] tabular-nums">
                  {formatMoney(proofItem.actualAmountReceived, true)}
                </span>
              </div>
              <dl className="mt-4 space-y-2.5">
                <div className="flex justify-between gap-2">
                  <dt className="text-[#757882]">Sender Bank</dt>
                  <dd className="font-medium text-[#141416]">{proofItem.uploadedProof.senderBank}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#757882]">Recipient Escrow</dt>
                  <dd className="font-medium text-[#141416]">{proofItem.uploadedProof.recipientAccount}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#757882]">Bank Ref / Trace</dt>
                  <dd className="font-mono font-medium text-[#141416]">{proofItem.bankReference}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#757882]">IMAD / Trace ID</dt>
                  <dd className="font-mono font-medium text-[#141416]">{proofItem.uploadedProof.imad}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#757882]">Uploaded</dt>
                  <dd className="text-[#444746]">
                    {new Date(proofItem.uploadedProof.uploadedAt).toLocaleString()}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        )}
      </RepaymentModal>

      {/* Verify Confirmation Dialog */}
      <RepaymentModal
        open={Boolean(verifyTarget)}
        title="Confirm Payment Verification"
        subtitle="UI Prototype Action — No real financial verification occurs."
        onClose={() => setVerifyTarget(null)}
        maxWidth="max-w-lg"
        footer={
          <>
            <button
              type="button"
              autoFocus
              onClick={() => setVerifyTarget(null)}
              className="rounded-full border border-[#e2e2ea] bg-white px-4 py-2 text-xs font-medium text-[#444746] hover:bg-[#f7f5fc]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!reconciledChecked}
              onClick={confirmVerify}
              className="rounded-full bg-[#16794c] px-4 py-2 text-xs font-medium text-white hover:bg-[#146540] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Confirm &amp; Verify (Simulated)
            </button>
          </>
        }
      >
        {verifyTarget && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-3.5">
              <div>
                <p className="text-[#757882]">Expected Repayment</p>
                <p className="mt-0.5 text-sm font-semibold text-[#141416] tabular-nums">
                  {formatMoney(verifyTarget.expectedAmount, true)}
                </p>
              </div>
              <div>
                <p className="text-[#757882]">Actual Received</p>
                <p
                  className={`mt-0.5 text-sm font-semibold tabular-nums ${
                    verifyTarget.actualAmountReceived < verifyTarget.expectedAmount
                      ? "text-[#b45309]"
                      : "text-[#16794c]"
                  }`}
                >
                  {formatMoney(verifyTarget.actualAmountReceived, true)}
                </p>
              </div>
            </div>

            {verifyTarget.actualAmountReceived < verifyTarget.expectedAmount && (
              <div className="rounded-xl border border-[#fde2b8] bg-[#fffaf0] px-3.5 py-2.5 text-[#92400e]">
                Shortfall detected ({formatMoney(verifyTarget.expectedAmount - verifyTarget.actualAmountReceived, true)}).
                Verifying will mark the installment <strong>Partially Paid</strong> — never Paid in full.
              </div>
            )}

            <p className="text-[#444746]">
              Bank reference:{" "}
              <span className="font-mono font-medium text-[#141416]">
                {verifyTarget.bankReference}
              </span>
            </p>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#ececf1] bg-white p-3">
              <input
                type="checkbox"
                checked={reconciledChecked}
                onChange={(e) => setReconciledChecked(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#16794c]"
              />
              <span className="text-[#141416]">
                I have reconciled this receipt against actual bank or payment-provider
                settlement records (not solely the uploaded screenshot).
              </span>
            </label>

            <div>
              <label htmlFor="verify-remarks" className="mb-1 block font-medium text-[#141416]">
                Internal remarks (optional)
              </label>
              <textarea
                id="verify-remarks"
                rows={2}
                value={verifyRemarks}
                onChange={(e) => setVerifyRemarks(e.target.value)}
                placeholder="Add escrow batch reference or notes..."
                className="w-full rounded-2xl border border-[#e2e2ea] bg-white px-3.5 py-2 text-xs text-[#141416]"
              />
            </div>
          </div>
        )}
      </RepaymentModal>

      {/* Reject Dialog (Mandatory Remarks) */}
      <RepaymentModal
        open={Boolean(rejectTarget)}
        title="Reject Submitted Payment"
        subtitle={rejectTarget ? `${rejectTarget.transactionId} • ${rejectTarget.dealId}` : ""}
        onClose={() => setRejectTarget(null)}
        maxWidth="max-w-lg"
        footer={
          <>
            <button
              type="button"
              autoFocus
              onClick={() => setRejectTarget(null)}
              className="rounded-full border border-[#e2e2ea] bg-white px-4 py-2 text-xs font-medium text-[#444746] hover:bg-[#f7f5fc]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmReject}
              className="rounded-full bg-[#c5221f] px-4 py-2 text-xs font-medium text-white hover:bg-[#a61b19]"
            >
              Reject Payment
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <p className="text-[#444746]">
            Explain why this payment cannot be verified (e.g. bank reference not found,
            insufficient proof, returned wire). Remarks are recorded in the audit trail.
          </p>
          <div>
            <label htmlFor="reject-remarks" className="mb-1 block font-medium text-[#141416]">
              Rejection reason &amp; internal remarks <span className="text-[#c5221f]">*</span>
            </label>
            <textarea
              id="reject-remarks"
              rows={3}
              required
              value={rejectRemarks}
              onChange={(e) => {
                setRejectRemarks(e.target.value);
                if (rejectError) setRejectError("");
              }}
              aria-invalid={Boolean(rejectError)}
              placeholder="e.g. No matching settled wire credit in escrow feed after 72 hours..."
              className="w-full rounded-2xl border border-[#e2e2ea] bg-white px-3.5 py-2.5 text-xs text-[#141416]"
            />
            {rejectError && (
              <p role="alert" className="mt-1.5 text-xs font-medium text-[#c5221f]">
                {rejectError}
              </p>
            )}
          </div>
        </div>
      </RepaymentModal>
    </div>
  );
}
