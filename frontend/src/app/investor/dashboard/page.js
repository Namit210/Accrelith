"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import ProtectedRoute from "@/components/ProtectedRoute";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import {
  formatAssetType,
  formatCurrency,
  formatDate,
  formatUnits,
} from "@/lib/formatters";

const SEGMENT_COLORS = ["#6d4aff", "#f59e0b", "#10b981", "#3b82f6", "#8b5cf6"];

export default function InvestorDashboard() {
  const { user } = useAuth();
  const [overview, setOverview] = useState(null);
  const [loadingData, setLoadingData] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user || user.role !== "investor") return;
    let active = true;

    apiFetch("/investor/overview")
      .then((data) => {
        if (!active) return;
        setOverview(data);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || "Unable to load investor overview");
      })
      .finally(() => {
        if (active) setLoadingData(false);
      });

    return () => {
      active = false;
    };
  }, [user]);

  const positions = useMemo(() => overview?.positions ?? [], [overview]);
  const tokenHoldings = useMemo(() => overview?.tokenHoldings ?? [], [overview]);
  const servicingUpdates = useMemo(() => overview?.servicingUpdates ?? [], [overview]);
  const loanServicingSummaries = useMemo(
    () => overview?.loanServicingSummaries ?? [],
    [overview]
  );
  const totalAllocated = overview?.summary?.totalAllocated ?? 0;
  const totalSimulatedUnits = overview?.summary?.totalSimulatedUnits ?? 0;
  const activeSimulatedSeriesCount =
    overview?.summary?.activeSimulatedSeriesCount ?? 0;

  const weightedAvgAPY = useMemo(() => {
    if (positions.length === 0 || totalAllocated <= 0) return 0;
    const weightedSum = positions.reduce((sum, p) => {
      const apy = Number(p.deal?.targetAPY || 0);
      return sum + Number(p.amount || 0) * apy;
    }, 0);
    return (weightedSum / totalAllocated).toFixed(2);
  }, [positions, totalAllocated]);

  // Compute live Asset Mix for the Donut Ring
  const assetMix = useMemo(() => {
    if (positions.length === 0 || totalAllocated <= 0) return [];
    const byType = new Map();
    for (const pos of positions) {
      const type = pos.deal?.assetType || "other";
      byType.set(type, (byType.get(type) || 0) + Number(pos.amount || 0));
    }
    return Array.from(byType.entries()).map(([type, amount], idx) => ({
      type,
      label: formatAssetType(type),
      amount,
      pct: Math.round((amount / totalAllocated) * 100),
      color: SEGMENT_COLORS[idx % SEGMENT_COLORS.length],
    }));
  }, [positions, totalAllocated]);

  const donutGradient = useMemo(() => {
    if (assetMix.length === 0) return "conic-gradient(#ececf1 0 100%)";
    let cursor = 0;
    const stops = assetMix.map((item) => {
      const start = cursor;
      const share = (item.amount / totalAllocated) * 100;
      cursor += share;
      return `${item.color} ${start.toFixed(1)}% ${cursor.toFixed(1)}%`;
    });
    return `conic-gradient(${stops.join(", ")})`;
  }, [assetMix, totalAllocated]);

  // Top deals breakdown for bar widget
  const topDealBars = useMemo(() => {
    const byDeal = new Map();
    for (const pos of positions) {
      const code = pos.deal?.dealCode || "Deal";
      byDeal.set(code, (byDeal.get(code) || 0) + Number(pos.amount || 0));
    }
    return Array.from(byDeal.entries())
      .map(([code, amount]) => ({ code, amount }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 3);
  }, [positions]);

  return (
    <ProtectedRoute role="investor">
      <main className="flex-1 bg-[#faf9fd]">
        {/* Top Soft Lavender Header */}
        <section className="bg-[radial-gradient(ellipse_at_top,_#e7dcff_0%,_#f5f1ff_45%,_#faf9fd_90%)] px-6 pb-8 pt-10">
          <div className="mx-auto max-w-6xl space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <h1 className="text-3xl font-semibold text-[#141416]">
                    Good morning, {user?.name ?? "Investor"}!
                  </h1>
                  <span className="rounded-full bg-[#f2ecff] px-3 py-0.5 text-xs font-medium text-[#5e3bee]">
                    Simulated Demo
                  </span>
                </div>
                <p className="mt-1.5 text-sm text-[#5c5f66]">
                  {user?.email} • Private Credit & Real Estate Portfolio
                </p>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <Link
                  href="/data-room"
                  className="rounded-full border border-[#e2e2ea] bg-white px-5 py-2.5 text-sm font-medium text-[#141416] transition hover:bg-[#f7f5fc]"
                >
                  Data Rooms
                </Link>
                <Link
                  href="/marketplace"
                  className="rounded-full bg-[#141416] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#2a2a30]"
                >
                  + Explore Deals
                </Link>
              </div>
            </div>

            {overview?.notice && (
              <div
                role="note"
                className="rounded-2xl border border-[#e6e0f8] bg-white/80 px-4 py-3 text-xs text-[#5c5f66] sm:text-sm"
              >
                {overview.notice}
              </div>
            )}

            {error && (
              <p
                role="alert"
                className="rounded-2xl border border-[#f6aea9] bg-[#fce8e6] p-4 text-sm text-[#c5221f]"
              >
                {error}
              </p>
            )}

            {/* 3-Card Landing-Style Dashboard Row */}
            <section
              aria-label="Portfolio dashboard widgets"
              className="grid gap-5 md:grid-cols-3"
            >
              {/* 1. Purple Gradient Hero Card */}
              <div className="flex flex-col justify-between rounded-3xl bg-[linear-gradient(135deg,_#6d4aff_0%,_#4b29d6_100%)] p-6 text-white shadow-[0_18px_40px_rgba(98,60,234,0.22)]">
                <div className="flex items-center justify-between text-xs text-white/80">
                  <span>Simulated Balance</span>
                  <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-medium">
                    USD
                  </span>
                </div>

                <div className="my-6">
                  <p className="text-3xl font-semibold tracking-tight sm:text-4xl">
                    {formatCurrency(totalAllocated)}
                  </p>
                  <p className="mt-1.5 text-xs text-white/80">
                    Across {overview?.summary?.activePositions ?? 0} active deal
                    {overview?.summary?.activePositions === 1 ? "" : "s"} •{" "}
                    {overview?.summary?.totalInvestments ?? 0} allocation
                    {overview?.summary?.totalInvestments === 1 ? "" : "s"}
                  </p>
                  <p className="mt-1 text-xs font-medium text-white/95">
                    {formatUnits(totalSimulatedUnits)} simulated token unit
                    {totalSimulatedUnits === 1 ? "" : "s"} ({activeSimulatedSeriesCount} active series)
                  </p>
                </div>

                <div className="flex items-center justify-between border-t border-white/15 pt-4 text-xs">
                  <span className="text-white/80">Weighted Target APY</span>
                  <span className="rounded-full bg-white/20 px-2.5 py-0.5 font-semibold">
                    {weightedAvgAPY}%
                  </span>
                </div>
              </div>

              {/* 2. Allocation Velocity / Deal Breakdown Card */}
              <div className="flex flex-col justify-between rounded-3xl border border-[#ececf1] bg-white p-6 shadow-[0_8px_24px_rgba(20,20,22,0.04)]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#5c5f66]">
                    Deal Breakdown
                  </span>
                  <span className="rounded-full bg-[#e8f6ee] px-2.5 py-0.5 text-[11px] font-medium text-[#16794c]">
                    {overview?.summary?.openMarketplaceDeals ?? 0} Open Deals
                  </span>
                </div>

                {topDealBars.length === 0 ? (
                  <div className="my-6">
                    <p className="text-2xl font-semibold text-[#141416]">$0</p>
                    <p className="mt-1 text-xs text-[#757882]">
                      Simulate an allocation on any open deal to see your deal breakdown.
                    </p>
                  </div>
                ) : (
                  <div className="my-5 space-y-3">
                    {topDealBars.map((bar, idx) => {
                      const pct = Math.max(
                        8,
                        Math.round((bar.amount / Math.max(1, totalAllocated)) * 100)
                      );
                      return (
                        <div key={bar.code}>
                          <div className="flex justify-between text-xs">
                            <span className="font-mono font-medium text-[#141416]">
                              {bar.code}
                            </span>
                            <span className="font-medium text-[#5c5f66]">
                              {formatCurrency(bar.amount)}
                            </span>
                          </div>
                          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#f2ecff]">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${pct}%`,
                                backgroundColor:
                                  idx === 0
                                    ? "#6d4aff"
                                    : idx === 1
                                      ? "#9f87ff"
                                      : "#c9bcff",
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="flex items-center justify-between border-t border-[#f0f0f4] pt-3 text-xs text-[#5c5f66]">
                  <span>Marketplace status</span>
                  <Link
                    href="/marketplace"
                    className="font-medium text-[#5e3bee] hover:underline"
                  >
                    Browse opportunities →
                  </Link>
                </div>
              </div>

              {/* 3. Asset Mix Donut Ring Card */}
              <div className="flex flex-col items-center justify-between rounded-3xl border border-[#ececf1] bg-white p-6 shadow-[0_8px_24px_rgba(20,20,22,0.04)]">
                <div className="flex w-full items-center justify-between">
                  <span className="text-xs font-medium text-[#5c5f66]">
                    Asset Mix
                  </span>
                  <span className="text-[11px] text-[#757882]">
                    {assetMix.length} categor{assetMix.length === 1 ? "y" : "ies"}
                  </span>
                </div>

                <div
                  className="relative my-3 flex h-32 w-32 items-center justify-center rounded-full"
                  style={{ background: donutGradient }}
                >
                  <div className="flex h-22 w-22 flex-col items-center justify-center rounded-full bg-white">
                    <span className="text-sm font-semibold text-[#141416]">
                      {overview?.summary?.activePositions ?? 0} Deals
                    </span>
                    <span className="text-[10px] text-[#757882]">Simulated</span>
                  </div>
                </div>

                {assetMix.length === 0 ? (
                  <p className="text-xs text-[#757882]">No allocations recorded yet</p>
                ) : (
                  <div className="flex flex-wrap justify-center gap-3 text-[11px] text-[#5c5f66]">
                    {assetMix.map((item) => (
                      <span key={item.type} className="flex items-center gap-1.5">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        {item.label} ({item.pct}%)
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        </section>

        {/* Simulated Demo Token Series & Unit Balances */}
        <section className="mx-auto max-w-6xl px-6 pb-6 pt-4">
          <div className="rounded-3xl border border-[#ececf1] bg-white p-6 shadow-[0_8px_24px_rgba(20,20,22,0.03)]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold text-[#141416]">
                    Demo Token Series &amp; Unit Balances
                  </h2>
                  <span className="rounded-full bg-[#fef7e0] px-2.5 py-0.5 text-[11px] font-medium text-[#b06000]">
                    Simulation Only — Not a Live Offer
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#5c5f66]">
                  Illustrative unit balances derived from your simulated allocations on deals with confirmed demo token series.
                </p>
              </div>
              <span className="text-xs text-[#757882]">
                {tokenHoldings.length} series
              </span>
            </div>

            {loadingData ? (
              <p className="mt-5 text-sm text-[#5c5f66]">Loading unit balances...</p>
            ) : tokenHoldings.length === 0 ? (
              <div className="mt-5 rounded-2xl bg-[#faf9fd] p-6 text-center">
                <p className="text-sm font-medium text-[#141416]">
                  No confirmed demo token series balances yet
                </p>
                <p className="mx-auto mt-1 max-w-lg text-xs text-[#5c5f66]">
                  When an administrator confirms a demo token series on a deal where you hold a simulated allocation, your unit balance will appear here.
                </p>
              </div>
            ) : (
              <div
                tabIndex={0}
                role="region"
                aria-labelledby="token-holdings-caption"
                className="mt-5 overflow-x-auto"
              >
                <table className="min-w-full border-collapse text-left text-sm">
                  <caption id="token-holdings-caption" className="visually-hidden">
                    Simulated demo token series allocations and unit balances
                  </caption>
                  <thead>
                    <tr className="border-b border-[#ececf1] text-xs font-medium text-[#757882]">
                      <th scope="col" className="py-3 pr-4">Deal &amp; Series</th>
                      <th scope="col" className="py-3 pr-4">Simulation Status</th>
                      <th scope="col" className="py-3 pr-4">Simulated Allocation</th>
                      <th scope="col" className="py-3 pr-4">Unit Denomination</th>
                      <th scope="col" className="py-3 pr-4">Simulated Unit Balance</th>
                      <th scope="col" className="py-3">Links</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f2f2f6]">
                    {tokenHoldings.map((holding) => {
                      const series = holding.tokenSeries;
                      const isPaused = series.status === "paused";
                      return (
                        <tr key={series._id} className="hover:bg-[#faf9fd]">
                          <th scope="row" className="py-4 pr-4 font-medium text-[#141416]">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-xs text-[#5e3bee]">
                                {holding.deal.dealCode}
                              </span>
                              <span className="rounded-full bg-[#f2ecff] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#4b29d6]">
                                {series.symbol}
                              </span>
                            </div>
                            <p className="mt-0.5">{holding.deal.title}</p>
                            <p className="text-[11px] font-normal text-[#757882]">
                              {series.seriesCode} • v{series.dealVersion}
                            </p>
                          </th>
                          <td className="py-4 pr-4">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                isPaused
                                  ? "bg-[#fff4e5] text-[#9a4b00]"
                                  : "bg-[#e8f6ee] text-[#16794c]"
                              }`}
                            >
                              {isPaused ? "Paused Simulation" : "Active Simulation"}
                            </span>
                            <p className="mt-1 text-[11px] text-[#757882]">
                              Not a live offer
                            </p>
                          </td>
                          <td className="py-4 pr-4 font-semibold text-[#141416]">
                            {formatCurrency(holding.totalAllocatedAmount)}
                            <p className="text-[11px] font-normal text-[#757882]">
                              {holding.allocationCount} allocation
                              {holding.allocationCount === 1 ? "" : "s"}
                            </p>
                          </td>
                          <td className="py-4 pr-4 text-[#5c5f66]">
                            ${Number(series.unitDenomination).toLocaleString()} / unit
                          </td>
                          <td className="py-4 pr-4">
                            <p className="font-semibold text-[#4b29d6]">
                              {formatUnits(holding.unitBalance)} units
                            </p>
                            <p className="text-[11px] text-[#757882]">
                              of {formatUnits(series.unitCount)} total ({holding.ownershipPercent}%)
                            </p>
                          </td>
                          <td className="py-4">
                            <div className="flex gap-3">
                              <Link
                                href={`/marketplace/${holding.deal._id}`}
                                className="text-xs font-medium text-[#5e3bee] hover:underline"
                              >
                                Details
                              </Link>
                              <Link
                                href={`/marketplace/${holding.deal._id}/data-room`}
                                className="text-xs font-medium text-[#5c5f66] hover:underline"
                              >
                                Data Room
                              </Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        {/* Investor Loan Servicing Updates */}
        <section className="mx-auto max-w-6xl px-6 pb-6 pt-2">
          <div className="rounded-3xl border border-[#ececf1] bg-white p-6 shadow-[0_8px_24px_rgba(20,20,22,0.03)]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-[#141416]">
                  Investor Loan Updates
                </h2>
                <p className="mt-0.5 text-xs text-[#5c5f66]">
                  Ongoing post-funding servicing updates, reviewed report summaries, and risk notifications for your held loans.
                </p>
              </div>
              <span className="text-xs text-[#757882]">
                {loanServicingSummaries.length} serviced loan
                {loanServicingSummaries.length === 1 ? "" : "s"}
              </span>
            </div>

            {loadingData ? (
              <p className="mt-4 text-sm text-[#5c5f66]">Loading loan updates...</p>
            ) : servicingUpdates.length === 0 ? (
              <div className="mt-4 rounded-2xl bg-[#faf9fd] p-6 text-center">
                <p className="text-sm font-medium text-[#141416]">
                  No servicing updates published yet
                </p>
                <p className="mx-auto mt-1 max-w-lg text-xs text-[#5c5f66]">
                  Once a loan you hold enters active post-funding servicing, monitoring updates, collateral changes, and report summaries will appear here automatically.
                </p>
              </div>
            ) : (
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                {servicingUpdates.slice(0, 6).map((upd) => {
                  const badgeStyle =
                    upd.statusBadge === "attention_required"
                      ? "bg-[#fef7e0] text-[#b06000]"
                      : upd.statusBadge === "critical"
                        ? "bg-[#fce8e6] text-[#c5221f]"
                        : upd.statusBadge === "recovery"
                          ? "bg-[#fff0e6] text-[#9a4b00]"
                          : upd.statusBadge === "on_track"
                            ? "bg-[#e8f6ee] text-[#16794c]"
                            : "bg-[#f2ecff] text-[#4b29d6]";
                  const badgeText =
                    upd.statusBadge === "attention_required"
                      ? "Attention required"
                      : upd.statusBadge === "critical"
                        ? "Action required"
                        : upd.statusBadge === "recovery"
                          ? "Recovery update"
                          : upd.statusBadge === "on_track"
                            ? "On track"
                            : "Servicing update";

                  return (
                    <article
                      key={upd._id}
                      className="flex flex-col justify-between rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-5"
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${badgeStyle}`}
                          >
                            {badgeText}
                          </span>
                          <span className="font-mono text-xs font-medium text-[#4b29d6]">
                            Loan ID: {upd.loanId}
                          </span>
                        </div>
                        <h3 className="mt-2.5 text-base font-semibold text-[#141416]">
                          {upd.dealName}
                        </h3>
                        <p className="mt-2 text-[11px] font-semibold uppercase tracking-wide text-[#757882]">
                          {upd.title || "Latest servicing update"}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-[#141416]">
                          {upd.summary}
                        </p>

                        {upd.actionsTaken?.length > 0 && (
                          <div className="mt-3">
                            <p className="text-[11px] font-semibold text-[#5c5f66]">
                              Actions taken
                            </p>
                            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-[#5c5f66]">
                              {upd.actionsTaken.map((act, idx) => (
                                <li key={idx}>{act}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#e8e8ef] pt-3 text-[11px] text-[#757882]">
                        <span>
                          Next update:{" "}
                          <span className="font-medium text-[#141416]">
                            {upd.nextUpdate || "Next scheduled review"}
                          </span>
                        </span>
                        <span>{formatDate(upd.publishedAt)}</span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Holdings Table Section */}
        <section className="mx-auto max-w-6xl px-6 pb-14 pt-2">
          <div className="rounded-3xl border border-[#ececf1] bg-white p-6 shadow-[0_8px_24px_rgba(20,20,22,0.03)]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-[#141416]">
                My Simulated Allocations
              </h2>
              <span className="text-xs text-[#757882]">
                {positions.length} record{positions.length === 1 ? "" : "s"}
              </span>
            </div>

            {loadingData ? (
              <p className="mt-5 text-sm text-[#5c5f66]">Loading holdings...</p>
            ) : positions.length === 0 ? (
              <div className="mt-5 rounded-2xl bg-[#faf9fd] p-8 text-center">
                <h3 className="font-medium text-[#141416]">
                  No simulated allocations yet
                </h3>
                <p className="mx-auto mt-2 max-w-md text-sm text-[#5c5f66]">
                  Open any deal in the Marketplace and submit a simulated demo
                  allocation to see it tracked here.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  <Link
                    href="/marketplace"
                    className="rounded-full bg-[#141416] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#2a2a30]"
                  >
                    Browse Marketplace
                  </Link>
                  <Link
                    href="/data-room"
                    className="rounded-full border border-[#e2e2ea] bg-white px-5 py-2.5 text-sm font-medium text-[#141416] hover:bg-[#f7f5fc]"
                  >
                    Open Data Rooms
                  </Link>
                </div>
              </div>
            ) : (
              <div
                tabIndex={0}
                role="region"
                aria-labelledby="holdings-table-caption"
                className="mt-5 overflow-x-auto"
              >
                <table className="min-w-full border-collapse text-left text-sm">
                  <caption id="holdings-table-caption" className="visually-hidden">
                    Simulated investor allocation ledger
                  </caption>
                  <thead>
                    <tr className="border-b border-[#ececf1] text-xs font-medium text-[#757882]">
                      <th scope="col" className="py-3 pr-4">Deal</th>
                      <th scope="col" className="py-3 pr-4">Asset Class</th>
                      <th scope="col" className="py-3 pr-4">Simulated Amount</th>
                      <th scope="col" className="py-3 pr-4">Simulated Units</th>
                      <th scope="col" className="py-3 pr-4">Target APY</th>
                      <th scope="col" className="py-3 pr-4">Status</th>
                      <th scope="col" className="py-3 pr-4">Date</th>
                      <th scope="col" className="py-3">Links</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f2f2f6]">
                    {positions.map((pos) => (
                      <tr key={pos._id} className="hover:bg-[#faf9fd]">
                        <th scope="row" className="py-4 pr-4 font-medium text-[#141416]">
                          {pos.deal ? (
                            <div>
                              <span className="font-mono text-xs text-[#5e3bee]">
                                {pos.deal.dealCode}
                              </span>
                              <p>{pos.deal.title}</p>
                            </div>
                          ) : (
                            "Archived Deal"
                          )}
                        </th>
                        <td className="py-4 pr-4 text-[#5c5f66]">
                          {pos.deal ? formatAssetType(pos.deal.assetType) : "—"}
                        </td>
                        <td className="py-4 pr-4 font-semibold text-[#141416]">
                          {formatCurrency(pos.amount)}
                          <span className="ml-2 rounded-full bg-[#f2ecff] px-2 py-0.5 text-[10px] font-medium text-[#5e3bee]">
                            Simulated
                          </span>
                        </td>
                        <td className="py-4 pr-4 text-xs text-[#4b29d6]">
                          {pos.simulatedUnits !== null && pos.simulatedUnits !== undefined ? (
                            <div>
                              <span className="font-semibold">
                                {formatUnits(pos.simulatedUnits)} units
                              </span>
                              {pos.tokenSeries && (
                                <p className="text-[11px] text-[#757882]">
                                  {pos.tokenSeries.symbol} •{" "}
                                  {pos.tokenSeries.status === "paused"
                                    ? "Paused"
                                    : "Sim"}
                                </p>
                              )}
                            </div>
                          ) : (
                            <span className="text-[#757882]">—</span>
                          )}
                        </td>
                        <td className="py-4 pr-4 font-medium text-[#16794c]">
                          {pos.deal ? `${pos.deal.targetAPY}%` : "—"}
                        </td>
                        <td className="py-4 pr-4 capitalize text-[#5c5f66]">
                          {pos.deal?.status || "—"}
                        </td>
                        <td className="py-4 pr-4 text-[#757882]">
                          {formatDate(pos.createdAt)}
                        </td>
                        <td className="py-4">
                          {pos.deal && (
                            <div className="flex gap-3">
                              <Link
                                href={`/marketplace/${pos.deal._id}`}
                                className="text-xs font-medium text-[#5e3bee] hover:underline"
                              >
                                Details
                              </Link>
                              <Link
                                href={`/marketplace/${pos.deal._id}/data-room`}
                                className="text-xs font-medium text-[#5c5f66] hover:underline"
                              >
                                Data Room
                              </Link>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      </main>
    </ProtectedRoute>
  );
}
