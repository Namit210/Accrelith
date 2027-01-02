"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { apiFetch } from "@/lib/api";
import {
  formatCurrency,
  formatDateTime,
  formatUnits,
} from "@/lib/formatters";

const SERIES_STATUS_CHIP = {
  draft: "bg-[#fef7e0] text-[#b06000]",
  active: "bg-[#e8f6ee] text-[#16794c]",
  paused: "bg-[#fff4e5] text-[#9a4b00]",
  cancelled: "bg-[#fce8e6] text-[#c5221f]",
};

const SERIES_STATUS_LABEL = {
  draft: "Pending Confirmation (Draft)",
  active: "Active Simulation (Not a Live Offer)",
  paused: "Paused Simulation",
  cancelled: "Cancelled",
};

const EVENT_BADGE = {
  TOKEN_SERIES_CREATED: "bg-[#f2ecff] text-[#4b29d6]",
  TOKEN_SERIES_CONFIRMED: "bg-[#e8f6ee] text-[#16794c]",
  TOKEN_SERIES_PAUSED: "bg-[#fff4e5] text-[#9a4b00]",
  TOKEN_SERIES_RESUMED: "bg-[#e8f6ee] text-[#16794c]",
  TOKEN_SERIES_CANCELLED: "bg-[#fce8e6] text-[#c5221f]",
};

export default function AdminTokenSeriesPanel({ deal, onClose, onUpdated }) {
  const formId = useId();
  const confirmDialogRef = useRef(null);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);

  const [form, setForm] = useState(() => ({
    totalIllustrativePrincipal: String(deal?.targetAmount || 100000),
    unitCount: "1000",
    unitDenomination: String(
      deal?.targetAmount ? Number((deal.targetAmount / 1000).toFixed(2)) : 100
    ),
    seriesName: "",
    symbol: "",
    notes: "",
  }));

  // Native modal dialog state for Pause / Cancel confirmation
  const [pendingAction, setPendingAction] = useState(null); // { type: 'pause' | 'cancel', series }
  const [actionReason, setActionReason] = useState("");
  const [reloadNonce, setReloadNonce] = useState(0);

  // On-chain ERC-3643 deployment & minting state
  const [chainBusy, setChainBusy] = useState(false);
  const [mintWallet, setMintWallet] = useState("");
  const [mintUnits, setMintUnits] = useState("");
  const [chainSnapshot, setChainSnapshot] = useState(null);

  const dealId = deal?._id;

  const loadSeriesData = useCallback(async () => {
    setReloadNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!dealId) return;
    let active = true;

    apiFetch(`/admin/deals/${dealId}/token-series`)
      .then((res) => {
        if (!active) return;
        setData(res);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || "Unable to load demo token series details");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [dealId, reloadNonce]);

  const reconciliation = useMemo(() => {
    const principal = Number(form.totalIllustrativePrincipal);
    const units = Number(form.unitCount);
    const denom = Number(form.unitDenomination);
    const target = Number(data?.deal?.targetAmount ?? deal?.targetAmount ?? 0);

    if (
      !Number.isFinite(principal) ||
      !Number.isFinite(units) ||
      !Number.isFinite(denom) ||
      principal <= 0 ||
      units < 1 ||
      !Number.isInteger(units) ||
      denom <= 0
    ) {
      return {
        valid: false,
        message: "Enter positive principal, whole-number unit count, and unit denomination.",
      };
    }

    const product = units * denom;
    if (Math.abs(product - principal) > 1e-4) {
      return {
        valid: false,
        message: `Mismatch: ${formatUnits(units)} units × ${formatCurrency(denom)} = ${formatCurrency(product)}, expected ${formatCurrency(principal)}.`,
      };
    }

    if (target > 0 && principal > target + 1e-4) {
      return {
        valid: false,
        message: `Principal (${formatCurrency(principal)}) exceeds deal target (${formatCurrency(target)}).`,
      };
    }

    return {
      valid: true,
      message: `Reconciled: ${formatUnits(units)} units × $${denom.toLocaleString()} = ${formatCurrency(principal)}.`,
    };
  }, [
    form.totalIllustrativePrincipal,
    form.unitCount,
    form.unitDenomination,
    data?.deal?.targetAmount,
    deal?.targetAmount,
  ]);

  async function handleCreateSeries(e) {
    e.preventDefault();
    if (!deal?._id) return;
    setSubmitting(true);
    setFeedback({ type: "", message: "" });

    try {
      const res = await apiFetch(`/admin/deals/${deal._id}/token-series`, {
        method: "POST",
        body: JSON.stringify({
          totalIllustrativePrincipal: Number(form.totalIllustrativePrincipal),
          unitCount: Number(form.unitCount),
          unitDenomination: Number(form.unitDenomination),
          seriesName: form.seriesName.trim(),
          symbol: form.symbol.trim().toUpperCase(),
          notes: form.notes.trim(),
        }),
      });
      setShowCreateForm(false);
      setFeedback({
        type: "success",
        message: `${res.tokenSeries.seriesCode} created in draft state. Review and confirm below to publish as a simulation.`,
      });
      await loadSeriesData();
      onUpdated?.();
    } catch (err) {
      setFeedback({
        type: "error",
        message: err.message || "Failed to create demo token series",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmSeries(seriesId) {
    setActionBusy(true);
    setFeedback({ type: "", message: "" });
    try {
      const res = await apiFetch(`/admin/token-series/${seriesId}/confirm`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      setFeedback({
        type: "success",
        message: `${res.tokenSeries.seriesCode} confirmed. It is now visible to investors as a simulation (not a live offer).`,
      });
      await loadSeriesData();
      onUpdated?.();
    } catch (err) {
      setFeedback({
        type: "error",
        message: err.message || "Failed to confirm demo token series",
      });
    } finally {
      setActionBusy(false);
    }
  }

  async function handleResumeSeries(seriesId) {
    setActionBusy(true);
    setFeedback({ type: "", message: "" });
    try {
      const res = await apiFetch(`/admin/token-series/${seriesId}/resume`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      setFeedback({
        type: "success",
        message: `${res.tokenSeries.seriesCode} resumed as an active simulation.`,
      });
      await loadSeriesData();
      onUpdated?.();
    } catch (err) {
      setFeedback({
        type: "error",
        message: err.message || "Failed to resume demo token series",
      });
    } finally {
      setActionBusy(false);
    }
  }

  function openActionDialog(type, series) {
    setPendingAction({ type, series });
    setActionReason("");
    confirmDialogRef.current?.showModal();
  }

  function closeActionDialog() {
    confirmDialogRef.current?.close();
    setPendingAction(null);
    setActionReason("");
  }

  async function submitDialogAction(e) {
    e.preventDefault();
    if (!pendingAction) return;
    const { type, series } = pendingAction;
    setActionBusy(true);
    setFeedback({ type: "", message: "" });

    try {
      const res = await apiFetch(`/admin/token-series/${series._id}/${type}`, {
        method: "POST",
        body: JSON.stringify({ reason: actionReason.trim() }),
      });
      closeActionDialog();
      setFeedback({
        type: "success",
        message: res.message || `Series ${type}d successfully.`,
      });
      await loadSeriesData();
      onUpdated?.();
    } catch (err) {
      setFeedback({
        type: "error",
        message: err.message || `Failed to ${type} demo token series`,
      });
      closeActionDialog();
    } finally {
      setActionBusy(false);
    }
  }

  async function handleDeployOnChain(seriesId) {
    setChainBusy(true);
    setFeedback({ type: "", message: "" });
    try {
      const res = await apiFetch(`/admin/blockchain/token-series/${seriesId}/deploy`, {
        method: "POST",
      });
      setFeedback({
        type: "success",
        message: res.message || "ERC-3643 smart contract deployed on-chain.",
      });
      await loadSeriesData();
      onUpdated?.();
    } catch (err) {
      setFeedback({
        type: "error",
        message: err.message || "Failed to deploy token series on-chain.",
      });
    } finally {
      setChainBusy(false);
    }
  }

  async function handleMintOnChain(e, seriesId) {
    e.preventDefault();
    setChainBusy(true);
    setFeedback({ type: "", message: "" });
    try {
      const res = await apiFetch(`/admin/blockchain/token-series/${seriesId}/mint`, {
        method: "POST",
        body: JSON.stringify({
          walletAddress: mintWallet.trim(),
          units: Number(mintUnits),
        }),
      });
      setFeedback({
        type: "success",
        message: res.message || "Tokens minted on-chain.",
      });
      setMintUnits("");
      await loadSeriesData();
      try {
        const snapRes = await apiFetch(`/blockchain/tokens/${seriesId}`);
        setChainSnapshot(snapRes.snapshot || null);
      } catch {
        // ignore snapshot refresh error
      }
      onUpdated?.();
    } catch (err) {
      setFeedback({
        type: "error",
        message: err.message || "Mint failed. Ensure wallet is KYC-verified on-chain.",
      });
    } finally {
      setChainBusy(false);
    }
  }

  async function handleRefreshSnapshot(seriesId) {
    try {
      const snapRes = await apiFetch(`/blockchain/tokens/${seriesId}`);
      setChainSnapshot(snapRes.snapshot || null);
    } catch (err) {
      setFeedback({
        type: "error",
        message: err.message || "Unable to fetch on-chain snapshot.",
      });
    }
  }

  const dealInfo = data?.deal || deal;
  const eligibility = data?.eligibility;
  const currentSeries = data?.currentSeries;
  const seriesHistory = data?.seriesHistory ?? [];
  const auditEvents = data?.auditEvents ?? [];

  return (
    <section
      aria-label="Deal Demo Token Series Workspace"
      className="@container rounded-3xl border border-[#d6c9ff] bg-white p-6 shadow-[0_12px_32px_rgba(98,60,234,0.08)]"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#ececf1] pb-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold text-[#5e3bee]">
              {dealInfo.dealCode}
            </span>
            <span className="rounded-full bg-[#f2ecff] px-2.5 py-0.5 text-xs font-medium text-[#4b29d6]">
              v{dealInfo.version || 1}
            </span>
            <span className="rounded-full bg-[#f1f3f4] px-2.5 py-0.5 text-xs font-medium capitalize text-[#444746]">
              Deal: {String(dealInfo.status || "").replace("_", " ")}
            </span>
          </div>
          <h2 className="mt-2 text-xl font-bold leading-snug text-[#141416]">
            {dealInfo.title} — Demo Token Series
          </h2>
          <p className="mt-1 text-sm text-[#5c5f66]">
            Target Raise: {formatCurrency(dealInfo.targetAmount)} • Target APY:{" "}
            {dealInfo.targetAPY}% • Simulation Only
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="shrink-0 rounded-full border border-[#e2e2ea] px-4 py-1.5 text-sm font-medium text-[#5c5f66] hover:bg-[#f7f5fc]"
        >
          Close
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-2xl border border-[#f6aea9] bg-[#fce8e6] px-4 py-3 text-sm text-[#c5221f]"
        >
          {error}
        </div>
      )}

      {feedback.message && (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={`mt-4 rounded-2xl border px-4 py-3 text-sm ${
            feedback.type === "error"
              ? "border-[#f6aea9] bg-[#fce8e6] text-[#c5221f]"
              : "border-[#ceead6] bg-[#e8f6ee] text-[#16794c]"
          }`}
        >
          {feedback.message}
        </div>
      )}

      {loading ? (
        <p className="mt-5 text-sm text-[#5c5f66]">
          Loading demo token series workspace...
        </p>
      ) : (
        <div className="mt-5 space-y-6">
          {/* Approval Eligibility Banner */}
          <div
            className={`rounded-2xl border px-4 py-3.5 text-sm ${
              eligibility?.eligible
                ? "border-[#ceead6] bg-[#f4fbf7] text-[#137333]"
                : "border-[#fde293] bg-[#fef7e0] text-[#b06000]"
            }`}
          >
            <p className="font-semibold">
              {eligibility?.eligible
                ? "Approval Workflow Passed — Deal Eligible"
                : "Deal Not Eligible for Demo Token Series"}
            </p>
            <p className="mt-0.5 text-sm opacity-90">{eligibility?.reason}</p>
          </div>

          {/* Active / Draft / Paused Series OR Creation Prompt */}
          {!currentSeries ? (
            <div className="rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-[#141416]">
                    No Active Demo Token Series (v{dealInfo.version || 1})
                  </h3>
                  <p className="mt-1 text-sm text-[#5c5f66]">
                    Configure illustrative principal, unit count, and unit denomination
                    to simulate fractional token units for this approved deal.
                  </p>
                </div>

                {eligibility?.eligible && !showCreateForm && (
                  <button
                    type="button"
                    onClick={() => setShowCreateForm(true)}
                    className="rounded-full bg-[#141416] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#2a2a30]"
                  >
                    Create demo token series
                  </button>
                )}
              </div>

              {eligibility?.eligible && showCreateForm && (
                <form
                  onSubmit={handleCreateSeries}
                  aria-labelledby={`${formId}-heading`}
                  className="mt-5 space-y-4 border-t border-[#e6e6eb] pt-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4
                      id={`${formId}-heading`}
                      className="text-base font-semibold text-[#141416]"
                    >
                      Configure Demo Token Series
                    </h4>
                    <span className="rounded-full bg-[#fef7e0] px-2.5 py-0.5 text-xs font-medium text-[#b06000]">
                      Simulation Only — Not a Live Offer
                    </span>
                  </div>

                  <div className="grid gap-4 @xl:grid-cols-3">
                    <div>
                      <label
                        htmlFor={`${formId}-principal`}
                        className="mb-1.5 block text-sm font-medium text-[#444746]"
                      >
                        Total Illustrative Principal (USD) *
                      </label>
                      <input
                        id={`${formId}-principal`}
                        name="totalIllustrativePrincipal"
                        type="number"
                        step="0.01"
                        min="1"
                        max={dealInfo.targetAmount}
                        required
                        aria-describedby={`${formId}-principal-help`}
                        value={form.totalIllustrativePrincipal}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            totalIllustrativePrincipal: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-[#dadce0] bg-white px-3.5 py-2.5 text-sm text-[#141416]"
                      />
                      <span
                        id={`${formId}-principal-help`}
                        className="mt-1 block text-xs text-[#757882]"
                      >
                        Up to {formatCurrency(dealInfo.targetAmount)} deal target.
                      </span>
                    </div>

                    <div>
                      <label
                        htmlFor={`${formId}-units`}
                        className="mb-1.5 block text-sm font-medium text-[#444746]"
                      >
                        Unit Count *
                      </label>
                      <input
                        id={`${formId}-units`}
                        name="unitCount"
                        type="number"
                        step="1"
                        min="1"
                        required
                        aria-describedby={`${formId}-units-help`}
                        value={form.unitCount}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, unitCount: e.target.value }))
                        }
                        className="w-full rounded-xl border border-[#dadce0] bg-white px-3.5 py-2.5 text-sm text-[#141416]"
                      />
                      <span
                        id={`${formId}-units-help`}
                        className="mt-1 block text-xs text-[#757882]"
                      >
                        Whole number of illustrative units.
                      </span>
                    </div>

                    <div>
                      <label
                        htmlFor={`${formId}-denom`}
                        className="mb-1.5 block text-sm font-medium text-[#444746]"
                      >
                        Unit Denomination (USD) *
                      </label>
                      <input
                        id={`${formId}-denom`}
                        name="unitDenomination"
                        type="number"
                        step="0.01"
                        min="0.01"
                        required
                        aria-describedby={`${formId}-denom-help`}
                        value={form.unitDenomination}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, unitDenomination: e.target.value }))
                        }
                        className="w-full rounded-xl border border-[#dadce0] bg-white px-3.5 py-2.5 text-sm text-[#141416]"
                      />
                      <span
                        id={`${formId}-denom-help`}
                        className="mt-1 block text-xs text-[#757882]"
                      >
                        Price per simulated token unit.
                      </span>
                    </div>
                  </div>

                  <div
                    role="status"
                    aria-live="polite"
                    className={`rounded-xl border px-3.5 py-2.5 text-sm font-medium ${
                      reconciliation.valid
                        ? "border-[#ceead6] bg-[#e8f6ee] text-[#16794c]"
                        : "border-[#f6aea9] bg-[#fce8e6] text-[#c5221f]"
                    }`}
                  >
                    {reconciliation.message}
                  </div>

                  <div className="grid gap-4 @md:grid-cols-2">
                    <div>
                      <label
                        htmlFor={`${formId}-name`}
                        className="mb-1.5 block text-sm font-medium text-[#444746]"
                      >
                        Series Name (Optional)
                      </label>
                      <input
                        id={`${formId}-name`}
                        name="seriesName"
                        type="text"
                        maxLength={120}
                        placeholder={`${dealInfo.title} — Demo Series`}
                        value={form.seriesName}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, seriesName: e.target.value }))
                        }
                        className="w-full rounded-xl border border-[#dadce0] bg-white px-3.5 py-2.5 text-sm text-[#141416]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`${formId}-symbol`}
                        className="mb-1.5 block text-sm font-medium text-[#444746]"
                      >
                        Symbol (Optional)
                      </label>
                      <input
                        id={`${formId}-symbol`}
                        name="symbol"
                        type="text"
                        maxLength={24}
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        placeholder="Auto-generated if blank"
                        value={form.symbol}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, symbol: e.target.value }))
                        }
                        className="w-full rounded-xl border border-[#dadce0] bg-white px-3.5 py-2.5 font-mono text-sm uppercase text-[#141416]"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor={`${formId}-notes`}
                      className="mb-1.5 block text-sm font-medium text-[#444746]"
                    >
                      Simulation Notes (Optional)
                    </label>
                    <input
                      id={`${formId}-notes`}
                      name="notes"
                      type="text"
                      maxLength={500}
                      placeholder="Internal simulation configuration note"
                      value={form.notes}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, notes: e.target.value }))
                      }
                      className="w-full rounded-xl border border-[#dadce0] bg-white px-3.5 py-2.5 text-sm text-[#141416]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="rounded-full bg-[#623cea] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#4b29d6] disabled:opacity-50"
                    >
                      {submitting ? "Creating..." : "Create Draft Series"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCreateForm(false)}
                      className="rounded-full border border-[#e2e2ea] bg-white px-4 py-2.5 text-sm font-medium text-[#5c5f66] hover:bg-[#f7f5fc]"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          ) : (
            /* Review / Manage Current Series Card */
            <div className="rounded-2xl border border-[#e3dbfb] bg-[#f7f4ff] p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[#5e3bee]">
                      {currentSeries.seriesCode}
                    </span>
                    <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-xs font-medium text-[#141416]">
                      {currentSeries.symbol}
                    </span>
                    <span
                      className={`rounded-full px-3 py-0.5 text-xs font-medium ${
                        SERIES_STATUS_CHIP[currentSeries.status] ||
                        "bg-[#f1f3f4] text-[#444746]"
                      }`}
                    >
                      {SERIES_STATUS_LABEL[currentSeries.status] || currentSeries.status}
                    </span>
                  </div>
                  <h3 className="mt-2 text-lg font-semibold text-[#141416]">
                    {currentSeries.seriesName}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#5c5f66]">
                    {currentSeries.simulationDisclaimer ||
                      "Simulation only — illustrative demo token series, not a live securities offer."}
                  </p>
                </div>

                <span className="rounded-full bg-[#fef7e0] px-3 py-1 text-xs font-medium text-[#b06000]">
                  Simulation Only • Not a Live Offer
                </span>
              </div>

              <dl className="mt-5 grid grid-cols-2 gap-3 @xl:grid-cols-4">
                <div className="rounded-xl bg-white p-3.5">
                  <dt className="text-xs font-medium text-[#757882]">
                    Illustrative Principal
                  </dt>
                  <dd className="mt-1 text-xl font-bold tabular-nums text-[#141416]">
                    {formatCurrency(currentSeries.totalIllustrativePrincipal)}
                  </dd>
                </div>
                <div className="rounded-xl bg-white p-3.5">
                  <dt className="text-xs font-medium text-[#757882]">
                    Unit Count
                  </dt>
                  <dd className="mt-1 text-xl font-bold tabular-nums text-[#141416]">
                    {formatUnits(currentSeries.unitCount)} units
                  </dd>
                </div>
                <div className="rounded-xl bg-white p-3.5">
                  <dt className="text-xs font-medium text-[#757882]">
                    Unit Denomination
                  </dt>
                  <dd className="mt-1 text-xl font-bold tabular-nums text-[#141416]">
                    ${Number(currentSeries.unitDenomination).toLocaleString()}
                  </dd>
                </div>
                <div className="rounded-xl bg-white p-3.5">
                  <dt className="text-xs font-medium text-[#757882]">
                    Deal Version
                  </dt>
                  <dd className="mt-1 text-xl font-bold text-[#5e3bee]">
                    v{currentSeries.dealVersion}
                  </dd>
                </div>
              </dl>

              {currentSeries.status === "draft" && (
                <div className="mt-4 rounded-xl border border-[#fde293] bg-[#fef7e0] p-3.5 text-sm text-[#8a4b00]">
                  <strong>Review Required:</strong> Verify the reconciled principal,
                  unit count, and denomination above. Confirming makes this series
                  visible to investors as a simulation, not a live offer.
                </div>
              )}

              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                {currentSeries.status === "draft" && (
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => handleConfirmSeries(currentSeries._id)}
                    className="rounded-full bg-[#16794c] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#12623d] disabled:opacity-50"
                  >
                    {actionBusy ? "Confirming..." : "Confirm Demo Series"}
                  </button>
                )}

                {currentSeries.status === "active" && (
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => openActionDialog("pause", currentSeries)}
                    className="rounded-full bg-[#b06000] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#8e4d00] disabled:opacity-50"
                  >
                    Pause Series
                  </button>
                )}

                {currentSeries.status === "paused" && (
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => handleResumeSeries(currentSeries._id)}
                    className="rounded-full bg-[#16794c] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#12623d] disabled:opacity-50"
                  >
                    {actionBusy ? "Resuming..." : "Resume Series"}
                  </button>
                )}

                {["draft", "active", "paused"].includes(currentSeries.status) && (
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => openActionDialog("cancel", currentSeries)}
                    className="rounded-full border border-[#f6aea9] bg-white px-5 py-2.5 text-sm font-semibold text-[#c5221f] transition hover:bg-[#fce8e6] disabled:opacity-50"
                  >
                    Cancel Series
                  </button>
                )}
              </div>

              {/* On-Chain ERC-3643 Smart Contract Section */}
              <div className="mt-5 space-y-3 rounded-2xl border border-[#d6c9ff] bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-[#141416]">
                      On-Chain ERC-3643 Smart Contract
                    </h4>
                    <p className="text-xs text-[#5c5f66]">
                      {currentSeries.contractAddress
                        ? `Deployed on ${currentSeries.chainNetwork || "EVM"} (Chain ID ${currentSeries.chainId || "—"})`
                        : "Deploy a real permissioned AccrelithRWAToken contract for this series."}
                    </p>
                  </div>

                  {!currentSeries.contractAddress ? (
                    <button
                      type="button"
                      disabled={chainBusy}
                      onClick={() => handleDeployOnChain(currentSeries._id)}
                      className="rounded-full bg-[#141416] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#2a2a30] disabled:opacity-50"
                    >
                      {chainBusy ? "Deploying..." : "Deploy On-Chain"}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleRefreshSnapshot(currentSeries._id)}
                      className="rounded-full border border-[#e2e2ea] px-3.5 py-1.5 text-xs font-semibold text-[#141416] hover:bg-[#f7f5fc]"
                    >
                      Sync On-Chain
                    </button>
                  )}
                </div>

                {currentSeries.contractAddress && (
                  <>
                    <div className="rounded-xl bg-[#faf9fd] p-3 text-xs">
                      <p className="break-all font-mono font-semibold text-[#4b29d6]">
                        Contract: {currentSeries.contractAddress}
                      </p>
                      {currentSeries.deployTxHash && (
                        <p className="mt-1 break-all font-mono text-[#5c5f66]">
                          Deploy Tx: {currentSeries.deployTxHash}
                        </p>
                      )}
                      <p className="mt-1.5 font-medium text-[#141416]">
                        On-Chain Minted:{" "}
                        {formatUnits(
                          chainSnapshot?.totalSupply ?? currentSeries.totalMintedUnits ?? 0
                        )}{" "}
                        / {formatUnits(currentSeries.unitCount)} {currentSeries.symbol}
                        {chainSnapshot?.paused ? " • PAUSED ON-CHAIN" : ""}
                      </p>
                      {currentSeries.explorerBaseUrl && (
                        <a
                          href={`${currentSeries.explorerBaseUrl}/address/${currentSeries.contractAddress}`}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-block font-semibold text-[#5e3bee] hover:underline"
                        >
                          View on Block Explorer →
                        </a>
                      )}
                    </div>

                    <form
                      onSubmit={(e) => handleMintOnChain(e, currentSeries._id)}
                      className="space-y-2.5 border-t border-[#ececf1] pt-3"
                    >
                      <p className="text-xs font-semibold text-[#141416]">
                        Mint ERC-3643 Tokens to KYC-Verified Wallet
                      </p>
                      <input
                        type="text"
                        required
                        value={mintWallet}
                        onChange={(e) => setMintWallet(e.target.value)}
                        placeholder="Recipient 0x... wallet (must be KYC-verified)"
                        className="w-full rounded-xl border border-[#dadce0] bg-white px-3 py-2 font-mono text-xs text-[#141416]"
                      />
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="number"
                          required
                          step="1"
                          min="1"
                          value={mintUnits}
                          onChange={(e) => setMintUnits(e.target.value)}
                          placeholder={`Whole units (${currentSeries.symbol})`}
                          className="flex-1 rounded-xl border border-[#dadce0] bg-white px-3 py-2 text-xs text-[#141416]"
                        />
                        <button
                          type="submit"
                          disabled={chainBusy}
                          className="rounded-full bg-[#623cea] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4b29d6] disabled:opacity-50"
                        >
                          {chainBusy ? "Minting..." : "Mint Tokens"}
                        </button>
                      </div>
                    </form>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Event History (Audit Trail) */}
          <div className="rounded-2xl border border-[#ececf1] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-[#141416]">
                Audit Event History
              </h3>
              <span className="text-sm text-[#757882]">
                {auditEvents.length} event{auditEvents.length === 1 ? "" : "s"}
              </span>
            </div>

            {auditEvents.length === 0 ? (
              <p className="mt-3 text-sm text-[#757882]">
                No token series audit events recorded for this deal yet.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-[#f2f2f6]">
                {auditEvents.map((ev) => (
                  <li key={ev._id} className="py-3 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-medium ${
                            EVENT_BADGE[ev.eventType] || "bg-[#f1f3f4] text-[#444746]"
                          }`}
                        >
                          {ev.eventType}
                        </span>
                        <span className="font-medium text-[#141416]">
                          {ev.summary}
                        </span>
                      </div>
                      <time className="text-xs text-[#757882]">
                        {formatDateTime(ev.createdAt)}
                      </time>
                    </div>
                    <p className="mt-1 text-xs text-[#5c5f66]">
                      Actor: {ev.actor?.name || ev.actorEmail || "Admin"}{" "}
                      {ev.actorEmail ? `(${ev.actorEmail})` : ""}
                      {ev.metadata?.reason ? ` • Reason: ${ev.metadata.reason}` : ""}
                      {ev.metadata?.totalIllustrativePrincipal
                        ? ` • ${formatCurrency(ev.metadata.totalIllustrativePrincipal)} (${formatUnits(ev.metadata.unitCount)} units @ $${ev.metadata.unitDenomination})`
                        : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Past / Cancelled Series History */}
          {seriesHistory.some((s) => s.status === "cancelled") && (
            <div className="rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[#5c5f66]">
                Previous / Cancelled Series
              </h3>
              <ul className="mt-2.5 space-y-2 text-xs">
                {seriesHistory
                  .filter((s) => s.status === "cancelled")
                  .map((s) => (
                    <li
                      key={s._id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3.5 py-2.5"
                    >
                      <div>
                        <span className="font-mono font-medium text-[#141416]">
                          {s.seriesCode}
                        </span>{" "}
                        <span className="text-[#5c5f66]">
                          ({formatCurrency(s.totalIllustrativePrincipal)} •{" "}
                          {formatUnits(s.unitCount)} units @ ${s.unitDenomination})
                        </span>
                      </div>
                      <span className="rounded-full bg-[#fce8e6] px-2.5 py-0.5 text-[11px] font-medium text-[#c5221f]">
                        Cancelled {s.cancelledAt ? formatDateTime(s.cancelledAt) : ""}
                      </span>
                    </li>
                  ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Native Modal Dialog for Pause / Cancel Confirmation */}
      <dialog
        ref={confirmDialogRef}
        aria-labelledby="token-series-dialog-title"
        onClose={() => {
          setPendingAction(null);
          setActionReason("");
        }}
        className="m-auto w-full max-w-md rounded-3xl border border-[#ececf1] bg-white p-6 shadow-2xl"
      >
        {pendingAction && (
          <form onSubmit={submitDialogAction} className="space-y-4">
            <h1
              id="token-series-dialog-title"
              className="text-lg font-semibold text-[#141416]"
            >
              {pendingAction.type === "cancel"
                ? "Cancel Demo Token Series?"
                : "Pause Demo Token Series?"}
            </h1>
            <p className="text-sm text-[#5c5f66]">
              {pendingAction.type === "cancel"
                ? `Cancelling ${pendingAction.series.seriesCode} permanently marks this simulation series as cancelled and removes it from active investor views.`
                : `Pausing ${pendingAction.series.seriesCode} marks the demo series as paused in the investor dashboard until resumed or cancelled.`}
            </p>

            <div>
              <label
                htmlFor="token-series-action-reason"
                className="mb-1.5 block text-xs font-medium text-[#444746]"
              >
                Reason for Audit Log (Optional)
              </label>
              <input
                id="token-series-action-reason"
                name="reason"
                type="text"
                maxLength={300}
                placeholder="e.g. Updating illustrative terms"
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                className="w-full rounded-xl border border-[#dadce0] px-3.5 py-2 text-sm text-[#141416]"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                autoFocus
                onClick={closeActionDialog}
                className="rounded-full border border-[#e2e2ea] px-4 py-2 text-xs font-medium text-[#444746] hover:bg-[#f7f5fc]"
              >
                Keep Series
              </button>
              <button
                type="submit"
                disabled={actionBusy}
                className={`rounded-full px-5 py-2 text-xs font-medium text-white disabled:opacity-50 ${
                  pendingAction.type === "cancel"
                    ? "bg-[#c5221f] hover:bg-[#a51c19]"
                    : "bg-[#b06000] hover:bg-[#8e4d00]"
                }`}
              >
                {actionBusy
                  ? "Saving..."
                  : pendingAction.type === "cancel"
                    ? "Confirm Cancel"
                    : "Confirm Pause"}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </section>
  );
}
