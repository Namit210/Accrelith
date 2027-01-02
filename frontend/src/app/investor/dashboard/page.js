"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  Briefcase,
  Coins,
  Compass,
  FolderOpen,
  Info,
  Layers,
  LayoutDashboard,
  Receipt,
  Search,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  Wallet,
} from "lucide-react";
import ProtectedRoute from "@/components/ProtectedRoute";
import PortalShell from "@/components/layout/PortalShell";
import WalletConnectCard from "@/components/blockchain/WalletConnectCard";
import {
  EmptyState,
  KpiStrip,
  StatusPill,
} from "@/components/dashboard/DashboardPrimitives";
import {
  AreaTrendChart,
  BarChartCard,
  DonutAllocationCard,
  SegmentedAllocationBar,
} from "@/components/dashboard/DashboardCharts";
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

// Palette matches Finvera donut & Portify allocation bars cleanly in both modes
const MIX_COLORS = ["#9ae64c", "#5b8def", "#f09436", "#34d399", "#a78bfa", "#94a3b8"];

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
  return { tone: "blue", label: "Update" };
}

function getDealStatusTone(status) {
  if (status === "open") return "green";
  if (status === "funded") return "blue";
  if (status === "pending_review") return "amber";
  if (status === "declined") return "red";
  return "neutral";
}

function formatCompactMoney(value) {
  const num = Number(value || 0);
  if (num >= 1_000_000) return `$${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `$${(num / 1_000).toFixed(0)}K`;
  return formatCurrency(num);
}

function LoadingSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-live="polite">
      <span className="visually-hidden">Loading investor portfolio...</span>
      <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="dash-card p-5">
            <div className="h-3.5 w-24 animate-pulse rounded-full bg-[var(--surface-inset)]" />
            <div className="mt-4 h-7 w-28 animate-pulse rounded-lg bg-[var(--surface-inset)]" />
            <div className="mt-2.5 h-3 w-20 animate-pulse rounded-full bg-[var(--surface-inset)]" />
          </div>
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-12">
        <div className="dash-card h-80 animate-pulse xl:col-span-8" />
        <div className="dash-card h-80 animate-pulse xl:col-span-4" />
      </div>
    </div>
  );
}

const TAB_META = {
  overview: {
    title: "Investor Overview",
    subtitle: "Portfolio insights, yield performance, and live allocation activity.",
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
  const [overviewView, setOverviewView] = useState("bars");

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
        toast.error(err.message || "Unable to load investor overview", {
          title: "Portfolio error",
        });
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
        value: amount,
        amount,
        formattedValue: formatCurrency(amount),
        pct: Math.round((amount / totalAllocated) * 100),
      }))
      .sort((a, b) => b.amount - a.amount)
      .map((item, idx) => ({
        ...item,
        color: MIX_COLORS[idx % MIX_COLORS.length],
      }));
  }, [positions, totalAllocated]);

  // Build real performance chart series from investor positions (monthly cumulative or per-position)
  const monthlyBarData = useMemo(() => {
    if (positions.length === 0) return [];
    const byMonth = new Map();
    const sorted = [...positions].sort(
      (a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()
    );
    for (const pos of sorted) {
      const d = pos.createdAt ? new Date(pos.createdAt) : new Date();
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleDateString("en-US", { month: "short" });
      const prev = byMonth.get(key) || { label, value: 0 };
      prev.value += Number(pos.amount || 0);
      byMonth.set(key, prev);
    }

    const entries = Array.from(byMonth.values());
    if (entries.length >= 2) {
      return entries.slice(-10).map((e) => ({
        ...e,
        formattedValue: formatCurrency(e.value),
      }));
    }

    // If all allocations are in one month, plot individual deals so the chart is genuinely informative
    return sorted.slice(0, 8).map((pos) => ({
      label: pos.deal?.dealCode?.slice(-4) || pos.deal?.title?.slice(0, 6) || "Deal",
      value: Number(pos.amount || 0),
      formattedValue: formatCurrency(pos.amount),
    }));
  }, [positions]);

  const cumulativeSeries = useMemo(() => {
    if (positions.length === 0) return [];
    const sorted = [...positions].sort(
      (a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()
    );
    const { pts } = sorted.reduce(
      (acc, pos, idx) => {
        const nextTotal = acc.running + Number(pos.amount || 0);
        const label = pos.createdAt
          ? new Date(pos.createdAt).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
            })
          : `Pos ${idx + 1}`;
        return {
          running: nextTotal,
          pts: [
            ...acc.pts,
            {
              label,
              value: nextTotal,
              formattedValue: formatCurrency(nextTotal),
            },
          ],
        };
      },
      { running: 0, pts: [] }
    );
    if (pts.length === 1) {
      return [
        { label: "Start", value: 0, formattedValue: formatCurrency(0) },
        pts[0],
      ];
    }
    return pts;
  }, [positions]);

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
      label: "Total Portfolio Value",
      value: formatCurrency(totalAllocated + payoutsReceivedUsd),
      subtext: `${activePositions} active deal${activePositions === 1 ? "" : "s"}`,
      trend: totalAllocated > 0 ? "up" : undefined,
      icon: Wallet,
      sparkline: [2, 3, 3, 4, 5, 4, 6, 7],
      sparklineColor: "var(--accent-dot)",
    },
    {
      label: "Total Allocated",
      value: formatCurrency(totalAllocated),
      subtext: `${totalInvestments} position${totalInvestments === 1 ? "" : "s"}`,
      trend: totalInvestments > 0 ? "up" : undefined,
      icon: Briefcase,
      sparkline: [1, 2, 3, 3, 4, 5, 5, 6],
      sparklineColor: "#5b8def",
    },
    {
      label: "Weighted Target APY",
      value: `${weightedAvgAPY.toFixed(2)}%`,
      valueClassName:
        weightedAvgAPY > 0
          ? "text-[var(--accent-positive-text)]"
          : "text-[var(--ink-primary)]",
      subtext: "Blended annual target",
      trend: weightedAvgAPY > 0 ? "up" : undefined,
      icon: TrendingUp,
      sparkline: [3, 4, 4, 5, 5, 6, 6, 7],
      sparklineColor: "var(--chart-line)",
    },
    {
      label: "Payouts Received",
      value: formatCurrency(payoutsReceivedUsd),
      subtext: `${formatUnits(totalSimulatedUnits)} token units`,
      trend: payoutsReceivedUsd > 0 ? "up" : undefined,
      icon: Coins,
      sparkline: payoutsReceivedUsd > 0 ? [2, 2, 3, 4, 4, 5, 6, 7] : [1, 1, 2, 1, 2, 1, 1, 2],
      sparklineColor: "#f09436",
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
        headerActions={
          activeTab === "overview" ? (
            <button
              type="button"
              onClick={() => setActiveTab("allocations")}
              className="btn-m3-primary hidden px-4 py-2 text-xs sm:inline-flex"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Filter</span>
            </button>
          ) : null
        }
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
                <section
                  role="tabpanel"
                  aria-labelledby="portal-tab-overview"
                  className="space-y-5"
                >
                  {/* 4 Crisp KPI Cards */}
                  <KpiStrip items={kpiItems} ariaLabel="Portfolio summary metrics" />

                  {overview?.notice && (
                    <p
                      role="note"
                      className="flex items-start gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] px-4 py-2.5 text-xs text-[var(--ink-secondary)]"
                    >
                      <Info
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-positive-text)]"
                        aria-hidden="true"
                      />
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
                    <div className="grid gap-5 xl:grid-cols-12">
                      {/* Left Primary Analytics Column (8 cols) */}
                      <div className="space-y-5 xl:col-span-8">
                        {/* View Toggle + Main Chart */}
                        <div className="space-y-3">
                          <div className="flex items-center justify-end gap-1">
                            <div
                              role="group"
                              aria-label="Chart view"
                              className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--surface)] p-1"
                            >
                              <button
                                type="button"
                                onClick={() => setOverviewView("bars")}
                                aria-pressed={overviewView === "bars"}
                                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                                  overviewView === "bars"
                                    ? "bg-[var(--pill-active-bg)] text-[var(--pill-active-ink)]"
                                    : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                                }`}
                              >
                                Allocation Bars
                              </button>
                              <button
                                type="button"
                                onClick={() => setOverviewView("trend")}
                                aria-pressed={overviewView === "trend"}
                                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                                  overviewView === "trend"
                                    ? "bg-[var(--pill-active-bg)] text-[var(--pill-active-ink)]"
                                    : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                                }`}
                              >
                                Growth Curve
                              </button>
                            </div>
                          </div>

                          {overviewView === "bars" ? (
                            <BarChartCard
                              title="Portfolio performance"
                              headlineValue={
                                weightedAvgAPY > 0
                                  ? `+${weightedAvgAPY.toFixed(2)}% APY`
                                  : formatCompactMoney(totalAllocated)
                              }
                              subtitle="Capital allocated across deals & months"
                              data={monthlyBarData}
                              valueFormatter={formatCompactMoney}
                            />
                          ) : (
                            <AreaTrendChart
                              title="Portfolio Value Over Time"
                              headlineValue={formatCurrency(totalAllocated + payoutsReceivedUsd)}
                              subtitle={`+${weightedAvgAPY.toFixed(2)}% blended target APY`}
                              series={cumulativeSeries}
                              valueFormatter={formatCompactMoney}
                            />
                          )}
                        </div>

                        {/* Finvera-style Clean Holdings Directory Table */}
                        <div className="dash-card overflow-hidden">
                          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
                            <div>
                              <h2 className="text-[15px] font-semibold text-[var(--ink-primary)]">
                                Position Directory
                              </h2>
                              <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                                Showing {Math.min(6, filteredPositions.length)} of {positions.length} active allocations
                              </p>
                            </div>

                            <div className="flex items-center gap-2">
                              <div className="relative">
                                <label htmlFor="overview-search" className="visually-hidden">
                                  Search holdings
                                </label>
                                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
                                <input
                                  id="overview-search"
                                  type="search"
                                  value={searchQuery}
                                  onChange={(e) => setSearchQuery(e.target.value)}
                                  placeholder="Search positions..."
                                  className="w-44 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-inset)] py-1.5 pl-8 pr-3 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] sm:w-52"
                                />
                              </div>

                              <button
                                type="button"
                                onClick={() => setActiveTab("allocations")}
                                className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-semibold text-[var(--accent-positive-text)] hover:bg-[var(--accent-positive-bg)]"
                              >
                                View all
                                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>

                          <div className="dash-table-wrap">
                            <table className="dash-table">
                              <thead>
                                <tr className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                                  <th scope="col" className="px-6 py-3">Deal</th>
                                  <th scope="col" className="px-4 py-3">Asset Class</th>
                                  <th scope="col" className="px-4 py-3">Allocated</th>
                                  <th scope="col" className="px-4 py-3">Target APY</th>
                                  <th scope="col" className="px-4 py-3">Date</th>
                                  <th scope="col" className="px-6 py-3 text-right">Status</th>
                                </tr>
                              </thead>
                              <tbody>
                                {filteredPositions.slice(0, 6).map((pos) => (
                                  <tr key={pos._id}>
                                    <th scope="row" className="px-6 py-3.5 font-normal">
                                      <div className="flex items-center gap-3">
                                        <span
                                          aria-hidden="true"
                                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-inset)] font-mono text-[10px] font-bold text-[var(--ink-primary)]"
                                        >
                                          {(pos.deal?.dealCode || "DL").slice(0, 2)}
                                        </span>
                                        <div className="min-w-0">
                                          <p className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                                            {pos.deal ? (
                                              <Link
                                                href={`/marketplace/${pos.deal._id}`}
                                                className="hover:underline"
                                              >
                                                {pos.deal.title}
                                              </Link>
                                            ) : (
                                              "Archived Deal"
                                            )}
                                          </p>
                                          <p className="font-mono text-[11px] text-[var(--ink-muted)]">
                                            {pos.deal?.dealCode || "DEAL"}
                                          </p>
                                        </div>
                                      </div>
                                    </th>
                                    <td data-label="Asset Class" className="px-4 py-3.5 text-xs font-medium text-[var(--ink-secondary)]">
                                      {formatAssetType(pos.deal?.assetType)}
                                    </td>
                                    <td data-label="Allocated" className="px-4 py-3.5 text-sm font-semibold tabular-nums text-[var(--ink-primary)]">
                                      {formatCurrency(pos.amount)}
                                    </td>
                                    <td data-label="Target APY" className="px-4 py-3.5 text-xs font-semibold tabular-nums text-[var(--accent-positive-text)]">
                                      {pos.deal ? `+${pos.deal.targetAPY}%` : "—"}
                                    </td>
                                    <td data-label="Date" className="px-4 py-3.5 whitespace-nowrap text-xs text-[var(--ink-muted)]">
                                      {formatDate(pos.createdAt)}
                                    </td>
                                    <td data-label="Status" className="px-6 py-3.5 text-right">
                                      <StatusPill tone={pos.status === "confirmed" ? "green" : "neutral"}>
                                        {pos.status === "confirmed" ? "Razorpay" : "Simulated"}
                                      </StatusPill>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>

                      {/* Right Summary Rail (4 cols) */}
                      <div className="space-y-5 xl:col-span-4">
                        {/* Finvera Donut Allocation Card */}
                        <DonutAllocationCard
                          title="Asset allocation"
                          centerValue={formatCompactMoney(totalAllocated)}
                          centerLabel="Total value"
                          segments={assetMix}
                          miniStats={[
                            {
                              label: "Payouts Received",
                              value: formatCompactMoney(payoutsReceivedUsd),
                            },
                            {
                              label: "Open Deals",
                              value: String(openMarketplaceDeals),
                            },
                          ]}
                        />

                        {/* Portify-style Segmented Allocation Card */}
                        {assetMix.length > 0 && (
                          <div className="dash-card p-5">
                            <SegmentedAllocationBar
                              segments={assetMix}
                              totalLabel={`${assetMix.length} class${assetMix.length === 1 ? "" : "es"}`}
                            />
                            <Link
                              href="/marketplace"
                              className="btn-m3-outlined mt-5 w-full py-2.5 text-xs font-semibold"
                            >
                              Explore Marketplace
                            </Link>
                          </div>
                        )}

                        {/* Top Holdings / Recent Activity Rail */}
                        <div className="dash-card p-5">
                          <div className="flex items-center justify-between">
                            <h2 className="text-[15px] font-semibold text-[var(--ink-primary)]">
                              Top Holdings
                            </h2>
                            <button
                              type="button"
                              onClick={() => setActiveTab("tokens")}
                              className="text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                            >
                              View all
                            </button>
                          </div>
                          <ul className="mt-3 divide-y divide-[var(--border-subtle)]">
                            {[...positions]
                              .sort((a, b) => Number(b.amount || 0) - Number(a.amount || 0))
                              .slice(0, 4)
                              .map((pos, idx) => (
                                <li
                                  key={pos._id}
                                  className="flex items-center justify-between gap-3 py-3"
                                >
                                  <div className="flex min-w-0 items-center gap-3">
                                    <span
                                      aria-hidden="true"
                                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-[#0f1111]"
                                      style={{
                                        backgroundColor: MIX_COLORS[idx % MIX_COLORS.length],
                                      }}
                                    >
                                      {(pos.deal?.dealCode || "D").slice(0, 2)}
                                    </span>
                                    <div className="min-w-0">
                                      <p className="truncate text-xs font-semibold text-[var(--ink-primary)]">
                                        {pos.deal?.title || "Archived Deal"}
                                      </p>
                                      <p className="truncate text-[11px] text-[var(--ink-muted)]">
                                        {formatAssetType(pos.deal?.assetType)}
                                      </p>
                                    </div>
                                  </div>
                                  <div className="shrink-0 text-right tabular-nums">
                                    <p className="text-xs font-bold text-[var(--ink-primary)]">
                                      {formatCurrency(pos.amount)}
                                    </p>
                                    <p className="text-[11px] font-semibold text-[var(--accent-positive-text)]">
                                      {pos.deal ? `+${pos.deal.targetAPY}%` : "—"}
                                    </p>
                                  </div>
                                </li>
                              ))}
                          </ul>
                        </div>
                      </div>
                    </div>
                  )}

                  {transactions.length > 0 && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between px-1">
                        <h2 className="text-[15px] font-semibold text-[var(--ink-primary)]">
                          Recent Razorpay Transactions
                        </h2>
                        <button
                          type="button"
                          onClick={() => setActiveTab("transactions")}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-positive-text)] hover:underline"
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
                <section
                  role="tabpanel"
                  aria-labelledby="portal-tab-allocations"
                  className="space-y-4"
                >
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
                          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
                          <input
                            id="alloc-search"
                            type="search"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search deal code or title..."
                            className="w-full rounded-full border border-[var(--border-subtle)] bg-[var(--surface)] py-2 pl-9 pr-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
                          />
                        </div>

                        {availableAssetTypes.length > 1 && (
                          <select
                            aria-label="Filter by asset class"
                            value={assetFilter}
                            onChange={(e) => setAssetFilter(e.target.value)}
                            className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface)] px-4 py-2 text-xs font-medium text-[var(--ink-primary)]"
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

                      <div className="dash-card overflow-hidden">
                        <div className="dash-table-wrap">
                          <table className="dash-table">
                            <thead>
                              <tr className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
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
                                <tr key={pos._id}>
                                  <th scope="row" className="px-5 py-3.5 font-normal">
                                    <span className="font-mono text-[11px] font-semibold text-[var(--ink-muted)]">
                                      {pos.deal?.dealCode || "DEAL"}
                                    </span>
                                    <p className="text-sm font-semibold text-[var(--ink-primary)]">
                                      {pos.deal?.title || "Archived Deal"}
                                    </p>
                                  </th>
                                  <td
                                    data-label="Amount"
                                    className="px-4 py-3.5 font-semibold tabular-nums text-[var(--ink-primary)]"
                                  >
                                    {formatCurrency(pos.amount)}
                                  </td>
                                  <td
                                    data-label="Units"
                                    className="px-4 py-3.5 text-xs tabular-nums text-[var(--ink-secondary)]"
                                  >
                                    {pos.simulatedUnits ? (
                                      <>
                                        {formatUnits(pos.simulatedUnits)}{" "}
                                        {pos.tokenSeries?.symbol || ""}
                                      </>
                                    ) : (
                                      "—"
                                    )}
                                  </td>
                                  <td
                                    data-label="APY"
                                    className="px-4 py-3.5 text-xs font-semibold text-[var(--accent-positive-text)]"
                                  >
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
                                  <td
                                    data-label="Date"
                                    className="px-4 py-3.5 text-xs text-[var(--ink-muted)]"
                                  >
                                    {formatDate(pos.createdAt)}
                                  </td>
                                  <td
                                    data-label="Links"
                                    className="px-5 py-3.5 text-right whitespace-nowrap"
                                  >
                                    {pos.deal && (
                                      <div className="inline-flex items-center gap-3 text-xs font-semibold">
                                        <Link
                                          href={`/marketplace/${pos.deal._id}`}
                                          className="text-[var(--accent-positive-text)] hover:underline"
                                        >
                                          Details
                                        </Link>
                                        <Link
                                          href={`/marketplace/${pos.deal._id}/data-room`}
                                          className="text-[var(--ink-secondary)] hover:underline"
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
                      </div>
                    </>
                  )}
                </section>
              )}

              {activeTab === "transactions" && (
                <section
                  role="tabpanel"
                  aria-labelledby="portal-tab-transactions"
                  className="space-y-4"
                >
                  <TransactionLedgerTable
                    transactions={transactions}
                    emptyTitle="No payment transactions yet"
                    emptyDescription="Invest in an open Marketplace deal using Razorpay to see verified orders, payment IDs, and downloadable receipts."
                  />
                </section>
              )}

              {activeTab === "tokens" && (
                <section
                  role="tabpanel"
                  aria-labelledby="portal-tab-tokens"
                  className="space-y-4"
                >
                  <WalletConnectCard />

                  {tokenHoldings.length === 0 ? (
                    <EmptyState
                      icon={Layers}
                      title="No active token series holdings"
                      description="Confirmed demo or on-chain ERC-3643 token series attached to your invested deals will appear here."
                    />
                  ) : (
                    <div className="grid gap-4 md:grid-cols-2">
                      {tokenHoldings.map((h) => (
                        <article key={h.tokenSeries._id} className="dash-card dash-card-interactive p-5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="font-mono text-xs font-semibold text-[var(--accent-positive-text)]">
                                {h.tokenSeries.symbol}
                              </span>
                              <h2 className="mt-1 text-base font-bold text-[var(--ink-primary)]">
                                {h.deal.title}
                              </h2>
                            </div>
                            <StatusPill
                              tone={h.tokenSeries.status === "active" ? "green" : "amber"}
                              className="capitalize"
                            >
                              {h.tokenSeries.status}
                            </StatusPill>
                          </div>
                          <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-[var(--border-subtle)] pt-4 text-xs">
                            <div>
                              <dt className="text-[var(--ink-muted)]">Units Held</dt>
                              <dd className="mt-1 font-bold tabular-nums text-[var(--ink-primary)]">
                                {formatUnits(h.unitBalance)}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-[var(--ink-muted)]">Ownership</dt>
                              <dd className="mt-1 font-bold tabular-nums text-[var(--accent-positive-text)]">
                                {h.ownershipPercent}%
                              </dd>
                            </div>
                            <div>
                              <dt className="text-[var(--ink-muted)]">Allocated</dt>
                              <dd className="mt-1 font-bold tabular-nums text-[var(--ink-primary)]">
                                {formatCurrency(h.totalAllocatedAmount)}
                              </dd>
                            </div>
                          </dl>
                          {h.tokenSeries.contractAddress && (
                            <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-3 text-xs">
                              <p className="font-semibold text-[var(--accent-positive-text)]">
                                On-Chain ERC-3643 · {h.tokenSeries.chainNetwork || "EVM"}
                              </p>
                              <p className="mt-0.5 break-all font-mono text-[var(--ink-secondary)]">
                                {h.tokenSeries.contractAddress}
                              </p>
                              {h.tokenSeries.explorerBaseUrl && (
                                <a
                                  href={`${h.tokenSeries.explorerBaseUrl}/address/${h.tokenSeries.contractAddress}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="mt-1 inline-block font-semibold text-[#5e3bee] hover:underline"
                                >
                                  View on Block Explorer →
                                </a>
                              )}
                            </div>
                          )}
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {activeTab === "updates" && (
                <section
                  role="tabpanel"
                  aria-labelledby="portal-tab-updates"
                  className="space-y-4"
                >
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
                          <article key={upd._id} className="dash-card dash-card-interactive p-5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <StatusPill tone={badge.tone}>{badge.label}</StatusPill>
                                <span className="text-sm font-semibold text-[var(--ink-primary)]">
                                  {upd.title}
                                </span>
                                <span className="font-mono text-xs text-[var(--accent-positive-text)]">
                                  {upd.loanId}
                                </span>
                              </div>
                              <span className="text-xs text-[var(--ink-muted)]">
                                {formatDate(upd.publishedAt)}
                              </span>
                            </div>
                            <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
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
