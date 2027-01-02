"use client";

import { useEffect, useState } from "react";
import { Building2, CheckCircle2, Lock, Smartphone } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/context/ToastContext";

export default function BorrowerPayoutDetailsCard() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedDetails, setSavedDetails] = useState(null);
  const [liveConfigured, setLiveConfigured] = useState(false);

  const [form, setForm] = useState({
    method: "bank_transfer",
    accountHolderName: "",
    bankName: "",
    accountNumber: "",
    ifscCode: "",
    upiId: "",
  });

  useEffect(() => {
    let active = true;
    apiFetch("/borrower/payout-details")
      .then((res) => {
        if (!active) return;
        setSavedDetails(res.payoutDetails || null);
        setLiveConfigured(Boolean(res.livePayoutsConfigured));
        if (res.payoutDetails) {
          setForm({
            method: res.payoutDetails.method || "bank_transfer",
            accountHolderName: res.payoutDetails.accountHolderName || "",
            bankName: res.payoutDetails.bankName || "",
            accountNumber: "",
            ifscCode: res.payoutDetails.ifscCode || "",
            upiId: res.payoutDetails.upiId || "",
          });
        } else {
          setEditing(true);
        }
      })
      .catch(() => {
        if (active) setEditing(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch("/borrower/payout-details", {
        method: "PUT",
        body: JSON.stringify(form),
      });
      setSavedDetails(res.payoutDetails);
      setForm((p) => ({ ...p, accountNumber: "" }));
      setEditing(false);
      toast.success(res.message || "Payout account saved.", {
        title: "Account updated",
      });
    } catch (err) {
      toast.error(err?.message || "Failed to save payout details.", {
        title: "Validation error",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="dash-card p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">
              Disbursement Bank / UPI Account
            </h2>
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-inset)] px-2.5 py-0.5 text-xs font-medium text-[var(--ink-muted)]">
              <Lock className="h-3 w-3" aria-hidden="true" />
              AES-256 Encrypted
            </span>
          </div>
          <p className="mt-0.5 text-sm text-[var(--ink-secondary)]">
            Where funded loan proceeds are disbursed once your deal reaches 100% funded
            {liveConfigured
              ? " (via live RazorpayX IMPS/UPI)."
              : " (via RazorpayX Sandbox mode until live keys are added)."}
          </p>
        </div>

        {!loading && savedDetails && !editing && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="btn-m3-outlined px-4 py-2 text-sm font-semibold"
          >
            Update Account
          </button>
        )}
      </div>

      {!loading && savedDetails && !editing && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-4">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-positive-bg)] text-[var(--accent-positive-text)]">
              {savedDetails.method === "upi" ? (
                <Smartphone className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Building2 className="h-5 w-5" aria-hidden="true" />
              )}
            </span>
            <div>
              <p className="flex items-center gap-1.5 text-sm font-bold text-[var(--ink-primary)]">
                <CheckCircle2
                  className="h-4 w-4 text-[var(--accent-positive-text)]"
                  aria-hidden="true"
                />
                {savedDetails.accountHolderName}
              </p>
              {savedDetails.method === "upi" ? (
                <p className="mt-0.5 font-mono text-sm text-[var(--ink-secondary)]">
                  UPI: {savedDetails.upiId}
                </p>
              ) : (
                <p className="mt-0.5 text-sm text-[var(--ink-secondary)]">
                  {savedDetails.bankName ? `${savedDetails.bankName} · ` : ""}
                  <span className="font-mono font-semibold">
                    {savedDetails.accountNumberMasked}
                  </span>{" "}
                  · IFSC: <span className="font-mono">{savedDetails.ifscCode}</span>
                </p>
              )}
            </div>
          </div>
          <span className="rounded-full bg-[var(--accent-positive-bg)] px-3 py-1 text-xs font-semibold text-[var(--accent-positive-text)]">
            Ready for Disbursement
          </span>
        </div>
      )}

      {!loading && editing && (
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setForm((p) => ({ ...p, method: "bank_transfer" }))}
              className={`${
                form.method === "bank_transfer" ? "btn-m3-primary" : "btn-m3-outlined"
              } px-4 py-2 text-sm font-semibold`}
            >
              <Building2 className="h-4 w-4" aria-hidden="true" />
              Bank Account (IMPS/NEFT)
            </button>
            <button
              type="button"
              onClick={() => setForm((p) => ({ ...p, method: "upi" }))}
              className={`${
                form.method === "upi" ? "btn-m3-primary" : "btn-m3-outlined"
              } px-4 py-2 text-sm font-semibold`}
            >
              <Smartphone className="h-4 w-4" aria-hidden="true" />
              UPI ID
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="borrower-payout-holder"
                className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]"
              >
                Account Holder / Entity Name *
              </label>
              <input
                id="borrower-payout-holder"
                type="text"
                required
                value={form.accountHolderName}
                onChange={(e) =>
                  setForm((p) => ({ ...p, accountHolderName: e.target.value }))
                }
                placeholder="e.g. Accrelith Series 042 LLC"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)]"
              />
            </div>

            {form.method === "upi" ? (
              <div>
                <label
                  htmlFor="borrower-payout-upi"
                  className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]"
                >
                  UPI ID *
                </label>
                <input
                  id="borrower-payout-upi"
                  type="text"
                  required
                  value={form.upiId}
                  onChange={(e) => setForm((p) => ({ ...p, upiId: e.target.value }))}
                  placeholder="e.g. borrower@okaxis"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3.5 py-2.5 font-mono text-sm text-[var(--ink-primary)]"
                />
              </div>
            ) : (
              <>
                <div>
                  <label
                    htmlFor="borrower-payout-bank"
                    className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]"
                  >
                    Bank Name
                  </label>
                  <input
                    id="borrower-payout-bank"
                    type="text"
                    value={form.bankName}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, bankName: e.target.value }))
                    }
                    placeholder="e.g. HDFC Bank"
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="borrower-payout-acct"
                    className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]"
                  >
                    Account Number *
                  </label>
                  <input
                    id="borrower-payout-acct"
                    type="text"
                    required
                    value={form.accountNumber}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, accountNumber: e.target.value }))
                    }
                    placeholder="6–22 digits"
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3.5 py-2.5 font-mono text-sm text-[var(--ink-primary)]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="borrower-payout-ifsc"
                    className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]"
                  >
                    IFSC / Routing Code *
                  </label>
                  <input
                    id="borrower-payout-ifsc"
                    type="text"
                    required
                    value={form.ifscCode}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, ifscCode: e.target.value.toUpperCase() }))
                    }
                    placeholder="e.g. HDFC0001234"
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3.5 py-2.5 font-mono text-sm uppercase text-[var(--ink-primary)]"
                  />
                </div>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="submit"
              disabled={saving}
              className="btn-m3-primary px-5 py-2.5 text-sm font-semibold"
            >
              {saving ? "Saving..." : "Save Payout Account"}
            </button>
            {savedDetails && (
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="btn-m3-outlined px-4 py-2.5 text-sm font-semibold"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      )}
    </section>
  );
}
