"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  Compass,
  FolderOpen,
  Info,
  Layers,
  LayoutDashboard,
  Receipt,
  Search,
  Sparkles,
  Wallet,
} from "lucide-react";
import ProtectedRoute from "@/components/ProtectedRoute";
import PortalShell from "@/components/layout/PortalShell";
import {
  EmptyState,
  KpiStrip,
  StatusPill,
} from "@/components/dashboard/DashboardPrimitives";
import TransactionLedgerTable from "@/components/payments/TransactionLedgerTable";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { apiFetch } from "@/lib/api";
import {
  formatAssetType,
  formatCurrency,
  formatDate,
  formatUnits,
} from "@/lib/formatters";

const MIX_COLORS = ["#5e3bee", "#141416", "#f59e0b", "#8b6dff", "#9ca3af"];

function getUpdateBadge(statusBadge) {
  if (statusBadge === "attention_required") {
    return { tone: "amber", label: "Attention required" };
  }
  if (statusBadge === "critical") {
    return { tone: "red", label: "Action required" };
  }
  if (statusBadge === "recovery") {
    return { tone: "amber", label: "Recovery update" };
  }
  if (statusBadge === "on_track") {
    return { tone: "green", label: "On track" };
  }
  return { tone: "teal", label: "Update" };
}

function getDealStatusTone(status) {
  if (status === "open") return "green";
  if (status === "funded") return "teal";
  if (status === "pending_review") return "amber";
  if (status === "declined") return "red";
  return "neutral";
}

function LoadingSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-live="polite">
      <span className="visually-hidden">Loading investor portfolio...</span>
      <div className="m3-card grid grid-cols-2 overflow-hidden lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="border-r border-[#ececf1] px-6 py-5 last:border-r-0">
            <div className="h-3 w-20 animate-pulse rounded bg-[#eaf0f2]" />
            <div className="mt-3 h-7 w-28 animate-pulse rounded bg-[#eaf0f2]" />
            <div className="mt-2 h-3 w-24 animate-pulse rounded bg-[#f1f5f6]" />
          </div>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="m3-card h-72 animate-pulse lg:col-span-7" />
        <div className="m3-card h-72 animate-pulse lg:col-span-5" />
      </div>
    </div>
  );
}

const TAB_META = {
  overview: {
    title: "Portfolio Overview",
    subtitle: "Your private credit allocations, yields, and recent Razorpay activity.",
  },
  allocations: {
    title: "Allocations",
    subtitle: "Every confirmed Razorpay and simulated investment position.",
  },
  transactions: {
    title: "Transactions",
    subtitle: "Verified Razorpay order history, receipts, and payout distributions.",
  },
  tokens: {
    title: "Token Series",
    subtitle: "Illustrative demo token units tied to your allocated deals.",
  },
  updates: {
    title: "Loan Updates",
    subtitle: "Post-funding servicing notices published by Accrelith operations.",
  },
};

export default function InvestorDashboard() {
  const { user } = useAuth();
  const toast = useToast();
  const [overview, setOverview] = useState(null);
  const [loadingData, setLoadingData] = useState(true);
  const [activeTab, setActiveTab] = useState(() => {
    if (typeof window === "undefined") return "overview";
    const tab = new URLSearchParams(window.location.search).get("tab");
    return tab && TAB_META[tab] ? tab : "overview";
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [assetFilter, setAssetFilter] = useState("all");

  useEffect(() => {
    if (!user || user.role !== "investor") return;
    let active = true;

    apiFetch("/investor/overview")
      .then((data) => {
        if (!active) return;
        setOverview(data);
      })
      .catch((err) => {
        if (!active) return;
        toast.error(err.message || "Unable to load investor overview", { title: "Portfolio error" });
      })
      .finally(() => {
        if (active) setLoadingData(false);
      });

    return () => {
      active = false;
    };
  }, [user, toast]);

  const positions = useMemo(() => overview?.positions ?? [], [overview]);
  const tokenHoldings = useMemo(() => overview?.tokenHoldings ?? [], [overview]);
  const transactions = useMemo(() => overview?.transactions ?? [], [overview]);
  const servicingUpdates = useMemo(() => overview?.servicingUpdates ?? [], [overview]);
  const loanServicingSummaries = useMemo(
    () => overview?.loanServicingSummaries ?? [],
    [overview]
  );

  const summary = overview?.summary ?? {};
  const totalAllocated = summary.totalAllocated ?? 0;
  const totalSimulatedUnits = summary.totalSimulatedUnits ?? 0;
  const activeSimulatedSeriesCount = summary.activeSimulatedSeriesCount ?? 0;
  const activePositions = summary.activePositions ?? 0;
  const totalInvestments = summary.totalInvestments ?? 0;
  const openMarketplaceDeals = summary.openMarketplaceDeals ?? 0;
  const servicedLoansCount =
    summary.servicedLoansCount ?? loanServicingSummaries.length;
  const payoutsReceivedUsd = summary.payoutsReceivedUsd ?? 0;

  const weightedAvgAPY = useMemo(() => {
    if (positions.length === 0 || totalAllocated <= 0) return 0;
    const weightedSum = positions.reduce((sum, pos) => {
      return sum + Number(pos.amount || 0) * Number(pos.deal?.targetAPY || 0);
    }, 0);
    return Number((weightedSum / totalAllocated).toFixed(2));
  }, [positions, totalAllocated]);

  const assetMix = useMemo(() => {
    if (positions.length === 0 || totalAllocated <= 0) return [];
    const byType = new Map();
    for (const pos of positions) {
      const type = pos.deal?.assetType || "other";
      byType.set(type, (byType.get(type) || 0) + Number(pos.amount || 0));
    }
    return Array.from(byType.entries())
      .map(([type, amount]) => ({
        type,
        label: formatAssetType(type),
        amount,
        pct: Math.round((amount / totalAllocated) * 100),
      }))
      .sort((a, b) => b.amount - a.amount)
      .map((item, idx) => ({
        ...item,
        color: MIX_COLORS[idx % MIX_COLORS.length],
      }));
  }, [positions, totalAllocated]);

  const availableAssetTypes = useMemo(() => {
    const types = new Set();
    for (const pos of positions) {
      if (pos.deal?.assetType) types.add(pos.deal.assetType);
    }
    return Array.from(types).sort();
  }, [positions]);

  const filteredPositions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return positions.filter((pos) => {
      if (assetFilter !== "all" && pos.deal?.assetType !== assetFilter) return false;
      if (!q) return true;
      return [pos.deal?.dealCode, pos.deal?.title, pos.deal?.assetType].some((val) =>
        String(val || "").toLowerCase().includes(q)
      );
    });
  }, [positions, searchQuery, assetFilter]);

  const kpiItems = [
    {
      label: "Allocated Capital",
      value: formatCurrency(totalAllocated),
      subtext: `${activePositions} deal${activePositions === 1 ? "" : "s"} · ${totalInvestments} allocation${totalInvestments === 1 ? "" : "s"}`,
      valueClassName: "text-[#4b29d6]",
    },
    {
      label: "Weighted Target APY",
      value: `${weightedAvgAPY.toFixed(2)}%`,
      valueClassName: weightedAvgAPY > 0 ? "text-[#146c43]" : "text-[#141416]",
      subtext: "Blended annual target",
    },
    {
      label: "Payouts Received",
      value: formatCurrency(payoutsReceivedUsd),
      valueClassName: payoutsReceivedUsd > 0 ? "text-[#9a5700]" : "text-[#141416]",
      subtext: `${transactions.filter((t) => t.status === "captured").length} verified txns`,
    },
    {
      label: "Token Units",
      value: formatUnits(totalSimulatedUnits),
      subtext:
        servicedLoansCount > 0
          ? `${servicedLoansCount} serviced · ${activeSimulatedSeriesCount} series`
          : `${openMarketplaceDeals} open deals`,
    },
  ];

  const sidebarSections = [
    {
      label: "Portfolio",
      items: [
        { id: "overview", label: "Overview", icon: LayoutDashboard },
        { id: "allocations", label: "Allocations", icon: Wallet, badge: positions.length },
        { id: "transactions", label: "Transactions", icon: Receipt, badge: transactions.length },
        { id: "tokens", label: "Token Series", icon: Layers, badge: tokenHoldings.length },
        { id: "updates", label: "Loan Updates", icon: Bell, badge: servicingUpdates.length },
      ],
    },
  ];

  const quickLinks = [
    { href: "/landing", label: "Guide & Features", icon: Sparkles },
    { href: "/marketplace", label: "Marketplace", icon: Compass },
    { href: "/data-room", label: "Data Rooms", icon: FolderOpen },
  ];

  const meta = TAB_META[activeTab] || TAB_META.overview;

  return (
    <ProtectedRoute role="investor">
      <PortalShell
        roleLabel="Investor"
        roleTone="teal"
        sections={sidebarSections}
        quickLinks={quickLinks}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        title={meta.title}
        subtitle={meta.subtitle}
        sidebarAction={({ collapsed }) => (
          <Link
            href="/marketplace"
            title={collapsed ? "Explore & Invest" : undefined}
            className={`btn-m3-primary w-full text-xs font-semibold ${
              collapsed ? "h-10 w-10 p-0" : "py-2.5 px-4"
            }`}
          >
            <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span>Explore &amp; Invest</span>}
          </Link>
        )}
      >
        <div className="space-y-5">
          {loadingData ? (
            <LoadingSkeleton />
          ) : (
            <>
              {activeTab === "overview" && (
                <section role="tabpanel" aria-labelledby="portal-tab-overview" className="space-y-5">
                  <KpiStrip items={kpiItems} ariaLabel="Portfolio summary metrics" />

                  {overview?.notice && (
                    <p role="note" className="flex items-start gap-2 px-1 text-xs text-[#757882]">
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#5e3bee]" aria-hidden="true" />
                      <span>{overview.notice}</span>
                    </p>
                  )}

                  {positions.length === 0 ? (
                    <EmptyState
                      icon={Wallet}
                      title="Start building your private credit portfolio"
                      description="Browse open commercial real estate and private debt deals to invest via Razorpay or record a simulated demo allocation."
                      action={
                        <div className="flex flex-wrap justify-center gap-2.5">
                          <Link href="/marketplace" className="btn-m3-primary px-5 py-2.5 text-sm">
                            Browse Marketplace
                            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                          </Link>
                          <Link href="/data-room" className="btn-m3-outlined px-5 py-2.5 text-sm">
                            Open Data Rooms
                          </Link>
                        </div>
                      }
                    />
                  ) : (
                    <div className="grid gap-5 lg:grid-cols-12">
                      <div className="m3-card overflow-hidden lg:col-span-7">
                        <div className="flex items-center justify-between border-b border-[#ececf1] px-5 py-4">
                          <h2 className="text-sm font-semibold text-[#141416]">
                            Recent Allocations
                          </h2>
                          <button
                            type="button"
                            onClick={() => setActiveTab("allocations")}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#5e3bee] hover:text-[#4b29d6]"
                          >
                            View all
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                        <ul className="divide-y divide-[#f2f2f6]">
                          {positions.slice(0, 5).map((pos) => (
                            <li
                              key={pos._id}
                              className="flex items-center justify-between gap-4 px-5 py-3.5 transition hover:bg-[#f8f6ff]"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-[11px] font-semibold text-[#5e3bee]">
                                    {pos.deal?.dealCode || "DEAL"}
                                  </span>
                                  <StatusPill tone={pos.status === "confirmed" ? "green" : "neutral"}>
                                    {pos.status === "confirmed" ? "Razorpay" : "Simulated"}
                                  </StatusPill>
                                </div>
                                <p className="mt-0.5 truncate text-sm font-medium text-[#141416]">
                                  {pos.deal ? (
                                    <Link href={`/marketplace/${pos.deal._id}`} className="hover:underline">
                                      {pos.deal.title}
                                    </Link>
                                  ) : (
                                    "Archived Deal"
                                  )}
                                </p>
                              </div>
                              <div className="shrink-0 text-right tabular-nums">
                                <p className="text-sm font-semibold text-[#141416]">
                                  {formatCurrency(pos.amount)}
                                </p>
                                <p className="text-[11px] font-medium text-[#146c43]">
                                  {pos.deal ? `${pos.deal.targetAPY}% APY` : "—"}
                                </p>
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="m3-card p-5 lg:col-span-5">
                        <div className="flex items-center justify-between">
                          <h2 className="text-sm font-semibold text-[#141416]">
                            Allocation Mix
                          </h2>
                          <span className="text-xs text-[#757882]">
                            {assetMix.length} asset {assetMix.length === 1 ? "class" : "classes"}
                          </span>
                        </div>

                        <div className="mt-4 flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full bg-[#eaf0f2]">
                          {assetMix.map((item) => (
                            <div
                              key={item.type}
                              className="h-full first:rounded-l-full last:rounded-r-full"
                              style={{
                                width: `${Math.max(4, (item.amount / Math.max(1, totalAllocated)) * 100)}%`,
                                backgroundColor: item.color,
                              }}
                              title={`${item.label}: ${formatCurrency(item.amount)} (${item.pct}%)`}
                            />
                          ))}
                        </div>

                        <ul className="mt-5 space-y-2.5">
                          {assetMix.map((item) => (
                            <li key={item.type} className="flex items-center justify-between text-xs">
                              <span className="flex items-center gap-2 text-[#5c5f66]">
                                <span
                                  aria-hidden="true"
                                  className="h-2.5 w-2.5 rounded-full"
                                  style={{ backgroundColor: item.color }}
                                />
                                {item.label}
                              </span>
                              <span className="tabular-nums text-[#141416]">
                                <span className="font-semibold">{formatCurrency(item.amount)}</span>
                                <span className="ml-2 text-[#757882]">{item.pct}%</span>
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}

                  {transactions.length > 0 && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between px-1">
                        <h2 className="text-sm font-semibold text-[#141416]">
                          Recent Razorpay Transactions
                        </h2>
                        <button
                          type="button"
                          onClick={() => setActiveTab("transactions")}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#5e3bee] hover:text-[#4b29d6]"
                        >
                          Full ledger
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <TransactionLedgerTable transactions={transactions.slice(0, 4)} />
                    </div>
                  )}
                </section>
              )}

              {activeTab === "allocations" && (
                <section role="tabpanel" aria-labelledby="portal-tab-allocations" className="space-y-4">
                  {positions.length === 0 ? (
                    <EmptyState
                      icon={Wallet}
                      title="No allocations recorded"
                      description="Once you fund a deal on the Marketplace, your position appears here."
                      action={
                        <Link href="/marketplace" className="btn-m3-primary px-5 py-2.5 text-sm">
                          Explore deals
                          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                      }
                    />
                  ) : (
                    <>
                      <search className="flex flex-wrap items-center gap-3">
                        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
                          <label htmlFor="alloc-search" className="visually-hidden">
                            Search allocations
                          </label>
                          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9ca3af]" />
                          <input
                            id="alloc-search"
                            type="search"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search deal code or title..."
                            className="w-full rounded-full border border-[#e2e2ea] bg-white py-2 pl-9 pr-3 text-sm text-[#141416] focus:border-[#5e3bee]"
                          />
                        </div>

                        {availableAssetTypes.length > 1 && (
                          <select
                            aria-label="Filter by asset class"
                            value={assetFilter}
                            onChange={(e) => setAssetFilter(e.target.value)}
                            className="rounded-full border border-[#e2e2ea] bg-white px-4 py-2 text-xs font-medium text-[#141416]"
                          >
                            <option value="all">All asset classes</option>
                            {availableAssetTypes.map((type) => (
                              <option key={type} value={type}>
                                {formatAssetType(type)}
                              </option>
                            ))}
                          </select>
                        )}
                      </search>

                      <div className="m3-card overflow-hidden">
                        <div className="dash-table-wrap">
                          <table className="dash-table">
                            <thead>
                              <tr className="border-b border-[#ececf1] text-[11px] font-semibold uppercase tracking-wider text-[#757882]">
                                <th scope="col" className="px-5 py-3">Deal</th>
                                <th scope="col" className="px-4 py-3">Amount</th>
                                <th scope="col" className="px-4 py-3">Units</th>
                                <th scope="col" className="px-4 py-3">APY</th>
                                <th scope="col" className="px-4 py-3">Funding Mode</th>
                                <th scope="col" className="px-4 py-3">Date</th>
                                <th scope="col" className="px-5 py-3 text-right">Links</th>
                              </tr>
                            </thead>
                            <tbody>
                              {filteredPositions.map((pos) => (
                                <tr key={pos._id} className="border-b border-[#f2f2f6] last:border-b-0">
                                  <th scope="row" className="px-5 py-3.5 font-normal">
                                    <span className="font-mono text-[11px] font-semibold text-[#5e3bee]">
                                      {pos.deal?.dealCode || "DEAL"}
                                    </span>
                                    <p className="text-sm font-medium text-[#141416]">
                                      {pos.deal?.title || "Archived Deal"}
                                    </p>
                                  </th>
                                  <td data-label="Amount" className="px-4 py-3.5 font-semibold tabular-nums text-[#141416]">
                                    {formatCurrency(pos.amount)}
                                  </td>
                                  <td data-label="Units" className="px-4 py-3.5 text-xs tabular-nums text-[#4b29d6]">
                                    {pos.simulatedUnits ? (
                                      <>
                                        {formatUnits(pos.simulatedUnits)} {pos.tokenSeries?.symbol || ""}
                                      </>
                                    ) : (
                                      "—"
                                    )}
                                  </td>
                                  <td data-label="APY" className="px-4 py-3.5 text-xs font-medium text-[#146c43]">
                                    {pos.deal ? `${pos.deal.targetAPY}%` : "—"}
                                  </td>
                                  <td data-label="Mode" className="px-4 py-3.5">
                                    <StatusPill
                                      tone={
                                        pos.status === "refunded"
                                          ? "amber"
                                          : pos.status === "confirmed"
                                            ? "green"
                                            : getDealStatusTone(pos.deal?.status)
                                      }
                                      className="capitalize"
                                    >
                                      {pos.status === "confirmed"
                                        ? "Razorpay"
                                        : pos.status === "refunded"
                                          ? "Refunded"
                                          : "Simulated"}
                                    </StatusPill>
                                  </td>
                                  <td data-label="Date" className="px-4 py-3.5 text-xs text-[#757882]">
                                    {formatDate(pos.createdAt)}
                                  </td>
                                  <td data-label="Links" className="px-5 py-3.5 text-right whitespace-nowrap">
                                    {pos.deal && (
                                      <div className="inline-flex items-center gap-3 text-xs font-medium">
                                        <Link href={`/marketplace/${pos.deal._id}`} className="text-[#5e3bee] hover:underline">
                                          Details
                                        </Link>
                                        <Link href={`/marketplace/${pos.deal._id}/data-room`} className="text-[#5c5f66] hover:underline">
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
                      </div>
                    </>
                  )}
                </section>
              )}

              {activeTab === "transactions" && (
                <section role="tabpanel" aria-labelledby="portal-tab-transactions" className="space-y-4">
                  <TransactionLedgerTable
                    transactions={transactions}
                    emptyTitle="No payment transactions yet"
                    emptyDescription="Invest in an open Marketplace deal using Razorpay to see verified orders, payment IDs, and downloadable receipts."
                  />
                </section>
              )}

              {activeTab === "tokens" && (
                <section role="tabpanel" aria-labelledby="portal-tab-tokens" className="space-y-4">
                  {tokenHoldings.length === 0 ? (
                    <EmptyState
                      icon={Layers}
                      title="No active token series holdings"
                      description="Confirmed demo token series attached to your invested deals will appear here."
                    />
                  ) : (
                    <div className="grid gap-4 md:grid-cols-2">
                      {tokenHoldings.map((h) => (
                        <article key={h.tokenSeries._id} className="m3-card m3-card-interactive p-5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="font-mono text-xs font-semibold text-[#5e3bee]">
                                {h.tokenSeries.symbol}
                              </span>
                              <h2 className="mt-1 text-base font-semibold text-[#141416]">
                                {h.deal.title}
                              </h2>
                            </div>
                            <StatusPill tone={h.tokenSeries.status === "active" ? "green" : "amber"} className="capitalize">
                              {h.tokenSeries.status}
                            </StatusPill>
                          </div>
                          <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-[#f2f2f6] pt-4 text-xs">
                            <div>
                              <dt className="text-[#757882]">Units Held</dt>
                              <dd className="mt-1 font-semibold tabular-nums text-[#141416]">
                                {formatUnits(h.unitBalance)}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-[#757882]">Ownership</dt>
                              <dd className="mt-1 font-semibold tabular-nums text-[#4b29d6]">
                                {h.ownershipPercent}%
                              </dd>
                            </div>
                            <div>
                              <dt className="text-[#757882]">Allocated</dt>
                              <dd className="mt-1 font-semibold tabular-nums text-[#141416]">
                                {formatCurrency(h.totalAllocatedAmount)}
                              </dd>
                            </div>
                          </dl>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {activeTab === "updates" && (
                <section role="tabpanel" aria-labelledby="portal-tab-updates" className="space-y-4">
                  {servicingUpdates.length === 0 ? (
                    <EmptyState
                      icon={Bell}
                      title="No loan servicing updates yet"
                      description="Monitoring reports, repayment confirmations, and risk notices for your held deals will appear here."
                    />
                  ) : (
                    <div className="space-y-3">
                      {servicingUpdates.map((upd) => {
                        const badge = getUpdateBadge(upd.statusBadge);
                        return (
                          <article key={upd._id} className="m3-card m3-card-interactive p-5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <StatusPill tone={badge.tone}>{badge.label}</StatusPill>
                                <span className="text-sm font-semibold text-[#141416]">
                                  {upd.title}
                                </span>
                                <span className="font-mono text-xs text-[#5e3bee]">
                                  {upd.loanId}
                                </span>
                              </div>
                              <span className="text-xs text-[#757882]">
                                {formatDate(upd.publishedAt)}
                              </span>
                            </div>
                            <p className="mt-2 text-sm leading-relaxed text-[#5c5f66]">
                              {upd.summary}
                            </p>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}
            </>
          )}
        </div>
      </PortalShell>
    </ProtectedRoute>
  );
}
