"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Banknote,
  Building2,
  CheckCircle2,
  ExternalLink,
  RefreshCw,
  Send,
  Smartphone,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/context/ToastContext";
import { formatCurrency, formatDateTime } from "@/lib/formatters";

export default function AdminDisbursementsPanel({ onUpdated }) {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [liveConfigured, setLiveConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [reloadNonce, setReloadNonce] = useState(0);

  const reload = useCallback(() => {
    setReloadNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    let active = true;
    apiFetch("/admin/disbursements")
      .then((res) => {
        if (!active) return;
        setRows(res.disbursements || []);
        setLiveConfigured(Boolean(res.livePayoutsConfigured));
      })
      .catch((err) => {
        if (!active) return;
        toast.error(err?.message || "Failed to load disbursements");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadNonce, toast]);

  async function handleDisburse(deal) {
    setBusyId(deal._id);
    try {
      const res = await apiFetch(`/admin/disbursements/${deal._id}`, {
        method: "POST",
        body: JSON.stringify({ currency: "INR" }),
      });
      toast.success(res.message || "Funds disbursed to borrower.", {
        title: "Disbursement complete",
      });
      reload();
      onUpdated?.();
    } catch (err) {
      toast.error(err?.message || "Disbursement failed.", {
        title: "Disbursement error",
      });
    } finally {
      setBusyId("");
    }
  }

  return (
    <section className="space-y-5">
      <div className="dash-card flex flex-wrap items-start justify-between gap-4 p-6">
        <div className="flex items-start gap-3.5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--nav-active-bg)] text-[var(--nav-active-ink)]">
            <Banknote className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold text-[var(--ink-primary)]">
                Borrower Loan Disbursements
              </h2>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  liveConfigured
                    ? "bg-[var(--accent-positive-bg)] text-[var(--accent-positive-text)]"
                    : "bg-[var(--accent-amber-bg)] text-[var(--accent-amber-text)]"
                }`}
              >
                {liveConfigured ? "RazorpayX Live" : "RazorpayX Sandbox"}
              </span>
            </div>
            <p className="mt-1 text-sm text-[var(--ink-secondary)]">
              Release funds to borrowers&apos; bank/UPI accounts once deals reach 100% funded. Each disbursement logs a receipt and anchors a SHA-256 proof hash on-chain.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={reload}
          disabled={loading}
          className="btn-m3-outlined px-4 py-2 text-sm font-semibold"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="dash-card p-8 text-center text-sm text-[var(--ink-secondary)]">
          Loading funded deals...
        </div>
      ) : rows.length === 0 ? (
        <div className="dash-card p-10 text-center">
          <p className="text-base font-bold text-[var(--ink-primary)]">
            No funded deals waiting for disbursement
          </p>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            Deals appear here automatically as soon as investors fund 100% of the target amount.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {rows.map((row) => {
            const pd = row.borrowerUser?.payoutDetails;
            const isDisbursed = row.disbursementStatus === "disbursed";
            return (
              <article
                key={row._id}
                className="dash-card flex flex-col justify-between gap-4 p-6"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="font-mono text-xs font-semibold text-[#5e3bee]">
                        {row.dealCode}
                      </span>
                      <h3 className="mt-1 text-lg font-bold text-[var(--ink-primary)]">
                        {row.title}
                      </h3>
                      <p className="text-sm text-[var(--ink-secondary)]">
                        {row.borrowerUser?.name || row.borrowerName}
                        {row.borrowerUser?.email ? ` · ${row.borrowerUser.email}` : ""}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                        isDisbursed
                          ? "bg-[var(--accent-positive-bg)] text-[var(--accent-positive-text)]"
                          : "bg-[var(--accent-amber-bg)] text-[var(--accent-amber-text)]"
                      }`}
                    >
                      {isDisbursed ? "Disbursed" : "Ready to Disburse"}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-4">
                    <div>
                      <p className="text-xs font-medium text-[var(--ink-muted)]">
                        Funded Amount
                      </p>
                      <p className="mt-1 text-xl font-bold tabular-nums text-[var(--ink-primary)]">
                        {formatCurrency(row.fundedAmount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-[var(--ink-muted)]">
                        Destination
                      </p>
                      {pd ? (
                        <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-[var(--ink-primary)]">
                          {pd.method === "upi" ? (
                            <Smartphone className="h-4 w-4 shrink-0" aria-hidden="true" />
                          ) : (
                            <Building2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                          )}
                          <span className="truncate font-mono">
                            {pd.method === "upi" ? pd.upiId : `${pd.accountNumberMasked} (${pd.ifscCode})`}
                          </span>
                        </p>
                      ) : (
                        <p className="mt-1 text-sm font-medium text-[var(--accent-negative-text)]">
                          Not provided yet
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {isDisbursed ? (
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--accent-positive-bg)] p-3.5 text-xs text-[var(--accent-positive-text)]">
                    <p className="flex items-center gap-1.5 font-bold">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Disbursed {formatCurrency(row.disbursedAmount)}
                    </p>
                    <p className="mt-1 font-mono">Ref: {row.disbursementRef}</p>
                    {row.disbursedAt && (
                      <p className="mt-0.5">{formatDateTime(row.disbursedAt)}</p>
                    )}
                    {row.disbursementAnchorTxHash && (
                      <a
                        href={`https://amoy.polygonscan.com/tx/${row.disbursementAnchorTxHash}`}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-flex items-center gap-1 font-semibold underline"
                      >
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        On-Chain Proof ({row.disbursementAnchorTxHash.slice(0, 10)}...)
                      </a>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={busyId === row._id || !pd}
                    onClick={() => handleDisburse(row)}
                    className="btn-m3-primary w-full justify-center py-2.5 text-sm font-semibold disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    {busyId === row._id
                      ? "Disbursing..."
                      : !pd
                        ? "Waiting for Borrower Bank / UPI"
                        : `Disburse ${formatCurrency(row.fundedAmount)} to Borrower`}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
