"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Banknote,
  Blocks,
  Briefcase,
  Building2,
  CalendarClock,
  Compass,
  FileBarChart2,
  FilePlus2,
  FileText,
  FolderOpen,
  Globe,
  Layers,
  LayoutDashboard,
  MapPin,
  Receipt,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import ProtectedRoute from "@/components/ProtectedRoute";
import PortalShell from "@/components/layout/PortalShell";
import { KpiStrip, StatusPill } from "@/components/dashboard/DashboardPrimitives";
import { BarChartCard, DonutAllocationCard } from "@/components/dashboard/DashboardCharts";
import AdminDealVerificationPanel from "@/components/AdminDealVerificationPanel";
import AdminLoanServicingPanel from "@/components/AdminLoanServicingPanel";
import AdminRepaymentManagementPanel from "@/components/repayments/AdminRepaymentManagementPanel";
import AdminDefaultRecoveryPanel from "@/components/recovery/AdminDefaultRecoveryPanel";
import { INITIAL_DEFAULT_CASES } from "@/components/recovery/recoveryMockData";
import AdminInvestorManagementPanel from "@/components/investors/AdminInvestorManagementPanel";
import { INITIAL_INVESTORS } from "@/components/investors/investorMockData";
import AdminReportsAuditPanel from "@/components/reports/AdminReportsAuditPanel";
import AdminTransactionsPanel from "@/components/admin/AdminTransactionsPanel";
import AdminDistributionPanel from "@/components/admin/AdminDistributionPanel";
import AdminDisbursementsPanel from "@/components/admin/AdminDisbursementsPanel";
import AdminTokenSeriesPanel from "@/components/AdminTokenSeriesPanel";
import AdminBlockchainPanel from "@/components/blockchain/AdminBlockchainPanel";
import AdminCmsPanel from "@/components/cms/AdminCmsPanel";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { apiFetch } from "@/lib/api";
import {
  calculateFundingProgress,
  formatAssetType,
  formatCurrency,
  formatDate,
  formatDocCategory,
} from "@/lib/formatters";

const INITIAL_DEAL_FORM = {
  title: "",
  borrowerName: "",
  assetType: "commercial",
  location: "",
  description: "",
  targetAPY: "10.5",
  durationMonths: "24",
  minimumInvestment: "250",
  targetAmount: "1000000",
  LTV: "60",
  status: "open",
};

const INITIAL_DOC_FORM = {
  title: "",
  category: "loan_summary",
  description: "",
  fileName: "",
  visibility: "investors",
  isPublished: true,
};

const TAB_META = {
  overview: {
    title: "Admin Overview",
    subtitle: "Platform health, Razorpay volume, and borrower approval queue.",
  },
  verification: {
    title: "Deal Verification",
    subtitle: "Multi-section diligence checks, document versions, and approval decisions.",
  },
  deals: {
    title: "Deals Pipeline",
    subtitle: "Publish deals, configure demo token series, and manage data rooms.",
  },
  blockchain: {
    title: "Blockchain & Tokenization",
    subtitle: "ERC-3643 smart contracts, on-chain KYC allowlist, and immutable audit anchoring.",
  },
  create: {
    title: "Create Deal",
    subtitle: "Originate a new marketplace deal directly as draft or open.",
  },
  servicing: {
    title: "Loan Servicing",
    subtitle: "Post-funding schedules, collateral, covenants, alerts, and investor updates.",
  },
  transactions: {
    title: "Razorpay Ledger",
    subtitle: "Live & sandbox transaction log with refunds and investor payouts.",
  },
  disbursements: {
    title: "Borrower Disbursements",
    subtitle: "Release 100%-funded loan proceeds directly to borrowers via RazorpayX (Live/Sandbox).",
  },
  distributions: {
    title: "Investor Distributions",
    subtitle: "Auto-calculated pro-rata splits, servicing fee deduction, and auto-approve mode.",
  },
  repayments: {
    title: "Repayment Management",
    subtitle: "Repayment waterfall, verification workflows, and payout scheduling.",
  },
  recovery: {
    title: "Default & Recovery",
    subtitle: "Delinquency case management, collateral, and legal recovery tracking.",
  },
  investors: {
    title: "Investors",
    subtitle: "Investor directory, KYC review status, and compliance audit trail.",
  },
  users: {
    title: "Platform Users",
    subtitle: "Registered investor, borrower, and administrator accounts.",
  },
  reports: {
    title: "Reports & Audit Logs",
    subtitle: "Operational reporting and immutable platform audit events.",
  },
  cms: {
    title: "Website CMS & Content Management",
    subtitle: "Dynamically manage all 10 public pages, media, services, blog, careers, partners, reviews, FAQs & roles.",
  },
};

function statusTone(status) {
  if (status === "open") return "green";
  if (status === "funded") return "teal";
  if (status === "pending_review") return "amber";
  if (status === "declined") return "red";
  return "neutral";
}

export default function AdminDashboard() {
  const { user } = useAuth();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState(() => {
    if (typeof window === "undefined") return "overview";
    const tab = new URLSearchParams(window.location.search).get("tab");
    return tab && TAB_META[tab] ? tab : "overview";
  });
  const [overview, setOverview] = useState(null);
  const [loadingData, setLoadingData] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  const [dealSearch, setDealSearch] = useState("");
  const [dealStatusFilter, setDealStatusFilter] = useState("all");
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState("all");

  const [dealForm, setDealForm] = useState(INITIAL_DEAL_FORM);
  const [creatingDeal, setCreatingDeal] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [busyDealId, setBusyDealId] = useState(null);
  const [managingDocsDeal, setManagingDocsDeal] = useState(null);
  const [managingSeriesDeal, setManagingSeriesDeal] = useState(null);
  const sidePanelRef = useRef(null);
  const activeSidePanelKey = managingSeriesDeal?._id
    ? `series:${managingSeriesDeal._id}`
    : managingDocsDeal?._id
      ? `docs:${managingDocsDeal._id}`
      : null;

  useEffect(() => {
    if (!activeSidePanelKey || typeof window === "undefined") return;
    if (window.innerWidth < 1280) {
      sidePanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [activeSidePanelKey]);

  const [verificationFocusDealId, setVerificationFocusDealId] = useState(null);
  const [servicingFocusDealId, setServicingFocusDealId] = useState(null);
  const [recoveryFocusDealId, setRecoveryFocusDealId] = useState(null);
  const [dealDocs, setDealDocs] = useState([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [docForm, setDocForm] = useState(INITIAL_DOC_FORM);
  const [savingDoc, setSavingDoc] = useState(false);

  useEffect(() => {
    if (!user || user.role !== "admin") return;
    let active = true;

    apiFetch("/admin/overview")
      .then((data) => {
        if (!active) return;
        setOverview(data);
      })
      .catch((err) => {
        if (!active) return;
        toast.error(err.message || "Unable to load admin overview", { title: "Admin error" });
      })
      .finally(() => {
        if (active) setLoadingData(false);
      });

    return () => {
      active = false;
    };
  }, [user, reloadKey, toast]);

  const deals = useMemo(() => overview?.deals ?? [], [overview]);
  const users = useMemo(() => overview?.users ?? [], [overview]);
  const statusMap = overview?.summary?.dealsByStatus ?? {};
  const txSummary = overview?.summary?.transactionSummary ?? {};
  const vc = overview?.summary?.verificationCounts;
  const openVerificationCount = vc
    ? (vc.pending_verification || 0) + (vc.in_review || 0) + (vc.more_info_required || 0)
    : 0;
  const ss = overview?.summary?.servicingSummary;

  const pendingDeals = useMemo(
    () => deals.filter((d) => d.status === "pending_review"),
    [deals]
  );

  const filteredDeals = useMemo(() => {
    const q = dealSearch.trim().toLowerCase();
    return deals.filter((deal) => {
      if (dealStatusFilter !== "all" && deal.status !== dealStatusFilter) return false;
      if (!q) return true;
      return [deal.dealCode, deal.title, deal.borrowerName, deal.location].some((v) =>
        String(v ?? "").toLowerCase().includes(q)
      );
    });
  }, [deals, dealSearch, dealStatusFilter]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (userRoleFilter !== "all" && u.role !== userRoleFilter) return false;
      if (!q) return true;
      return [u.name, u.email, u.role].some((v) =>
        String(v ?? "").toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, userRoleFilter]);

  async function handleStatusChange(dealId, newStatus) {
    setBusyDealId(dealId);
    try {
      const res = await apiFetch(`/admin/deals/${dealId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: newStatus }),
      });
      toast.success(`${res.deal.dealCode} updated to ${newStatus.replace("_", " ")}.`, {
        title: "Status updated",
      });
      setReloadKey((k) => k + 1);
    } catch (err) {
      toast.error(err.message || "Failed to update deal status", { title: "Update failed" });
    } finally {
      setBusyDealId(null);
    }
  }

  async function handleDeleteDeal(dealId) {
    setBusyDealId(dealId);
    try {
      await apiFetch(`/admin/deals/${dealId}`, { method: "DELETE" });
      setConfirmDeleteId(null);
      if (managingDocsDeal?._id === dealId) {
        setManagingDocsDeal(null);
        setDealDocs([]);
      }
      if (managingSeriesDeal?._id === dealId) setManagingSeriesDeal(null);
      toast.success("Deal and associated records deleted.", { title: "Deal deleted" });
      setReloadKey((k) => k + 1);
    } catch (err) {
      toast.error(err.message || "Failed to delete deal", { title: "Delete failed" });
    } finally {
      setBusyDealId(null);
    }
  }

  async function handleCreateDeal(e) {
    e.preventDefault();
    setCreatingDeal(true);
    try {
      const res = await apiFetch("/admin/deals", {
        method: "POST",
        body: JSON.stringify(dealForm),
      });
      setDealForm(INITIAL_DEAL_FORM);
      toast.success(`Created ${res.deal.dealCode} (${res.deal.status}).`, { title: "Deal created" });
      setReloadKey((k) => k + 1);
      setActiveTab("deals");
    } catch (err) {
      toast.error(err.message || "Failed to create deal", { title: "Creation failed" });
    } finally {
      setCreatingDeal(false);
    }
  }

  function openSeriesPanel(deal) {
    if (managingSeriesDeal?._id === deal._id) {
      setManagingSeriesDeal(null);
      return;
    }
    setManagingDocsDeal(null);
    setDealDocs([]);
    setManagingSeriesDeal(deal);
  }

  async function openDocsPanel(deal) {
    if (managingDocsDeal?._id === deal._id) {
      setManagingDocsDeal(null);
      setDealDocs([]);
      return;
    }
    setManagingSeriesDeal(null);
    setManagingDocsDeal(deal);
    setLoadingDocs(true);
    try {
      const res = await apiFetch(`/admin/deals/${deal._id}/documents`);
      setDealDocs(res.documents ?? []);
    } catch (err) {
      toast.error(err.message || "Failed to load deal documents", { title: "Documents error" });
    } finally {
      setLoadingDocs(false);
    }
  }

  async function handleCreateDoc(e) {
    e.preventDefault();
    if (!managingDocsDeal) return;
    setSavingDoc(true);
    try {
      await apiFetch(`/admin/deals/${managingDocsDeal._id}/documents`, {
        method: "POST",
        body: JSON.stringify(docForm),
      });
      setDocForm(INITIAL_DOC_FORM);
      const res = await apiFetch(`/admin/deals/${managingDocsDeal._id}/documents`);
      setDealDocs(res.documents ?? []);
      toast.success("Document metadata added.", { title: "Document saved" });
      setReloadKey((k) => k + 1);
    } catch (err) {
      toast.error(err.message || "Failed to create document", { title: "Document error" });
    } finally {
      setSavingDoc(false);
    }
  }

  async function handleToggleDocPublished(doc) {
    try {
      await apiFetch(`/admin/documents/${doc._id}`, {
        method: "PATCH",
        body: JSON.stringify({ isPublished: !doc.isPublished }),
      });
      const res = await apiFetch(`/admin/deals/${managingDocsDeal._id}/documents`);
      setDealDocs(res.documents ?? []);
      toast.info(doc.isPublished ? "Document hidden from investors." : "Document published.", {
        title: "Visibility updated",
      });
      setReloadKey((k) => k + 1);
    } catch (err) {
      toast.error(err.message || "Failed to update document", { title: "Update failed" });
    }
  }

  const sidebarSections = [
    {
      label: "Operations",
      items: [
        { id: "overview", label: "Overview", icon: LayoutDashboard },
        { id: "verification", label: "Verification", icon: ShieldCheck, badge: openVerificationCount },
        { id: "deals", label: "Deals Pipeline", icon: Briefcase, badge: deals.length },
        { id: "blockchain", label: "Blockchain", icon: Blocks },
        { id: "servicing", label: "Loan Servicing", icon: Activity, badge: ss?.totalLoans ?? 0 },
      ],
    },
    {
      label: "Finance & Recovery",
      items: [
        { id: "disbursements", label: "Disbursements", icon: Banknote },
        { id: "distributions", label: "Distributions", icon: Sparkles },
        { id: "transactions", label: "Transactions", icon: Receipt, badge: txSummary.totalCount ?? 0 },
        { id: "repayments", label: "Repayments", icon: CalendarClock },
        {
          id: "recovery",
          label: "Default & Recovery",
          icon: ShieldAlert,
          badge: INITIAL_DEFAULT_CASES.filter(
            (c) => c.recoveryStatus !== "recovered" && c.recoveryStatus !== "written_off"
          ).length,
        },
      ],
    },
    {
      label: "Governance & CMS",
      items: [
        { id: "cms", label: "Website CMS", icon: Globe },
        { id: "investors", label: "Investors", icon: UserCheck, badge: INITIAL_INVESTORS.length },
        { id: "users", label: "Users", icon: Users, badge: users.length },
        { id: "reports", label: "Reports & Audit", icon: FileBarChart2 },
      ],
    },
  ];

  const quickLinks = [
    { href: "/landing", label: "Guide & Features", icon: Sparkles },
    { href: "/marketplace", label: "Marketplace", icon: Compass },
    { href: "/data-room", label: "Data Rooms", icon: FolderOpen },
  ];

  const meta = TAB_META[activeTab] || TAB_META.overview;

  const overviewKpis = [
    {
      label: "Razorpay Volume",
      value: formatCurrency(txSummary.capturedVolumeUsd ?? 0),
      subtext: `${txSummary.capturedCount ?? 0} verified txns`,
      trend: (txSummary.capturedVolumeUsd ?? 0) > 0 ? "up" : undefined,
      icon: Receipt,
      sparkline: [2, 3, 4, 3, 5, 6, 6, 7],
      sparklineColor: "var(--accent-dot)",
    },
    {
      label: "Pending Review",
      value: String(statusMap.pending_review ?? 0),
      valueClassName:
        (statusMap.pending_review ?? 0) > 0
          ? "text-[var(--accent-amber-text)]"
          : "text-[var(--ink-primary)]",
      subtext: "Awaiting verification",
      icon: ShieldCheck,
      sparkline: [3, 4, 3, 2, 3, 2, 3, 2],
      sparklineColor: "#f09436",
    },
    {
      label: "Open Deals",
      value: String(statusMap.open ?? 0),
      valueClassName: "text-[var(--accent-positive-text)]",
      subtext: `of ${overview?.summary?.totalDeals ?? 0} total · ${overview?.summary?.activeTokenSeriesCount ?? 0} series`,
      trend: (statusMap.open ?? 0) > 0 ? "up" : undefined,
      icon: Briefcase,
      sparkline: [1, 2, 3, 3, 4, 5, 5, 6],
      sparklineColor: "var(--chart-line)",
    },
    {
      label: "Registered Users",
      value: String(overview?.summary?.registeredUsers ?? 0),
      subtext: `${overview?.summary?.publishedDocuments ?? 0} published docs`,
      trend: (overview?.summary?.registeredUsers ?? 0) > 0 ? "up" : undefined,
      icon: Users,
      sparkline: [2, 3, 4, 4, 5, 5, 6, 7],
      sparklineColor: "#5b8def",
    },
  ];

  return (
    <ProtectedRoute role="admin">
      <PortalShell
        roleLabel="Admin"
        roleTone="navy"
        sections={sidebarSections}
        quickLinks={quickLinks}
        activeTab={activeTab}
        onTabChange={(next) => {
          if (next !== "recovery" && recoveryFocusDealId) setRecoveryFocusDealId(null);
          setActiveTab(next);
        }}
        title={meta.title}
        subtitle={meta.subtitle}
        sidebarAction={({ collapsed, closeMobile }) => (
          <button
            type="button"
            onClick={() => {
              setActiveTab("create");
              closeMobile();
            }}
            title={collapsed ? "Create Deal" : undefined}
            className={`btn-m3-primary w-full text-xs font-semibold ${
              collapsed ? "h-10 w-10 p-0" : "py-2.5 px-4"
            }`}
          >
            <FilePlus2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span>Create Deal</span>}
          </button>
        )}
      >
        <div className="space-y-5">
          {activeTab === "overview" && (
            <section role="tabpanel" aria-labelledby="portal-tab-overview" className="space-y-5">
              <KpiStrip items={overviewKpis} ariaLabel="Platform metrics" />

              {/* Platform Pipeline Charts (Finvera + Portify inspired) */}
              {!loadingData && deals.length > 0 && (() => {
                const statusOrder = [
                  { key: "open", label: "Open", color: "#9ae64c" },
                  { key: "funded", label: "Funded", color: "#5b8def" },
                  { key: "pending_review", label: "Pending", color: "#f09436" },
                  { key: "draft", label: "Draft", color: "#94a3b8" },
                  { key: "declined", label: "Declined", color: "#f87171" },
                ];
                const barData = statusOrder
                  .map((s) => ({
                    label: s.label,
                    value: Number(statusMap[s.key] ?? 0),
                    formattedValue: `${statusMap[s.key] ?? 0} deals`,
                  }))
                  .filter((d) => d.value > 0);
                const totalDealsCount = Math.max(1, deals.length);
                const donutSegments = statusOrder
                  .map((s) => {
                    const count = Number(statusMap[s.key] ?? 0);
                    return {
                      label: s.label,
                      value: count,
                      pct: Math.round((count / totalDealsCount) * 100),
                      color: s.color,
                    };
                  })
                  .filter((s) => s.value > 0);

                return (
                  <div className="grid gap-5 xl:grid-cols-12">
                    <div className="xl:col-span-8">
                      <BarChartCard
                        title="Deal pipeline distribution"
                        headlineValue={`${deals.length} total deals`}
                        subtitle="Live status breakdown across platform"
                        data={barData}
                        valueFormatter={(v) => `${Math.round(v)}`}
                      />
                    </div>
                    <div className="xl:col-span-4">
                      <DonutAllocationCard
                        title="Status mix"
                        centerValue={String(deals.length)}
                        centerLabel="Total deals"
                        segments={donutSegments}
                        miniStats={[
                          { label: "Open", value: String(statusMap.open ?? 0) },
                          { label: "Pending", value: String(statusMap.pending_review ?? 0) },
                        ]}
                      />
                    </div>
                  </div>
                );
              })()}

              <div className="dash-card p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-[#141416]">Approval Queue</h2>
                    <p className="mt-0.5 text-xs text-[#757882]">
                      Borrower submissions waiting for verification and marketplace publishing.
                    </p>
                  </div>
                  <button type="button" onClick={() => setActiveTab("deals")} className="btn-m3-tonal px-4 py-2 text-xs">
                    View all deals
                  </button>
                </div>

                {loadingData ? (
                  <p className="mt-4 text-sm text-[#757882]">Loading...</p>
                ) : pendingDeals.length === 0 ? (
                  <p className="mt-4 rounded-xl bg-[#faf9fd] p-5 text-sm text-[#5c5f66]">
                    No deals pending review. All submissions have been processed.
                  </p>
                ) : (
                  <ul className="mt-4 divide-y divide-[#f2f2f6]">
                    {pendingDeals.map((deal) => (
                      <li key={deal._id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-[#5e3bee]">
                              {deal.dealCode}
                            </span>
                            <span className="text-sm font-semibold text-[#141416]">{deal.title}</span>
                          </div>
                          <p className="mt-1 text-xs text-[#757882]">
                            {deal.borrowerName} · {formatCurrency(deal.targetAmount)} · {deal.targetAPY}% target APY
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setVerificationFocusDealId(deal._id);
                              setActiveTab("verification");
                            }}
                            className="btn-m3-tonal px-3.5 py-1.5 text-xs"
                          >
                            Verify
                          </button>
                          <button
                            type="button"
                            disabled={busyDealId === deal._id}
                            onClick={() => handleStatusChange(deal._id, "open")}
                            className="btn-m3-primary px-3.5 py-1.5 text-xs font-semibold"
                          >
                            Approve &amp; Publish
                          </button>
                          <button
                            type="button"
                            disabled={busyDealId === deal._id}
                            onClick={() => handleStatusChange(deal._id, "declined")}
                            className="btn-m3-outlined px-3.5 py-1.5 text-xs"
                          >
                            Decline
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          )}

          {activeTab === "transactions" && (
            <section role="tabpanel" aria-labelledby="portal-tab-transactions">
              <AdminTransactionsPanel onUpdated={() => setReloadKey((k) => k + 1)} />
            </section>
          )}

          {activeTab === "disbursements" && (
            <section role="tabpanel" aria-labelledby="portal-tab-disbursements">
              <AdminDisbursementsPanel onUpdated={() => setReloadKey((k) => k + 1)} />
            </section>
          )}

          {activeTab === "distributions" && (
            <section role="tabpanel" aria-labelledby="portal-tab-distributions">
              <AdminDistributionPanel
                onDistributed={() => setReloadKey((k) => k + 1)}
                onOpenLedger={() => setActiveTab("transactions")}
              />
            </section>
          )}

          {activeTab === "verification" && (
            <section role="tabpanel" aria-labelledby="portal-tab-verification">
              <AdminDealVerificationPanel
                selectedDealId={verificationFocusDealId}
                onSelectDeal={setVerificationFocusDealId}
                onUpdated={() => setReloadKey((k) => k + 1)}
              />
            </section>
          )}

          {activeTab === "servicing" && (
            <section role="tabpanel" aria-labelledby="portal-tab-servicing">
              <AdminLoanServicingPanel
                selectedDealId={servicingFocusDealId}
                onSelectDeal={setServicingFocusDealId}
                onUpdated={() => setReloadKey((k) => k + 1)}
              />
            </section>
          )}

          {activeTab === "repayments" && (
            <section role="tabpanel" aria-labelledby="portal-tab-repayments">
              <AdminRepaymentManagementPanel
                onOpenRecoveryModule={(dealCode) => {
                  if (dealCode) setRecoveryFocusDealId(dealCode);
                  setActiveTab("recovery");
                }}
              />
            </section>
          )}

          {activeTab === "recovery" && (
            <section role="tabpanel" aria-labelledby="portal-tab-recovery">
              <AdminDefaultRecoveryPanel
                key={recoveryFocusDealId || "recovery-default"}
                focusedDealId={recoveryFocusDealId}
              />
            </section>
          )}

          {activeTab === "investors" && (
            <section role="tabpanel" aria-labelledby="portal-tab-investors">
              <AdminInvestorManagementPanel />
            </section>
          )}

          {activeTab === "reports" && (
            <section role="tabpanel" aria-labelledby="portal-tab-reports">
              <AdminReportsAuditPanel overview={overview} currentUser={user} />
            </section>
          )}

          {activeTab === "blockchain" && (
            <section role="tabpanel" aria-labelledby="portal-tab-blockchain">
              <AdminBlockchainPanel deals={deals} />
            </section>
          )}

          {activeTab === "cms" && (
            <section role="tabpanel" aria-labelledby="portal-tab-cms">
              <AdminCmsPanel />
            </section>
          )}

          {activeTab === "deals" && (() => {
            const hasSidePanel = Boolean(managingSeriesDeal || managingDocsDeal);
            const seriesStatusTone = (seriesStatus) => {
              if (seriesStatus === "active") return "green";
              if (seriesStatus === "paused") return "amber";
              if (seriesStatus === "draft") return "bronze";
              return "neutral";
            };
            const seriesStatusLabel = (series) => {
              if (!series) return "No Token Series";
              if (series.status === "active") return `Series Active · ${series.symbol}`;
              if (series.status === "paused") return `Series Paused · ${series.symbol}`;
              if (series.status === "draft") return `Series Draft · ${series.symbol}`;
              return "No Token Series";
            };

            return (
              <section role="tabpanel" aria-labelledby="portal-tab-deals" className="space-y-5">
                {/* Filter & Actions Toolbar (matching Investors tab scale) */}
                <div className="dash-card p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
                      <div className="relative w-full max-w-sm">
                        <Search
                          aria-hidden="true"
                          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]"
                        />
                        <input
                          type="search"
                          aria-label="Search deals"
                          value={dealSearch}
                          onChange={(e) => setDealSearch(e.target.value)}
                          placeholder="Search by code, title, borrower..."
                          className="w-full rounded-full border border-[var(--border-subtle)] bg-[var(--surface-inset)] py-2.5 pl-10 pr-4 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[#5e3bee]"
                        />
                      </div>

                      <select
                        aria-label="Filter by status"
                        value={dealStatusFilter}
                        onChange={(e) => setDealStatusFilter(e.target.value)}
                        className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface)] px-4 py-2.5 text-sm font-medium text-[var(--ink-primary)]"
                      >
                        <option value="all">All statuses</option>
                        <option value="pending_review">Pending review</option>
                        <option value="open">Open</option>
                        <option value="funded">Funded</option>
                        <option value="draft">Draft</option>
                        <option value="closed">Closed</option>
                        <option value="declined">Declined</option>
                      </select>

                      <span className="text-sm font-medium text-[var(--ink-muted)]">
                        {filteredDeals.length} deal{filteredDeals.length === 1 ? "" : "s"}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveTab("create")}
                      className="btn-m3-primary px-5 py-2.5 text-sm font-semibold"
                    >
                      + New Deal
                    </button>
                  </div>
                </div>

                {/* Master-Detail Split Layout: Cards left, Demo Token Series / Docs sticky right */}
                {loadingData ? (
                  <div className="dash-card p-8 text-center text-base text-[var(--ink-secondary)]">
                    Loading deals...
                  </div>
                ) : filteredDeals.length === 0 ? (
                  <div className="dash-card px-6 py-14 text-center">
                    <p className="text-base font-semibold text-[var(--ink-primary)]">
                      No deals match your filter
                    </p>
                    <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">
                      Try adjusting your search query or status filter.
                    </p>
                  </div>
                ) : (
                  <div
                    className={`grid items-start gap-5 ${
                      hasSidePanel
                        ? "xl:grid-cols-[minmax(0,1fr)_minmax(460px,540px)]"
                        : "grid-cols-1"
                    }`}
                  >
                    {/* Deal Cards Grid */}
                    <div
                      className={`grid gap-5 ${
                        hasSidePanel
                          ? "grid-cols-1 md:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2"
                          : "grid-cols-1 md:grid-cols-2 2xl:grid-cols-3"
                      }`}
                    >
                      {filteredDeals.map((deal) => {
                        const progress = calculateFundingProgress(
                          deal.fundedAmount,
                          deal.targetAmount
                        );
                        const isSeriesOpen = managingSeriesDeal?._id === deal._id;
                        const isDocsOpen = managingDocsDeal?._id === deal._id;
                        const isSelected = isSeriesOpen || isDocsOpen;

                        return (
                          <article
                            key={deal._id}
                            className={`dash-card flex h-full min-w-0 flex-col p-6 transition-shadow ${
                              isSelected
                                ? "ring-2 ring-[var(--nav-active-bg)] shadow-[0_12px_28px_rgba(15,17,17,0.10)]"
                                : "dash-card-interactive"
                            }`}
                          >
                            {/* Card Header */}
                            <header className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-xs font-semibold text-[#5e3bee]">
                                    {deal.dealCode}
                                  </span>
                                  <span className="rounded-full bg-[var(--surface-inset)] px-2 py-0.5 text-xs font-medium text-[var(--ink-muted)]">
                                    v{deal.version || 1}
                                  </span>
                                </div>
                                <h3 className="mt-1.5 text-lg font-bold leading-snug text-[var(--ink-primary)]">
                                  {deal.title}
                                </h3>
                              </div>

                              <StatusPill
                                tone={statusTone(deal.status)}
                                className="shrink-0 capitalize text-xs"
                              >
                                {deal.status.replace("_", " ")}
                              </StatusPill>
                            </header>

                            {/* Card Content: Borrower, Location & Metrics */}
                            <div className="mt-4 space-y-4">
                              <div className="space-y-1.5 text-sm text-[var(--ink-secondary)]">
                                <p className="flex items-center gap-2">
                                  <Building2
                                    className="h-4 w-4 shrink-0 text-[var(--ink-muted)]"
                                    aria-hidden="true"
                                  />
                                  <span className="truncate font-medium text-[var(--ink-primary)]">
                                    {formatAssetType(deal.assetType)}
                                  </span>
                                  <span aria-hidden="true" className="text-[var(--ink-muted)]">
                                    ·
                                  </span>
                                  <span className="truncate">{deal.borrowerName}</span>
                                </p>
                                {deal.location && (
                                  <p className="flex items-center gap-2 truncate">
                                    <MapPin
                                      className="h-4 w-4 shrink-0 text-[var(--ink-muted)]"
                                      aria-hidden="true"
                                    />
                                    <span className="truncate">{deal.location}</span>
                                  </p>
                                )}
                              </div>

                              {/* Key Metrics Box */}
                              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-4">
                                <div className="grid grid-cols-2 gap-3">
                                  <div>
                                    <p className="text-xs font-medium text-[var(--ink-muted)]">
                                      Target APY
                                    </p>
                                    <p className="mt-1 text-xl font-bold tabular-nums text-[var(--accent-positive-text)]">
                                      {deal.targetAPY}%
                                    </p>
                                  </div>
                                  <div>
                                    <p className="text-xs font-medium text-[var(--ink-muted)]">
                                      Term &amp; LTV
                                    </p>
                                    <p className="mt-1 text-base font-bold tabular-nums text-[var(--ink-primary)]">
                                      {deal.durationMonths} mo · {deal.LTV}%
                                    </p>
                                  </div>
                                </div>

                                <div className="mt-4">
                                  <div className="flex items-baseline justify-between gap-2 text-sm tabular-nums">
                                    <span className="font-semibold text-[var(--ink-primary)]">
                                      {formatCurrency(deal.fundedAmount)}
                                    </span>
                                    <span className="text-xs font-medium text-[var(--ink-muted)]">
                                      {progress.toFixed(0)}% of {formatCurrency(deal.targetAmount)}
                                    </span>
                                  </div>
                                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]">
                                    <div
                                      className="h-full rounded-full bg-[var(--nav-active-bg)] transition-all"
                                      style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                                    />
                                  </div>
                                </div>
                              </div>

                              {/* Token Series Summary Pill */}
                              <div className="flex flex-wrap items-center gap-2">
                                <StatusPill
                                  tone={seriesStatusTone(deal.tokenSeries?.status)}
                                  className="px-3 py-1 text-xs"
                                >
                                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                                  {seriesStatusLabel(deal.tokenSeries)}
                                </StatusPill>
                              </div>
                            </div>

                            {/* Card Footer Actions */}
                            <footer className="mt-auto space-y-2.5 pt-5">
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => openSeriesPanel(deal)}
                                  aria-pressed={isSeriesOpen}
                                  className={`${
                                    isSeriesOpen ? "btn-m3-primary" : "btn-m3-tonal"
                                  } flex-1 px-4 py-2 text-sm font-semibold`}
                                >
                                  <Layers className="h-4 w-4" aria-hidden="true" />
                                  {isSeriesOpen ? "Close Tokens" : "Token Series"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openDocsPanel(deal)}
                                  aria-pressed={isDocsOpen}
                                  className={`${
                                    isDocsOpen ? "btn-m3-primary" : "btn-m3-outlined"
                                  } px-4 py-2 text-sm font-semibold`}
                                >
                                  <FileText className="h-4 w-4" aria-hidden="true" />
                                  {isDocsOpen ? "Close Docs" : "Docs"}
                                </button>
                                {deal.status !== "open" && (
                                  <button
                                    type="button"
                                    disabled={
                                      busyDealId === deal._id ||
                                      deal.tokenSeries?.status !== "active"
                                    }
                                    title={
                                      deal.tokenSeries?.status !== "active"
                                        ? "Create and confirm an active Token Series before publishing"
                                        : "Publish deal to Marketplace"
                                    }
                                    onClick={() => handleStatusChange(deal._id, "open")}
                                    className="btn-m3-outlined px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    Publish
                                  </button>
                                )}
                              </div>
                              {deal.status !== "open" && deal.tokenSeries?.status !== "active" && (
                                <p className="text-xs text-[var(--accent-amber-text)]">
                                  Create &amp; confirm a Token Series before publishing to Marketplace.
                                </p>
                              )}

                              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                                <select
                                  aria-label={`Change status for ${deal.dealCode}`}
                                  value={deal.status}
                                  disabled={busyDealId === deal._id}
                                  onChange={(e) => handleStatusChange(deal._id, e.target.value)}
                                  className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface)] px-3.5 py-1.5 text-sm font-medium text-[var(--ink-primary)]"
                                >
                                  <option value="pending_review">Pending review</option>
                                  <option value="draft">Draft</option>
                                  <option value="open">Open</option>
                                  <option value="funded">Funded</option>
                                  <option value="closed">Closed</option>
                                  <option value="declined">Declined</option>
                                </select>

                                {confirmDeleteId === deal._id ? (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={busyDealId === deal._id}
                                      onClick={() => handleDeleteDeal(deal._id)}
                                      className="rounded-full bg-[#b91c1c] px-3.5 py-1.5 text-sm font-semibold text-white"
                                    >
                                      Confirm
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="btn-m3-outlined px-3 py-1.5 text-sm font-medium"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(deal._id)}
                                    className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-[var(--accent-negative-text)] hover:bg-[var(--accent-negative-bg)]"
                                  >
                                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                                    Delete
                                  </button>
                                )}
                              </div>
                            </footer>
                          </article>
                        );
                      })}
                    </div>

                    {/* Side-by-Side Sticky Workspace Panel */}
                    {hasSidePanel && (
                      <aside
                        ref={sidePanelRef}
                        aria-label={
                          managingSeriesDeal
                            ? `Demo token series for ${managingSeriesDeal.dealCode}`
                            : `Data room documents for ${managingDocsDeal.dealCode}`
                        }
                        className="min-w-0 xl:sticky xl:top-6 xl:max-h-[calc(100dvh-3rem)] xl:overflow-y-auto xl:overscroll-contain xl:[scrollbar-gutter:stable]"
                      >
                        {managingSeriesDeal && (
                          <AdminTokenSeriesPanel
                            key={managingSeriesDeal._id}
                            deal={managingSeriesDeal}
                            onClose={() => setManagingSeriesDeal(null)}
                            onUpdated={() => setReloadKey((k) => k + 1)}
                          />
                        )}

                        {managingDocsDeal && (
                          <div className="dash-card space-y-5 p-6">
                            <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
                              <div className="min-w-0">
                                <span className="font-mono text-xs font-semibold text-[#5e3bee]">
                                  {managingDocsDeal.dealCode}
                                </span>
                                <h2 className="mt-1 text-xl font-bold leading-snug text-[var(--ink-primary)]">
                                  Data Room Documents
                                </h2>
                                <p className="mt-0.5 text-sm text-[var(--ink-secondary)]">
                                  {managingDocsDeal.title}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setManagingDocsDeal(null);
                                  setDealDocs([]);
                                }}
                                aria-label="Close data room panel"
                                className="btn-m3-outlined shrink-0 px-3 py-1.5 text-sm font-medium"
                              >
                                <X className="h-4 w-4" aria-hidden="true" />
                                Close
                              </button>
                            </div>

                            <Link
                              href={`/marketplace/${managingDocsDeal._id}/data-room`}
                              className="btn-m3-outlined w-full justify-center py-2.5 text-sm font-semibold"
                            >
                              Open Full Data Room →
                            </Link>

                            <div>
                              <h3 className="text-base font-semibold text-[var(--ink-primary)]">
                                Attached Documents ({dealDocs.length})
                              </h3>
                              {loadingDocs ? (
                                <p className="mt-3 text-sm text-[var(--ink-muted)]">
                                  Loading documents...
                                </p>
                              ) : dealDocs.length === 0 ? (
                                <p className="mt-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-4 text-sm text-[var(--ink-secondary)]">
                                  No documents attached yet.
                                </p>
                              ) : (
                                <ul className="mt-3 space-y-2.5">
                                  {dealDocs.map((doc) => (
                                    <li
                                      key={doc._id}
                                      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-3.5"
                                    >
                                      <div className="min-w-0">
                                        <p className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                                          {doc.title}
                                        </p>
                                        <p className="text-xs text-[var(--ink-muted)]">
                                          {formatDocCategory(doc.category)} · {doc.visibility}
                                        </p>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => handleToggleDocPublished(doc)}
                                        className={`${
                                          doc.isPublished ? "btn-m3-tonal" : "btn-m3-outlined"
                                        } shrink-0 px-3.5 py-1.5 text-xs font-semibold`}
                                      >
                                        {doc.isPublished ? "Published" : "Hidden"}
                                      </button>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>

                            <form
                              onSubmit={handleCreateDoc}
                              className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-4"
                            >
                              <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                                Add Document Metadata
                              </h3>
                              <input
                                type="text"
                                required
                                placeholder="Document title *"
                                value={docForm.title}
                                onChange={(e) =>
                                  setDocForm((p) => ({ ...p, title: e.target.value }))
                                }
                                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)]"
                              />
                              <div className="grid grid-cols-2 gap-2.5">
                                <select
                                  value={docForm.category}
                                  onChange={(e) =>
                                    setDocForm((p) => ({ ...p, category: e.target.value }))
                                  }
                                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                                >
                                  <option value="loan_summary">Loan Summary</option>
                                  <option value="property">Property</option>
                                  <option value="financial">Financial</option>
                                  <option value="legal">Legal</option>
                                  <option value="due_diligence">Due Diligence</option>
                                  <option value="other">Other</option>
                                </select>
                                <select
                                  value={docForm.visibility}
                                  onChange={(e) =>
                                    setDocForm((p) => ({ ...p, visibility: e.target.value }))
                                  }
                                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                                >
                                  <option value="investors">Investors</option>
                                  <option value="public">Public</option>
                                  <option value="admin">Admin Only</option>
                                </select>
                              </div>
                              <input
                                type="text"
                                required
                                placeholder="Placeholder filename (e.g. memo.pdf) *"
                                value={docForm.fileName}
                                onChange={(e) =>
                                  setDocForm((p) => ({ ...p, fileName: e.target.value }))
                                }
                                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)]"
                              />
                              <button
                                type="submit"
                                disabled={savingDoc}
                                className="btn-m3-primary w-full justify-center px-4 py-2.5 text-sm font-semibold"
                              >
                                {savingDoc ? "Adding..." : "Add Document"}
                              </button>
                            </form>
                          </div>
                        )}
                      </aside>
                    )}
                  </div>
                )}
              </section>
            );
          })()}

          {activeTab === "create" && (
            <section role="tabpanel" aria-labelledby="portal-tab-create" className="m3-card p-6">
              <form onSubmit={handleCreateDeal} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="sm:col-span-2">
                  <label htmlFor="admin-deal-title" className="mb-1.5 block text-xs font-medium text-[#5c5f66]">Title *</label>
                  <input id="admin-deal-title" type="text" required value={dealForm.title} onChange={(e) => setDealForm((p) => ({ ...p, title: e.target.value }))} className="w-full rounded-xl border border-[#e2e2ea] px-3.5 py-2.5 text-sm" />
                </div>
                <div>
                  <label htmlFor="admin-deal-borrower" className="mb-1.5 block text-xs font-medium text-[#5c5f66]">Borrower Name</label>
                  <input id="admin-deal-borrower" type="text" value={dealForm.borrowerName} onChange={(e) => setDealForm((p) => ({ ...p, borrowerName: e.target.value }))} className="w-full rounded-xl border border-[#e2e2ea] px-3.5 py-2.5 text-sm" />
                </div>
                <div>
                  <label htmlFor="admin-deal-asset" className="mb-1.5 block text-xs font-medium text-[#5c5f66]">Asset Type *</label>
                  <select id="admin-deal-asset" value={dealForm.assetType} onChange={(e) => setDealForm((p) => ({ ...p, assetType: e.target.value }))} className="w-full rounded-xl border border-[#e2e2ea] bg-white px-3.5 py-2.5 text-sm">
                    <option value="multifamily">Multifamily</option>
                    <option value="commercial">Commercial</option>
                    <option value="residential">Residential</option>
                    <option value="industrial">Industrial</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="admin-deal-location" className="mb-1.5 block text-xs font-medium text-[#5c5f66]">Location *</label>
                  <input id="admin-deal-location" type="text" required value={dealForm.location} onChange={(e) => setDealForm((p) => ({ ...p, location: e.target.value }))} className="w-full rounded-xl border border-[#e2e2ea] px-3.5 py-2.5 text-sm" />
                </div>
                <div>
                  <label htmlFor="admin-deal-status" className="mb-1.5 block text-xs font-medium text-[#5c5f66]">Initial Status</label>
                  <select id="admin-deal-status" value={dealForm.status} onChange={(e) => setDealForm((p) => ({ ...p, status: e.target.value }))} className="w-full rounded-xl border border-[#e2e2ea] bg-white px-3.5 py-2.5 text-sm">
                    <option value="open">Open (Published)</option>
                    <option value="draft">Draft (Hidden)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="admin-deal-apy" className="mb-1.5 block text-xs font-medium text-[#5c5f66]">Target APY (%) *</label>
                  <input id="admin-deal-apy" type="number" step="0.05" required value={dealForm.targetAPY} onChange={(e) => setDealForm((p) => ({ ...p, targetAPY: e.target.value }))} className="w-full rounded-xl border border-[#e2e2ea] px-3.5 py-2.5 text-sm" />
                </div>
                <div>
                  <label htmlFor="admin-deal-duration" className="mb-1.5 block text-xs font-medium text-[#5c5f66]">Term (Months) *</label>
                  <input id="admin-deal-duration" type="number" required value={dealForm.durationMonths} onChange={(e) => setDealForm((p) => ({ ...p, durationMonths: e.target.value }))} className="w-full rounded-xl border border-[#e2e2ea] px-3.5 py-2.5 text-sm" />
                </div>
                <div>
                  <label htmlFor="admin-deal-ltv" className="mb-1.5 block text-xs font-medium text-[#5c5f66]">LTV (%) *</label>
                  <input id="admin-deal-ltv" type="number" step="0.1" required value={dealForm.LTV} onChange={(e) => setDealForm((p) => ({ ...p, LTV: e.target.value }))} className="w-full rounded-xl border border-[#e2e2ea] px-3.5 py-2.5 text-sm" />
                </div>
                <div>
                  <label htmlFor="admin-deal-target" className="mb-1.5 block text-xs font-medium text-[#5c5f66]">Target Amount (USD) *</label>
                  <input id="admin-deal-target" type="number" required value={dealForm.targetAmount} onChange={(e) => setDealForm((p) => ({ ...p, targetAmount: e.target.value }))} className="w-full rounded-xl border border-[#e2e2ea] px-3.5 py-2.5 text-sm" />
                </div>
                <div>
                  <label htmlFor="admin-deal-min" className="mb-1.5 block text-xs font-medium text-[#5c5f66]">Min Allocation (USD) *</label>
                  <input id="admin-deal-min" type="number" required value={dealForm.minimumInvestment} onChange={(e) => setDealForm((p) => ({ ...p, minimumInvestment: e.target.value }))} className="w-full rounded-xl border border-[#e2e2ea] px-3.5 py-2.5 text-sm" />
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <label htmlFor="admin-deal-desc" className="mb-1.5 block text-xs font-medium text-[#5c5f66]">Description</label>
                  <textarea id="admin-deal-desc" rows={3} value={dealForm.description} onChange={(e) => setDealForm((p) => ({ ...p, description: e.target.value }))} className="w-full rounded-xl border border-[#e2e2ea] px-3.5 py-2.5 text-sm" />
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <button type="submit" disabled={creatingDeal} className="btn-m3-primary px-6 py-2.5 text-sm font-semibold">
                    {creatingDeal ? "Creating..." : "Create Deal"}
                  </button>
                </div>
              </form>
            </section>
          )}

          {activeTab === "users" && (
            <section role="tabpanel" aria-labelledby="portal-tab-users" className="m3-card m3-card-interactive p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-1 flex-wrap items-center gap-3">
                  <input
                    type="search"
                    aria-label="Search users"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search users by name or email..."
                    className="w-full max-w-xs rounded-full border border-[#e2e2ea] bg-[#faf9fd] px-4 py-2 text-sm text-[#141416] focus:border-[#5e3bee]"
                  />
                  <select
                    aria-label="Filter users by role"
                    value={userRoleFilter}
                    onChange={(e) => setUserRoleFilter(e.target.value)}
                    className="rounded-full border border-[#e2e2ea] bg-white px-4 py-2 text-xs font-medium text-[#141416]"
                  >
                    <option value="all">All roles</option>
                    <option value="investor">Investors</option>
                    <option value="borrower">Borrowers</option>
                    <option value="admin">Admins</option>
                  </select>
                </div>
                <span className="text-xs text-[#757882]">{filteredUsers.length} accounts</span>
              </div>

              <div className="dash-table-wrap mt-5">
                <table className="dash-table">
                  <thead>
                    <tr className="border-b border-[#ececf1] text-[11px] font-semibold uppercase tracking-wider text-[#757882]">
                      <th scope="col" className="py-3 pr-4">Name</th>
                      <th scope="col" className="py-3 pr-4">Email</th>
                      <th scope="col" className="py-3 pr-4">Role</th>
                      <th scope="col" className="py-3">Joined</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map((u) => (
                      <tr key={u._id} className="border-b border-[#f2f2f6] last:border-b-0">
                        <th scope="row" className="py-3.5 pr-4 font-semibold text-[#141416]">{u.name}</th>
                        <td data-label="Email" className="py-3.5 pr-4 text-xs text-[#5c5f66]">{u.email}</td>
                        <td data-label="Role" className="py-3.5 pr-4">
                          <StatusPill tone={u.role === "admin" ? "teal" : u.role === "borrower" ? "bronze" : "green"} className="capitalize">
                            {u.role}
                          </StatusPill>
                        </td>
                        <td data-label="Joined" className="py-3.5 text-xs text-[#757882]">{formatDate(u.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      </PortalShell>
    </ProtectedRoute>
  );
}
