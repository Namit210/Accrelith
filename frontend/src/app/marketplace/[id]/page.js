"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  FolderOpen,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import RazorpayCheckoutModal from "@/components/payments/RazorpayCheckoutModal";
import { StatusPill } from "@/components/dashboard/DashboardPrimitives";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import {
  downloadTransactionReceipt,
  formatMoneyByCurrency,
  openLiveRazorpayCheckout,
} from "@/lib/razorpay";
import {
  calculateFundingProgress,
  formatAssetType,
  formatCurrency,
  formatUnits,
} from "@/lib/formatters";

function DealDetailsContent() {
  const { id } = useParams();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const toast = useToast();

  const rawReturnTo = searchParams.get("returnTo");
  const backHref =
    rawReturnTo && rawReturnTo.startsWith("/marketplace")
      ? rawReturnTo
      : "/marketplace";

  const [deal, setDeal] = useState(null);
  const [paymentConfig, setPaymentConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [errorStatus, setErrorStatus] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);

  // Investment widget state
  const [investAmount, setInvestAmount] = useState("");
  const [investNote, setInvestNote] = useState("");
  const [checkoutCurrency, setCheckoutCurrency] = useState("INR");
  const [investing, setInvesting] = useState(false);
  const [startingRazorpay, setStartingRazorpay] = useState(false);
  const [sandboxOrder, setSandboxOrder] = useState(null);
  const [verifyingPayment, setVerifyingPayment] = useState(false);
  const [lastReceiptTx, setLastReceiptTx] = useState(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    Promise.all([
      apiFetch(`/deals/${id}`),
      apiFetch("/payments/config").catch(() => null),
    ])
      .then(([data, cfg]) => {
        if (!active) return;
        setDeal(data.deal);
        const unitDenom = Number(data.deal?.tokenSeries?.unitDenomination || 0);
        const minInv = Number(data.deal?.minimumInvestment || 100);
        const defaultAmt =
          unitDenom > 0 ? Math.ceil(minInv / unitDenom) * unitDenom : minInv;
        setInvestAmount(String(defaultAmt));
        if (cfg) {
          setPaymentConfig(cfg);
          setCheckoutCurrency(cfg.currency || "INR");
        }
        setError("");
        setErrorStatus(0);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || "Unable to load deal details");
        setErrorStatus(err.status || 500);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, reloadKey]);

  async function handleRazorpayInvest() {
    if (!deal) return;
    setStartingRazorpay(true);
    setLastReceiptTx(null);

    try {
      const res = await apiFetch("/payments/razorpay/order", {
        method: "POST",
        body: JSON.stringify({
          type: "investment",
          dealId: deal._id,
          amount: Number(investAmount),
          currency: checkoutCurrency,
          note: investNote,
        }),
      });

      const order = res.order;
      if (order.isLive) {
        await openLiveRazorpayCheckout({
          order,
          onSuccess: async (rzpResp) => {
            try {
              const verifyRes = await apiFetch("/payments/razorpay/verify", {
                method: "POST",
                body: JSON.stringify({
                  razorpay_order_id: rzpResp.razorpay_order_id,
                  razorpay_payment_id: rzpResp.razorpay_payment_id,
                  razorpay_signature: rzpResp.razorpay_signature,
                }),
              });
              applyVerifiedInvestment(verifyRes);
            } catch (err) {
              toast.error(err.message || "Payment verification failed", { title: "Verification failed" });
            }
          },
          onFailure: async (reason) => {
            await apiFetch("/payments/razorpay/failure", {
              method: "POST",
              body: JSON.stringify({ razorpay_order_id: order.orderId, reason }),
            }).catch(() => {});
            toast.error(reason, { title: "Payment failed" });
          },
          onDismiss: () => {
            toast.warning("Razorpay checkout closed before completion.", { title: "Checkout cancelled" });
          },
        });
      } else {
        setSandboxOrder(order);
      }
    } catch (err) {
      toast.error(err.message || "Could not create Razorpay order", { title: "Order error" });
    } finally {
      setStartingRazorpay(false);
    }
  }

  function applyVerifiedInvestment(verifyRes) {
    if (verifyRes.deal) {
      setDeal((prev) =>
        prev
          ? {
              ...prev,
              fundedAmount: verifyRes.deal.fundedAmount,
              status: verifyRes.deal.status,
            }
          : prev
      );
    }
    setInvestNote("");
    setLastReceiptTx(verifyRes.transaction || null);
    const unitsText =
      verifyRes.simulatedUnits !== null && verifyRes.simulatedUnits !== undefined
        ? ` (≈ ${formatUnits(verifyRes.simulatedUnits)} ${verifyRes.tokenSeries?.symbol || "units"})`
        : "";
    toast.success(
      `${formatCurrency(verifyRes.transaction?.dealAmount || 0)} allocated${unitsText}. Receipt ${verifyRes.transaction?.receipt || ""}.`,
      { title: "Payment verified!" }
    );
  }

  async function handleSandboxConfirm(method) {
    if (!sandboxOrder) return;
    setVerifyingPayment(true);
    try {
      const verifyRes = await apiFetch("/payments/razorpay/verify", {
        method: "POST",
        body: JSON.stringify({
          razorpay_order_id: sandboxOrder.orderId,
          sandboxConfirm: true,
          method,
        }),
      });
      setSandboxOrder(null);
      applyVerifiedInvestment(verifyRes);
    } catch (err) {
      toast.error(err.message || "Payment verification failed", { title: "Verification failed" });
    } finally {
      setVerifyingPayment(false);
    }
  }

  async function handleSandboxFailure(reason) {
    if (!sandboxOrder) return;
    setVerifyingPayment(true);
    try {
      await apiFetch("/payments/razorpay/failure", {
        method: "POST",
        body: JSON.stringify({ razorpay_order_id: sandboxOrder.orderId, reason }),
      });
      setSandboxOrder(null);
      toast.error(reason, { title: "Checkout declined" });
    } finally {
      setVerifyingPayment(false);
    }
  }

  async function handleSimulateInvest(e) {
    e.preventDefault();
    if (!deal) return;

    setInvesting(true);
    setLastReceiptTx(null);

    try {
      const res = await apiFetch("/investor/investments", {
        method: "POST",
        body: JSON.stringify({
          dealId: deal._id,
          amount: Number(investAmount),
          note: investNote,
        }),
      });
      setDeal((prev) =>
        prev
          ? {
              ...prev,
              fundedAmount: res.deal.fundedAmount,
              status: res.deal.status,
            }
          : prev
      );
      setInvestNote("");
      const unitsText =
        res.simulatedUnits !== null && res.simulatedUnits !== undefined
          ? ` (≈ ${formatUnits(res.simulatedUnits)} simulated units)`
          : "";
      toast.success(
        `Simulated allocation of ${formatCurrency(res.investment.amount)}${unitsText} recorded.`,
        { title: "Allocation recorded" }
      );
    } catch (err) {
      toast.error(err.message || "Simulated allocation failed", { title: "Allocation failed" });
    } finally {
      setInvesting(false);
    }
  }

  if (loading) {
    return (
      <main className="flex-1 bg-[var(--bg-canvas)] px-6 py-10">
        <div className="mx-auto max-w-5xl space-y-6">
          <p role="status" className="text-sm text-[var(--ink-muted)]">Loading deal details...</p>
          <div className="dash-card h-96 animate-pulse" />
        </div>
      </main>
    );
  }

  if (error || !deal) {
    return (
      <main className="flex-1 bg-[var(--bg-canvas)] px-6 py-10">
        <div className="dash-card mx-auto max-w-3xl p-8">
          <h1 className="text-2xl font-bold text-[var(--ink-primary)]">Deal Not Found</h1>
          <p role="alert" className="mt-3 text-sm text-[var(--accent-negative-text)]">
            {error || "The requested deal could not be found."}
          </p>
          <div className="mt-6 flex gap-3">
            <Link href={backHref} className="btn-m3-primary px-5 py-2.5 text-sm">
              Back to Marketplace
            </Link>
            {(errorStatus === 0 || errorStatus >= 500) && (
              <button type="button" onClick={() => setReloadKey((k) => k + 1)} className="btn-m3-outlined px-5 py-2.5 text-sm">
                Retry
              </button>
            )}
          </div>
        </div>
      </main>
    );
  }

  const progress = calculateFundingProgress(deal.fundedAmount, deal.targetAmount);
  const remainingCapacity = Math.max(0, deal.targetAmount - deal.fundedAmount);
  const usdToInr = paymentConfig?.usdToInrRate || 84;
  const previewChargeAmount =
    checkoutCurrency === "INR" ? Number(investAmount || 0) * usdToInr : Number(investAmount || 0);

  return (
    <main className="flex-1 bg-[var(--bg-canvas)] px-4 py-6 text-[var(--ink-primary)] sm:px-6 sm:py-10">
      <div className="mx-auto max-w-5xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href={backHref} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent-positive-text)] hover:underline">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Marketplace
          </Link>

          <Link href={`/marketplace/${deal._id}/data-room`} className="btn-m3-outlined px-4 py-2 text-xs font-semibold">
            <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
            Open Data Room
          </Link>
        </div>

        <article className="dash-card p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-sm font-semibold text-[var(--accent-positive-text)]">
                {deal.dealCode}
              </span>
              <StatusPill tone="blue">{formatAssetType(deal.assetType)}</StatusPill>
            </div>
            <StatusPill tone={deal.status === "open" ? "green" : "neutral"} className="capitalize">
              {deal.status}
            </StatusPill>
          </div>

          <h1 className="mt-4 text-2xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-3xl">{deal.title}</h1>
          <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">{deal.location} · {deal.borrowerName}</p>
          <p className="mt-5 leading-7 text-[var(--ink-secondary)]">{deal.description}</p>

          {/* Terms Grid */}
          <section aria-label="Deal financial terms" className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-3xl bg-[var(--nav-active-bg)] p-5 text-[var(--nav-active-ink)]">
              <p className="text-xs font-medium opacity-75">Target APY (Illustrative)</p>
              <p className="mt-2 text-3xl font-bold tabular-nums">{deal.targetAPY}%</p>
              <p className="mt-1 text-xs opacity-70">Annualized stated target</p>
            </div>

            <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-5">
              <p className="text-xs font-medium text-[var(--ink-muted)]">Loan Term</p>
              <p className="mt-2 text-2xl font-bold text-[var(--ink-primary)]">{deal.durationMonths} mo</p>
            </div>

            <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-5">
              <p className="text-xs font-medium text-[var(--ink-muted)]">Minimum Ticket</p>
              <p className="mt-2 text-2xl font-bold tabular-nums text-[var(--ink-primary)]">
                {formatCurrency(deal.minimumInvestment)}
              </p>
            </div>

            <div className="rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-5">
              <p className="text-xs font-medium text-[#757882]">Loan-to-Value (LTV)</p>
              <p className="mt-2 text-2xl font-semibold tabular-nums text-[#141416]">{deal.LTV}%</p>
            </div>

            <div className="rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-5">
              <p className="text-xs font-medium text-[#757882]">Target Raise</p>
              <p className="mt-2 text-2xl font-semibold tabular-nums text-[#141416]">
                {formatCurrency(deal.targetAmount)}
              </p>
            </div>

            <div className="rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-5">
              <p className="text-xs font-medium text-[#757882]">Funded So Far</p>
              <p className="mt-2 text-2xl font-semibold tabular-nums text-[#4b29d6]">
                {formatCurrency(deal.fundedAmount)}
              </p>
            </div>
          </section>

          {/* Funding Bar */}
          <section className="mt-8">
            <div className="flex justify-between text-sm">
              <h2 className="font-semibold text-[#141416]">Funding Progress</h2>
              <span className="font-semibold tabular-nums text-[#4b29d6]">{progress.toFixed(0)}%</span>
            </div>
            <div className="mt-2.5 h-3 overflow-hidden rounded-full bg-[#efeafd]">
              <div
                className="progress-shine h-full rounded-full bg-[linear-gradient(90deg,_#5e3bee_0%,_#8b6dff_100%)]"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="mt-2 flex justify-between text-xs text-[#757882] tabular-nums">
              <span>{formatCurrency(deal.fundedAmount)} funded</span>
              <span>{formatCurrency(remainingCapacity)} remaining</span>
            </div>
          </section>

          {/* Investment Checkout Panel (Razorpay + Simulated) */}
          <section className="mt-8 rounded-2xl border border-[#d8ccff] bg-[linear-gradient(135deg,_#f7f4ff_0%,_#ffffff_100%)] p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[#5e3bee]" aria-hidden="true" />
                <h2 className="text-lg font-semibold text-[#141416]">
                  Invest in {deal.dealCode}
                </h2>
              </div>
              <StatusPill tone={paymentConfig?.isLive ? "green" : "bronze"}>
                {paymentConfig?.isLive ? "Razorpay Live" : "Razorpay Sandbox Ready"}
              </StatusPill>
            </div>

            {deal.status !== "open" || remainingCapacity <= 0 ? (
              <p className="mt-3 text-sm text-[#5c5f66]">
                This deal is <strong>{deal.status}</strong> and is not accepting new allocations.
              </p>
            ) : !user ? (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                <p className="text-sm text-[#5c5f66]">
                  Sign in as an Investor to fund via Razorpay or run a simulated demo allocation.
                </p>
                <Link href="/login" className="btn-m3-primary px-5 py-2.5 text-sm font-semibold">
                  Sign In as Investor
                </Link>
              </div>
            ) : user.role !== "investor" ? (
              <p className="mt-3 text-sm text-[#5c5f66]">
                Signed in as <strong>{user.role}</strong>. Switch to an <strong>Investor</strong> account to invest.
              </p>
            ) : (() => {
              const activeSeries =
                deal.tokenSeries?.status === "active" ? deal.tokenSeries : null;
              const unitDenom = activeSeries ? Number(activeSeries.unitDenomination) : 0;
              const parsedAmount = Number(investAmount);
              const rawUnits = unitDenom > 0 && parsedAmount > 0 ? parsedAmount / unitDenom : 0;
              const isWholeTokenSelection =
                !activeSeries ||
                (parsedAmount > 0 && Math.abs(rawUnits - Math.round(rawUnits)) < 1e-6);
              const roundedUnits = Math.max(1, Math.round(rawUnits || 1));
              const roundedAmount =
                unitDenom > 0
                  ? Math.min(
                      remainingCapacity,
                      Math.max(
                        Math.ceil(deal.minimumInvestment / unitDenom) * unitDenom,
                        roundedUnits * unitDenom
                      )
                    )
                  : parsedAmount;
              const maxWholeAmount =
                unitDenom > 0 ? Math.floor(remainingCapacity / unitDenom) * unitDenom : remainingCapacity;
              const presetValues = [
                unitDenom > 0 ? Math.ceil(deal.minimumInvestment / unitDenom) * unitDenom : deal.minimumInvestment,
                unitDenom > 0 ? Math.floor(Math.min(5000, maxWholeAmount) / unitDenom) * unitDenom : Math.min(5000, remainingCapacity),
                unitDenom > 0 ? Math.floor(Math.min(25000, maxWholeAmount) / unitDenom) * unitDenom : Math.min(25000, remainingCapacity),
              ].filter((v, idx, arr) => v >= deal.minimumInvestment && v <= remainingCapacity && arr.indexOf(v) === idx);

              return (
              <form onSubmit={handleSimulateInvest} className="mt-5 space-y-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label htmlFor="invest-amount" className="mb-1.5 block text-xs font-medium text-[#5c5f66]">
                      Allocation Amount (USD{unitDenom > 0 ? ` · multiples of $${unitDenom.toLocaleString()}` : ""})
                    </label>
                    <input
                      id="invest-amount"
                      type="number"
                      min={deal.minimumInvestment}
                      max={remainingCapacity}
                      step={unitDenom > 0 ? unitDenom : 1}
                      required
                      value={investAmount}
                      onChange={(e) => setInvestAmount(e.target.value)}
                      className="w-full rounded-xl border border-[#e2e2ea] bg-white px-3.5 py-2.5 text-sm tabular-nums text-[#141416] focus:border-[#5e3bee]"
                    />
                  </div>
                  <div>
                    <label htmlFor="invest-currency" className="mb-1.5 block text-xs font-medium text-[#5c5f66]">
                      Razorpay Currency
                    </label>
                    <select
                      id="invest-currency"
                      value={checkoutCurrency}
                      onChange={(e) => setCheckoutCurrency(e.target.value)}
                      className="w-full rounded-xl border border-[#e2e2ea] bg-white px-3.5 py-2.5 text-sm text-[#141416]"
                    >
                      <option value="INR">INR (₹) — {formatMoneyByCurrency(previewChargeAmount, "INR")}</option>
                      <option value="USD">USD ($) — {formatMoneyByCurrency(Number(investAmount || 0), "USD")}</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="invest-note" className="mb-1.5 block text-xs font-medium text-[#5c5f66]">
                      Optional Note
                    </label>
                    <input
                      id="invest-note"
                      type="text"
                      maxLength={200}
                      value={investNote}
                      onChange={(e) => setInvestNote(e.target.value)}
                      placeholder="Portfolio note"
                      className="w-full rounded-xl border border-[#e2e2ea] bg-white px-3.5 py-2.5 text-sm text-[#141416]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5c5f66]">
                  <div className="flex flex-wrap gap-1.5">
                    {presetValues.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setInvestAmount(String(preset))}
                        className="btn-m3-outlined px-3 py-1 text-xs"
                      >
                        {formatCurrency(preset)}
                        {unitDenom > 0 ? ` (${Math.round(preset / unitDenom)} tok)` : ""}
                      </button>
                    ))}
                  </div>
                  {activeSeries && parsedAmount > 0 && isWholeTokenSelection && (
                    <span className="font-semibold text-[#4b29d6]">
                      = {Math.round(rawUnits)} {activeSeries.symbol} token{Math.round(rawUnits) === 1 ? "" : "s"} @ ${unitDenom.toLocaleString()}/token
                    </span>
                  )}
                </div>

                {activeSeries && parsedAmount > 0 && !isWholeTokenSelection && (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#f6aea9] bg-[#fce8e6] px-4 py-3 text-xs text-[#c5221f]"
                  >
                    <span>
                      <strong>Whole tokens only:</strong> At ${unitDenom.toLocaleString()} per{" "}
                      {activeSeries.symbol}, {formatCurrency(parsedAmount)} equals{" "}
                      {formatUnits(rawUnits)} fractional tokens. Choose an exact multiple of $
                      {unitDenom.toLocaleString()}.
                    </span>
                    <button
                      type="button"
                      onClick={() => setInvestAmount(String(roundedAmount))}
                      className="rounded-full bg-[#c5221f] px-3 py-1 font-semibold text-white hover:bg-[#a51c19]"
                    >
                      Set to {formatCurrency(roundedAmount)} ({Math.round(roundedAmount / unitDenom)} tok)
                    </button>
                  </div>
                )}

                {lastReceiptTx && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#d8ccff] bg-[#f2ecff] px-3.5 py-2.5 text-xs text-[#4b29d6]">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      Receipt ready: <code className="font-mono font-semibold">{lastReceiptTx.receipt}</code>
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => downloadTransactionReceipt(lastReceiptTx)}
                        className="btn-m3-outlined px-3 py-1 text-xs"
                      >
                        Download Receipt
                      </button>
                      <Link href="/investor/dashboard" className="font-semibold underline">
                        Portfolio →
                      </Link>
                    </div>
                  </div>
                )}

                {!activeSeries && (
                  <div
                    role="status"
                    className="rounded-xl border border-[#fde293] bg-[#fef7e0] px-4 py-3 text-sm text-[#8a4b00]"
                  >
                    <strong>Token Series Required:</strong>{" "}
                    {deal.tokenSeries?.status === "paused"
                      ? "This deal's Token Series is currently paused. Investing is temporarily unavailable."
                      : "This deal does not have an active Token Series yet. Investing will open once an administrator confirms the Token Series."}
                  </div>
                )}

                <div className="flex flex-col gap-2.5 pt-1 sm:flex-row sm:flex-wrap sm:gap-3">
                  <button
                    type="button"
                    disabled={startingRazorpay || investing || !activeSeries || !isWholeTokenSelection}
                    onClick={handleRazorpayInvest}
                    className="btn-m3-razorpay w-full px-6 py-2.5 text-sm font-semibold sm:w-auto disabled:opacity-50"
                  >
                    <CreditCard className="h-4 w-4" aria-hidden="true" />
                    {startingRazorpay
                      ? "Creating order..."
                      : `Pay ${formatMoneyByCurrency(previewChargeAmount, checkoutCurrency)} with Razorpay`}
                  </button>

                  <button
                    type="submit"
                    disabled={investing || startingRazorpay || !activeSeries || !isWholeTokenSelection}
                    className="btn-m3-tonal w-full px-5 py-2.5 text-sm sm:w-auto disabled:opacity-50"
                  >
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    {investing ? "Recording..." : "Simulate (No Checkout)"}
                  </button>
                </div>
              </form>
              );
            })()}
          </section>

          {deal.tokenSeries && (
            <section className="mt-8 rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-xs font-semibold text-[#5e3bee]">
                    {deal.tokenSeries.symbol}
                  </span>
                  <h2 className="text-base font-semibold text-[#141416]">
                    Demo Token Series — {deal.tokenSeries.seriesName}
                  </h2>
                </div>
                <StatusPill tone={deal.tokenSeries.contractAddress ? "green" : "bronze"}>
                  {deal.tokenSeries.contractAddress
                    ? `On-Chain ERC-3643 · ${deal.tokenSeries.chainNetwork || "EVM"}`
                    : "Simulation Only"}
                </StatusPill>
              </div>
              {deal.tokenSeries.contractAddress && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#ececf1] bg-white px-3.5 py-2.5 text-xs">
                  <span className="break-all font-mono text-[#4b29d6]">
                    Contract: {deal.tokenSeries.contractAddress}
                  </span>
                  {deal.tokenSeries.explorerBaseUrl && (
                    <a
                      href={`${deal.tokenSeries.explorerBaseUrl}/address/${deal.tokenSeries.contractAddress}`}
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold text-[#5e3bee] hover:underline"
                    >
                      Block Explorer →
                    </a>
                  )}
                </div>
              )}
              <dl className="mt-4 grid gap-3 sm:grid-cols-3 text-xs">
                <div className="rounded-xl bg-white p-3 border border-[#ececf1]">
                  <dt className="text-[#757882]">Illustrative Principal</dt>
                  <dd className="mt-1 text-base font-semibold text-[#141416]">
                    {formatCurrency(deal.tokenSeries.totalIllustrativePrincipal)}
                  </dd>
                </div>
                <div className="rounded-xl bg-white p-3 border border-[#ececf1]">
                  <dt className="text-[#757882]">Units</dt>
                  <dd className="mt-1 text-base font-semibold text-[#141416]">
                    {formatUnits(deal.tokenSeries.unitCount)}
                  </dd>
                </div>
                <div className="rounded-xl bg-white p-3 border border-[#ececf1]">
                  <dt className="text-[#757882]">Unit Denomination</dt>
                  <dd className="mt-1 text-base font-semibold text-[#4b29d6]">
                    ${Number(deal.tokenSeries.unitDenomination).toLocaleString()}
                  </dd>
                </div>
              </dl>
            </section>
          )}
        </article>
      </div>

      <RazorpayCheckoutModal
        open={Boolean(sandboxOrder)}
        order={sandboxOrder}
        busy={verifyingPayment}
        onClose={() => setSandboxOrder(null)}
        onConfirm={handleSandboxConfirm}
        onSimulateFailure={handleSandboxFailure}
      />
    </main>
  );
}

export default function DealDetailsPage() {
  return (
    <Suspense
      fallback={
        <main className="flex-1 bg-[#faf9fd] px-6 py-10 text-sm text-[#757882]">
          Loading deal details...
        </main>
      }
    >
      <DealDetailsContent />
    </Suspense>
  );
}
