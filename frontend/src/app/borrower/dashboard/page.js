"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  Compass,
  CreditCard,
  FilePlus2,
  FolderOpen,
  Info,
  LayoutDashboard,
  Plus,
  Receipt,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import ProtectedRoute from "@/components/ProtectedRoute";
import PortalShell from "@/components/layout/PortalShell";
import BorrowerPayoutDetailsCard from "@/components/borrower/BorrowerPayoutDetailsCard";
import {
  EmptyState,
  KpiStrip,
  ModalDialog,
  StatusPill,
} from "@/components/dashboard/DashboardPrimitives";
import RazorpayCheckoutModal from "@/components/payments/RazorpayCheckoutModal";
import TransactionLedgerTable from "@/components/payments/TransactionLedgerTable";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { apiFetch } from "@/lib/api";
import { openLiveRazorpayCheckout } from "@/lib/razorpay";
import {
  calculateFundingProgress,
  formatAssetType,
  formatCurrency,
  formatCurrencyExact,
  formatDate,
} from "@/lib/formatters";

const INITIAL_DEAL_FORM = {
  title: "",
  borrowerName: "",
  assetType: "multifamily",
  location: "",
  description: "",
  targetAPY: "11.0",
  durationMonths: "18",
  minimumInvestment: "250",
  targetAmount: "500000",
  LTV: "60",
};

const INITIAL_DOC_FORM = {
  title: "",
  category: "loan_summary",
  description: "",
  fileName: "",
  fileType: "PDF",
  fileSize: "250000",
};

const INPUT_CLASS =
  "w-full rounded-xl border border-[#e2e2ea] bg-white px-3.5 py-2 text-sm text-[#141416] placeholder:text-[#9ca3af] transition focus:border-[#5e3bee]";

const LABEL_CLASS = "mb-1.5 block text-xs font-medium text-[#5c5f66]";

function getDealStatusMeta(status) {
  switch (status) {
    case "open":
      return { tone: "green", label: "Open" };
    case "pending_review":
      return { tone: "amber", label: "Pending review" };
    case "funded":
      return { tone: "teal", label: "Funded" };
    case "declined":
      return { tone: "red", label: "Declined" };
    case "draft":
      return { tone: "neutral", label: "Draft" };
    case "closed":
      return { tone: "neutral", label: "Closed" };
    default:
      return { tone: "neutral", label: String(status || "Unknown").replace(/_/g, " ") };
  }
}

function getRepaymentTone(status) {
  if (status === "paid") return "green";
  if (status === "overdue" || status === "disputed") return "red";
  if (status === "due" || status === "partially_paid") return "amber";
  return "neutral";
}

function getLoanStatusTone(status) {
  if (status === "delinquent") return "red";
  if (status === "attention_required") return "amber";
  if (status === "active") return "green";
  return "teal";
}

const TAB_META = {
  overview: {
    title: "Borrower Overview",
    subtitle: "Track submitted financing deals, capital raised, and upcoming repayments.",
  },
  deals: {
    title: "My Deals",
    subtitle: "Manage proposals, attach Data Room metadata, and monitor fundraising.",
  },
  repayments: {
    title: "Repayments",
    subtitle: "Pay upcoming, due, or overdue loan installments securely via Razorpay.",
  },
  transactions: {
    title: "Transactions",
    subtitle: "Verified Razorpay repayment history and downloadable receipts.",
  },
  servicing: {
    title: "Servicing & Covenants",
    subtitle: "Active compliance covenants and operations messages.",
  },
};

export default function BorrowerDashboard() {
  const { user } = useAuth();
  const toast = useToast();

  const [overview, setOverview] = useState(null);
  const [loadingData, setLoadingData] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [activeTab, setActiveTab] = useState(() => {
    if (typeof window === "undefined") return "overview";
    const tab = new URLSearchParams(window.location.search).get("tab");
    return tab && TAB_META[tab] ? tab : "overview";
  });

  const [dealSearch, setDealSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // New Deal modal
  const [newDealOpen, setNewDealOpen] = useState(false);
  const [dealForm, setDealForm] = useState(INITIAL_DEAL_FORM);
  const [submittingDeal, setSubmittingDeal] = useState(false);
  const [dealFeedback, setDealFeedback] = useState({ type: "", message: "" });

  // Document modal
  const [docDeal, setDocDeal] = useState(null);
  const [docForm, setDocForm] = useState(INITIAL_DOC_FORM);
  const [submittingDoc, setSubmittingDoc] = useState(false);
  const [docFeedback, setDocFeedback] = useState({ type: "", message: "" });

  // Razorpay repayment state
  const [checkoutCurrency, setCheckoutCurrency] = useState("INR");
  const [creatingOrderFor, setCreatingOrderFor] = useState(null);
  const [sandboxOrder, setSandboxOrder] = useState(null);
  const [verifyingPayment, setVerifyingPayment] = useState(false);

  useEffect(() => {
    if (!user || user.role !== "borrower") return;
    let active = true;

    apiFetch("/borrower/overview")
      .then((data) => {
        if (!active) return;
        setOverview(data);
      })
      .catch((err) => {
        if (!active) return;
        toast.error(err.message || "Unable to load borrower overview", { title: "Workspace error" });
      })
      .finally(() => {
        if (active) setLoadingData(false);
      });

    return () => {
      active = false;
    };
  }, [user, reloadKey, toast]);

  const deals = useMemo(() => overview?.deals ?? [], [overview]);
  const servicingLoans = useMemo(() => overview?.servicingLoans ?? [], [overview]);
  const transactions = useMemo(() => overview?.transactions ?? [], [overview]);
  const summary = overview?.summary ?? {};

  const openCovenantsCount = useMemo(
    () =>
      servicingLoans.reduce(
        (sum, loan) => sum + (loan.pendingCovenants?.length || 0),
        0
      ),
    [servicingLoans]
  );

  const unpaidInstallments = useMemo(() => {
    const rows = [];
    for (const loan of servicingLoans) {
      for (const item of loan.repaymentSchedule || []) {
        if (item.status !== "paid") {
          rows.push({ loan, item });
        }
      }
    }
    return rows.sort(
      (a, b) => new Date(a.item.dueDate).getTime() - new Date(b.item.dueDate).getTime()
    );
  }, [servicingLoans]);

  const filteredDeals = useMemo(() => {
    const q = dealSearch.trim().toLowerCase();
    return deals.filter((deal) => {
      if (statusFilter === "pending") {
        if (!["pending_review", "draft"].includes(deal.status)) return false;
      } else if (statusFilter === "other") {
        if (!["closed", "declined"].includes(deal.status)) return false;
      } else if (statusFilter !== "all" && deal.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return [deal.title, deal.dealCode, deal.location, deal.assetType].some((val) =>
        String(val || "").toLowerCase().includes(q)
      );
    });
  }, [deals, dealSearch, statusFilter]);

  const handleCloseNewDeal = useCallback(() => {
    setNewDealOpen(false);
    setDealFeedback({ type: "", message: "" });
  }, []);

  const handleCloseDocModal = useCallback(() => {
    setDocDeal(null);
    setDocFeedback({ type: "", message: "" });
    setDocForm(INITIAL_DOC_FORM);
  }, []);

  function handleDealChange(e) {
    const { name, value } = e.target;
    setDealForm((prev) => ({ ...prev, [name]: value }));
    if (dealFeedback.message) setDealFeedback({ type: "", message: "" });
  }

  async function handleDealSubmit(e) {
    e.preventDefault();
    setSubmittingDeal(true);
    setDealFeedback({ type: "", message: "" });
    try {
      const res = await apiFetch("/borrower/deals", {
        method: "POST",
        body: JSON.stringify({
          ...dealForm,
          borrowerName: dealForm.borrowerName.trim() || user?.name || "Borrower Entity",
        }),
      });
      setDealForm(INITIAL_DEAL_FORM);
      setNewDealOpen(false);
      setActiveTab("deals");
      toast.success(`Deal ${res.deal.dealCode} submitted for admin review.`, { title: "Deal submitted" });
      setReloadKey((k) => k + 1);
    } catch (err) {
      setDealFeedback({
        type: "error",
        message: err.message || "Could not submit deal",
      });
    } finally {
      setSubmittingDeal(false);
    }
  }

  async function handleDocSubmit(e) {
    e.preventDefault();
    if (!docDeal) return;
    setSubmittingDoc(true);
    setDocFeedback({ type: "", message: "" });
    try {
      await apiFetch(`/borrower/deals/${docDeal._id}/documents`, {
        method: "POST",
        body: JSON.stringify(docForm),
      });
      const dealCode = docDeal.dealCode;
      setDocForm(INITIAL_DOC_FORM);
      setDocDeal(null);
      toast.success(`Document metadata added to ${dealCode}'s Data Room.`, { title: "Document saved" });
    } catch (err) {
      setDocFeedback({
        type: "error",
        message: err.message || "Failed to add document metadata",
      });
    } finally {
      setSubmittingDoc(false);
    }
  }

  async function startRepaymentPayment(loan, item) {
    setCreatingOrderFor(item._id);
    try {
      const res = await apiFetch("/payments/razorpay/order", {
        method: "POST",
        body: JSON.stringify({
          type: "repayment",
          dealId: loan.dealId,
          repaymentItemId: item._id,
          currency: checkoutCurrency,
          note: `Installment #${item.installmentNumber} for ${loan.loanId}`,
        }),
      });

      const order = res.order;
      if (order.isLive) {
        await openLiveRazorpayCheckout({
          order,
          onSuccess: async (rzpResp) => {
            try {
              await apiFetch("/payments/razorpay/verify", {
                method: "POST",
                body: JSON.stringify({
                  razorpay_order_id: rzpResp.razorpay_order_id,
                  razorpay_payment_id: rzpResp.razorpay_payment_id,
                  razorpay_signature: rzpResp.razorpay_signature,
                }),
              });
              toast.success(
                `Installment #${item.installmentNumber} paid and verified via Razorpay!`,
                { title: "Payment verified" }
              );
              setReloadKey((k) => k + 1);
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
            setReloadKey((k) => k + 1);
          },
          onDismiss: () => {
            toast.warning("Checkout closed before payment was completed.", { title: "Checkout cancelled" });
          },
        });
      } else {
        setSandboxOrder(order);
      }
    } catch (err) {
      toast.error(err.message || "Unable to initiate repayment checkout", { title: "Checkout error" });
    } finally {
      setCreatingOrderFor(null);
    }
  }

  async function handleSandboxConfirm(method) {
    if (!sandboxOrder) return;
    setVerifyingPayment(true);
    try {
      const res = await apiFetch("/payments/razorpay/verify", {
        method: "POST",
        body: JSON.stringify({
          razorpay_order_id: sandboxOrder.orderId,
          sandboxConfirm: true,
          method,
        }),
      });
      setSandboxOrder(null);
      toast.success(
        `Repayment verified via Razorpay Sandbox! Receipt: ${res.transaction?.receipt || ""}`,
        { title: "Payment verified" }
      );
      setReloadKey((k) => k + 1);
    } catch (err) {
      toast.error(err.message || "Verification failed", { title: "Verification error" });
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
      toast.error(reason, { title: "Payment declined" });
      setReloadKey((k) => k + 1);
    } finally {
      setVerifyingPayment(false);
    }
  }

  const kpiItems = [
    {
      label: "Capital Raised",
      value: formatCurrency(summary.totalRaised ?? 0),
      subtext: `Across ${summary.associatedFacilities ?? deals.length} deals`,
      trend: (summary.totalRaised ?? 0) > 0 ? "up" : undefined,
      icon: Sparkles,
      sparkline: [2, 3, 3, 4, 5, 5, 6, 7],
      sparklineColor: "var(--accent-dot)",
    },
    {
      label: "Open Deals",
      value: String(summary.openDeals ?? 0),
      valueClassName:
        (summary.openDeals ?? 0) > 0
          ? "text-[var(--accent-positive-text)]"
          : "text-[var(--ink-primary)]",
      subtext: `${summary.pendingDeals ?? 0} pending review`,
      icon: FilePlus2,
      sparkline: [1, 2, 2, 3, 3, 4, 4, 5],
      sparklineColor: "var(--chart-line)",
    },
    {
      label: "Total Repaid",
      value: formatCurrency(summary.totalRepaidUsd ?? 0),
      valueClassName:
        (summary.totalRepaidUsd ?? 0) > 0
          ? "text-[var(--accent-positive-text)]"
          : "text-[var(--ink-primary)]",
      subtext: "Verified via Razorpay",
      trend: (summary.totalRepaidUsd ?? 0) > 0 ? "up" : undefined,
      icon: Receipt,
      sparkline: [2, 2, 3, 3, 4, 4, 5, 6],
      sparklineColor: "#5b8def",
    },
    {
      label: "Active Covenants",
      value: String(openCovenantsCount),
      valueClassName:
        openCovenantsCount > 0
          ? "text-[var(--accent-amber-text)]"
          : "text-[var(--ink-primary)]",
      subtext: `${servicingLoans.length} serviced loan${servicingLoans.length === 1 ? "" : "s"}`,
      icon: ShieldCheck,
      sparkline: [3, 2, 2, 3, 2, 3, 2, 2],
      sparklineColor: "#f09436",
    },
  ];

  const sidebarSections = [
    {
      label: "Origination",
      items: [
        { id: "overview", label: "Overview", icon: LayoutDashboard },
        { id: "deals", label: "My Deals", icon: FilePlus2, badge: deals.length },
      ],
    },
    {
      label: "Payments & Servicing",
      items: [
        {
          id: "repayments",
          label: "Repayments",
          icon: CalendarClock,
          badge: unpaidInstallments.length,
        },
        {
          id: "transactions",
          label: "Transactions",
          icon: Receipt,
          badge: transactions.length,
        },
        {
          id: "servicing",
          label: "Covenants",
          icon: ShieldCheck,
          badge: openCovenantsCount,
        },
      ],
    },
  ];

  const quickLinks = [
    { href: "/landing", label: "Guide & Features", icon: Sparkles },
    { href: "/marketplace", label: "Marketplace", icon: Compass },
    { href: "/data-room", label: "Data Rooms", icon: FolderOpen },
  ];

  const meta = TAB_META[activeTab] || TAB_META.overview;
  const nextDue = unpaidInstallments[0] || null;

  return (
    <ProtectedRoute role="borrower">
      <PortalShell
        roleLabel="Borrower"
        roleTone="bronze"
        sections={sidebarSections}
        quickLinks={quickLinks}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        title={meta.title}
        subtitle={meta.subtitle}
        sidebarAction={({ collapsed, closeMobile }) => (
          <button
            type="button"
            onClick={() => {
              setDealFeedback({ type: "", message: "" });
              setNewDealOpen(true);
              closeMobile();
            }}
            title={collapsed ? "Submit New Deal" : undefined}
            className={`btn-m3-primary w-full text-xs font-semibold ${
              collapsed ? "h-10 w-10 p-0" : "py-2.5 px-4"
            }`}
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span>New Deal</span>}
          </button>
        )}
      >
        <div className="space-y-5">
          {loadingData ? (
            <div className="m3-card h-64 animate-pulse" />
          ) : (
            <>
              {activeTab === "overview" && (
                <section role="tabpanel" aria-labelledby="portal-tab-overview" className="space-y-5">
                  <KpiStrip items={kpiItems} ariaLabel="Borrower summary metrics" />

                  {nextDue && (
                    <div className="dash-card overflow-hidden p-5 sm:p-6">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <StatusPill tone={getRepaymentTone(nextDue.item.status)} className="capitalize">
                              {nextDue.item.status.replace(/_/g, " ")}
                            </StatusPill>
                            <span className="font-mono text-xs font-semibold text-[var(--accent-positive-text)]">
                              {nextDue.loan.loanId} · Installment #{nextDue.item.installmentNumber}
                            </span>
                          </div>
                          <h2 className="mt-2 text-base font-bold text-[var(--ink-primary)]">
                            {nextDue.loan.dealName}
                          </h2>
                          <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                            Due {formatDate(nextDue.item.dueDate)} · Remaining balance:{" "}
                            <strong className="text-[var(--ink-primary)]">
                              {formatCurrencyExact(
                                Math.max(
                                  0,
                                  Number(nextDue.item.expectedTotal) -
                                    Number(nextDue.item.actualReceived || 0)
                                )
                              )}
                            </strong>
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={creatingOrderFor === nextDue.item._id}
                            onClick={() => startRepaymentPayment(nextDue.loan, nextDue.item)}
                            className="btn-m3-razorpay px-5 py-2.5 text-xs font-semibold"
                          >
                            <CreditCard className="h-4 w-4" aria-hidden="true" />
                            {creatingOrderFor === nextDue.item._id
                              ? "Preparing..."
                              : "Pay with Razorpay"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveTab("repayments")}
                            className="btn-m3-outlined px-4 py-2.5 text-xs"
                          >
                            Schedule
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {overview?.notice && (
                    <p role="note" className="flex items-start gap-2 px-1 text-xs text-[#757882]">
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#5e3bee]" aria-hidden="true" />
                      <span>{overview.notice}</span>
                    </p>
                  )}

                  {deals.length === 0 ? (
                    <EmptyState
                      icon={FilePlus2}
                      title="No financing deals yet"
                      description="Submit your first property-backed credit deal for admin verification and Marketplace publishing."
                      action={
                        <button
                          type="button"
                          onClick={() => setNewDealOpen(true)}
                          className="btn-m3-primary px-5 py-2.5 text-sm font-semibold"
                        >
                          <Plus className="h-4 w-4" aria-hidden="true" />
                          Submit a deal
                        </button>
                      }
                    />
                  ) : (
                    <div className="m3-card overflow-hidden">
                      <div className="flex items-center justify-between border-b border-[#ececf1] px-5 py-4">
                        <h2 className="text-sm font-semibold text-[#141416]">Recent Deals</h2>
                        <button
                          type="button"
                          onClick={() => setActiveTab("deals")}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#5e3bee] hover:text-[#4b29d6]"
                        >
                          View all
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <ul className="divide-y divide-[#f2f2f6]">
                        {deals.slice(0, 4).map((deal) => {
                          const statusMeta = getDealStatusMeta(deal.status);
                          const progress = calculateFundingProgress(deal.fundedAmount, deal.targetAmount);
                          return (
                            <li key={deal._id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 hover:bg-[#f8f6ff]">
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-[11px] font-semibold text-[#5e3bee]">
                                    {deal.dealCode}
                                  </span>
                                  <StatusPill tone={statusMeta.tone}>{statusMeta.label}</StatusPill>
                                </div>
                                <p className="mt-0.5 truncate text-sm font-medium text-[#141416]">
                                  {deal.title}
                                </p>
                              </div>
                              <div className="w-44 shrink-0">
                                <div className="flex justify-between text-xs tabular-nums">
                                  <span className="text-[var(--ink-secondary)]">{formatCurrency(deal.fundedAmount)}</span>
                                  <span className="font-semibold text-[var(--ink-primary)]">{progress.toFixed(0)}%</span>
                                </div>
                                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--surface-inset)]">
                                  <div
                                    className="h-full rounded-full bg-[var(--accent-lime)] transition-all duration-300"
                                    style={{ width: `${progress}%` }}
                                  />
                                </div>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                </section>
              )}

              {activeTab === "deals" && (
                <section role="tabpanel" aria-labelledby="portal-tab-deals" className="space-y-4">
                  {deals.length === 0 ? (
                    <EmptyState
                      icon={FilePlus2}
                      title="No financing deals submitted"
                      description="Create a deal proposal to enter admin verification."
                      action={
                        <button type="button" onClick={() => setNewDealOpen(true)} className="btn-m3-primary px-5 py-2.5 text-sm">
                          <Plus className="h-4 w-4" aria-hidden="true" />
                          Submit a deal
                        </button>
                      }
                    />
                  ) : (
                    <>
                      <search className="flex flex-wrap items-center justify-between gap-3">
                        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
                          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9ca3af]" />
                          <input
                            type="search"
                            value={dealSearch}
                            onChange={(e) => setDealSearch(e.target.value)}
                            placeholder="Search deal code, title, or city..."
                            className="w-full rounded-full border border-[#e2e2ea] bg-white py-2 pl-9 pr-3 text-sm text-[#141416] focus:border-[#5e3bee]"
                          />
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {[
                            { id: "all", label: "All" },
                            { id: "open", label: "Open" },
                            { id: "pending", label: "Pending" },
                            { id: "funded", label: "Funded" },
                            { id: "other", label: "Other" },
                          ].map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setStatusFilter(opt.id)}
                              className={
                                statusFilter === opt.id
                                  ? "btn-m3-navy px-3.5 py-1.5 text-xs"
                                  : "btn-m3-outlined px-3.5 py-1.5 text-xs"
                              }
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </search>

                      <div className="m3-card overflow-hidden">
                        <ul className="divide-y divide-[#f2f2f6]">
                          {filteredDeals.map((deal) => {
                            const statusMeta = getDealStatusMeta(deal.status);
                            const progress = calculateFundingProgress(deal.fundedAmount, deal.targetAmount);
                            return (
                              <li key={deal._id} className="px-5 py-4 hover:bg-[#f8f6ff]">
                                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="font-mono text-[11px] font-semibold text-[#5e3bee]">
                                        {deal.dealCode}
                                      </span>
                                      <StatusPill tone={statusMeta.tone}>{statusMeta.label}</StatusPill>
                                      <span className="text-[11px] text-[#757882]">
                                        {formatAssetType(deal.assetType)}
                                      </span>
                                    </div>
                                    <h2 className="mt-1 text-sm font-semibold text-[#141416]">
                                      {deal.title}
                                    </h2>
                                    <p className="mt-0.5 text-xs text-[#757882]">
                                      {deal.location} · {deal.targetAPY}% APY · {deal.durationMonths} mo · {deal.LTV}% LTV
                                    </p>
                                  </div>

                                  <div className="w-full shrink-0 lg:w-48">
                                    <div className="flex justify-between text-xs tabular-nums">
                                      <span className="text-[#5c5f66]">
                                        {formatCurrency(deal.fundedAmount)} / {formatCurrency(deal.targetAmount)}
                                      </span>
                                      <span className="font-semibold text-[#141416]">{progress.toFixed(0)}%</span>
                                    </div>
                                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#eaf0f2]">
                                      <div className="h-full rounded-full progress-shine progress-shine bg-[linear-gradient(90deg,_#5e3bee_0%,_#8b6dff_100%)]" style={{ width: `${progress}%` }} />
                                    </div>
                                  </div>

                                  <div className="flex shrink-0 flex-wrap gap-2">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setDocFeedback({ type: "", message: "" });
                                        setDocForm(INITIAL_DOC_FORM);
                                        setDocDeal(deal);
                                      }}
                                      className="btn-m3-outlined px-3 py-1.5 text-xs"
                                    >
                                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                      Document
                                    </button>
                                    <Link
                                      href={`/marketplace/${deal._id}/data-room`}
                                      className="btn-m3-tonal px-3 py-1.5 text-xs"
                                    >
                                      <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                                      Data Room
                                    </Link>
                                    {deal.status === "open" && (
                                      <Link href={`/marketplace/${deal._id}`} className="btn-m3-primary px-3 py-1.5 text-xs">
                                        Live
                                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                                      </Link>
                                    )}
                                  </div>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    </>
                  )}
                </section>
              )}

              {activeTab === "repayments" && (
                <section role="tabpanel" aria-labelledby="portal-tab-repayments" className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-[#757882]">
                      Pay any scheduled installment using Razorpay Checkout. Verified payments automatically update your loan balance and notify operations.
                    </p>
                    <select
                      aria-label="Checkout currency"
                      value={checkoutCurrency}
                      onChange={(e) => setCheckoutCurrency(e.target.value)}
                      className="rounded-full border border-[#e2e2ea] bg-white px-4 py-1.5 text-xs font-medium text-[#141416]"
                    >
                      <option value="INR">Pay in INR (₹)</option>
                      <option value="USD">Pay in USD ($)</option>
                    </select>
                  </div>

                  {servicingLoans.length === 0 ? (
                    <EmptyState
                      icon={CalendarClock}
                      title="No repayment schedules yet"
                      description="Once one of your deals is funded and enrolled in Loan Servicing, installments will appear here for Razorpay payment."
                    />
                  ) : (
                    <div className="space-y-5">
                      {servicingLoans.map((loan) => (
                        <article key={loan.loanId} className="m3-card overflow-hidden">
                          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ececf1] px-5 py-4">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-xs font-semibold text-[#5e3bee]">
                                  {loan.loanId}
                                </span>
                                <StatusPill tone={getLoanStatusTone(loan.loanStatus)} className="capitalize">
                                  {String(loan.loanStatus || "").replace(/_/g, " ")}
                                </StatusPill>
                              </div>
                              <h2 className="mt-1 text-base font-semibold text-[#141416]">
                                {loan.dealName}
                              </h2>
                            </div>
                            <div className="text-right tabular-nums">
                              <p className="text-[11px] uppercase tracking-wider text-[#757882]">Outstanding</p>
                              <p className="text-lg font-semibold text-[#141416]">
                                {formatCurrency(loan.outstandingAmount)}
                              </p>
                            </div>
                          </div>

                          <div className="dash-table-wrap">
                            <table className="dash-table">
                              <thead>
                                <tr className="border-b border-[#ececf1] text-[11px] font-semibold uppercase tracking-wider text-[#757882]">
                                  <th scope="col" className="px-5 py-3">Installment</th>
                                  <th scope="col" className="px-4 py-3">Due Date</th>
                                  <th scope="col" className="px-4 py-3">Expected</th>
                                  <th scope="col" className="px-4 py-3">Paid</th>
                                  <th scope="col" className="px-4 py-3">Status</th>
                                  <th scope="col" className="px-5 py-3 text-right">Action</th>
                                </tr>
                              </thead>
                              <tbody>
                                {(loan.repaymentSchedule || []).map((item) => {
                                  const remaining = Math.max(
                                    0,
                                    Number(item.expectedTotal) - Number(item.actualReceived || 0)
                                  );
                                  return (
                                    <tr key={item._id} className="border-b border-[#f2f2f6] last:border-b-0">
                                      <th scope="row" className="px-5 py-3 font-mono text-xs font-semibold text-[#141416]">
                                        #{item.installmentNumber}
                                      </th>
                                      <td data-label="Due Date" className="px-4 py-3 text-xs text-[#5c5f66]">
                                        {formatDate(item.dueDate)}
                                      </td>
                                      <td data-label="Expected" className="px-4 py-3 text-xs font-semibold tabular-nums text-[#141416]">
                                        {formatCurrencyExact(item.expectedTotal)}
                                      </td>
                                      <td data-label="Paid" className="px-4 py-3 text-xs tabular-nums text-[#146c43]">
                                        {formatCurrencyExact(item.actualReceived || 0)}
                                      </td>
                                      <td data-label="Status" className="px-4 py-3">
                                        <StatusPill tone={getRepaymentTone(item.status)} className="capitalize">
                                          {item.status.replace(/_/g, " ")}
                                        </StatusPill>
                                      </td>
                                      <td data-label="Action" className="px-5 py-3 text-right">
                                        {item.status === "paid" || remaining <= 0 ? (
                                          <span className="font-mono text-[11px] text-[#757882]">
                                            {item.referenceCode || "Settled"}
                                          </span>
                                        ) : (
                                          <button
                                            type="button"
                                            disabled={creatingOrderFor === item._id}
                                            onClick={() => startRepaymentPayment(loan, item)}
                                            className="btn-m3-razorpay px-3.5 py-1.5 text-xs font-semibold"
                                          >
                                            <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                                            {creatingOrderFor === item._id ? "Opening..." : "Pay"}
                                          </button>
                                        )}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {activeTab === "transactions" && (
                <section role="tabpanel" aria-labelledby="portal-tab-transactions" className="space-y-5">
                  <BorrowerPayoutDetailsCard />
                  <TransactionLedgerTable
                    transactions={transactions}
                    emptyTitle="No repayment transactions yet"
                    emptyDescription="Installment payments and loan disbursements processed through Razorpay will appear here with downloadable receipts."
                  />
                </section>
              )}

              {activeTab === "servicing" && (
                <section role="tabpanel" aria-labelledby="portal-tab-servicing" className="space-y-4">
                  {servicingLoans.length === 0 ? (
                    <EmptyState
                      icon={ShieldCheck}
                      title="No funded loans in servicing"
                      description="Covenant obligations and servicing messages appear once a deal is funded."
                    />
                  ) : (
                    servicingLoans.map((loan) => (
                      <article key={loan.loanId} className="m3-card p-5 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="font-mono text-xs font-semibold text-[#5e3bee]">
                              {loan.loanId}
                            </span>
                            <h2 className="text-base font-semibold text-[#141416]">{loan.dealName}</h2>
                          </div>
                          <StatusPill tone={getLoanStatusTone(loan.loanStatus)} className="capitalize">
                            {String(loan.loanStatus || "").replace(/_/g, " ")}
                          </StatusPill>
                        </div>

                        {loan.pendingCovenants?.length > 0 && (
                          <div>
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#757882]">
                              Covenants Requiring Attention
                            </p>
                            <div className="mt-2 flex flex-wrap gap-2">
                              {loan.pendingCovenants.map((cov, idx) => (
                                <StatusPill key={idx} tone={cov.status === "violated" ? "red" : "amber"} className="capitalize">
                                  {cov.name}: {cov.status}
                                </StatusPill>
                              ))}
                            </div>
                          </div>
                        )}

                        {loan.communications?.length > 0 && (
                          <ul className="divide-y divide-[#f2f2f6] rounded-xl border border-[#ececf1]">
                            {loan.communications.map((msg) => (
                              <li key={msg._id} className="px-4 py-3 text-xs">
                                <div className="flex justify-between gap-2">
                                  <p className="font-semibold text-[#141416]">{msg.subject}</p>
                                  {msg.loggedAt && (
                                    <span className="text-[#757882]">{formatDate(msg.loggedAt)}</span>
                                  )}
                                </div>
                                <p className="mt-1 text-[#5c5f66]">{msg.message}</p>
                              </li>
                            ))}
                          </ul>
                        )}

                        {!loan.pendingCovenants?.length && !loan.communications?.length && (
                          <p className="text-xs text-[#757882]">
                            No open covenant items or servicing messages.
                          </p>
                        )}
                      </article>
                    ))
                  )}
                </section>
              )}
            </>
          )}
        </div>

        {/* New Deal Modal */}
        <ModalDialog
          open={newDealOpen}
          onClose={handleCloseNewDeal}
          title="New Financing Deal"
          subtitle="Proposals enter Pending Review until approved by an Administrator."
          maxWidthClass="max-w-2xl"
        >
          <form onSubmit={handleDealSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="deal-title" className={LABEL_CLASS}>Deal title *</label>
                <input id="deal-title" name="title" type="text" required minLength={4} value={dealForm.title} onChange={handleDealChange} placeholder="e.g. Seattle Mixed-Use Bridge Facility" className={INPUT_CLASS} />
              </div>
              <div>
                <label htmlFor="deal-borrower-name" className={LABEL_CLASS}>Borrowing entity name</label>
                <input id="deal-borrower-name" name="borrowerName" type="text" value={dealForm.borrowerName} onChange={handleDealChange} placeholder={user?.name || "Entity LLC"} className={INPUT_CLASS} />
              </div>
              <div>
                <label htmlFor="deal-asset-type" className={LABEL_CLASS}>Asset class *</label>
                <select id="deal-asset-type" name="assetType" value={dealForm.assetType} onChange={handleDealChange} className={INPUT_CLASS}>
                  <option value="multifamily">Multifamily</option>
                  <option value="commercial">Commercial</option>
                  <option value="residential">Residential</option>
                  <option value="industrial">Industrial</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="deal-location" className={LABEL_CLASS}>Property location *</label>
                <input id="deal-location" name="location" type="text" required value={dealForm.location} onChange={handleDealChange} placeholder="e.g. Bengaluru, India" className={INPUT_CLASS} />
              </div>
              <div>
                <label htmlFor="deal-target" className={LABEL_CLASS}>Target raise (USD) *</label>
                <input id="deal-target" name="targetAmount" type="number" min="100" required value={dealForm.targetAmount} onChange={handleDealChange} className={INPUT_CLASS} />
              </div>
              <div>
                <label htmlFor="deal-min" className={LABEL_CLASS}>Min allocation (USD) *</label>
                <input id="deal-min" name="minimumInvestment" type="number" min="1" required value={dealForm.minimumInvestment} onChange={handleDealChange} className={INPUT_CLASS} />
              </div>
              <div>
                <label htmlFor="deal-apy" className={LABEL_CLASS}>Target APY (%) *</label>
                <input id="deal-apy" name="targetAPY" type="number" step="0.05" min="0.1" max="50" required value={dealForm.targetAPY} onChange={handleDealChange} className={INPUT_CLASS} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="deal-duration" className={LABEL_CLASS}>Term (mo) *</label>
                  <input id="deal-duration" name="durationMonths" type="number" min="1" max="360" required value={dealForm.durationMonths} onChange={handleDealChange} className={INPUT_CLASS} />
                </div>
                <div>
                  <label htmlFor="deal-ltv" className={LABEL_CLASS}>LTV (%) *</label>
                  <input id="deal-ltv" name="LTV" type="number" step="0.1" min="1" max="100" required value={dealForm.LTV} onChange={handleDealChange} className={INPUT_CLASS} />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="deal-description" className={LABEL_CLASS}>Summary &amp; collateral description</label>
                <textarea id="deal-description" name="description" rows={3} value={dealForm.description} onChange={handleDealChange} className={INPUT_CLASS} />
              </div>
            </div>

            {dealFeedback.message && (
              <p role="alert" className="rounded-xl border border-[#f5c6c3] bg-[#fef2f2] px-3.5 py-2.5 text-xs text-[#b91c1c]">
                {dealFeedback.message}
              </p>
            )}

            <div className="flex justify-end gap-2 border-t border-[#f2f2f6] pt-4">
              <button type="button" onClick={handleCloseNewDeal} className="btn-m3-outlined px-4 py-2 text-xs">Cancel</button>
              <button type="submit" disabled={submittingDeal} className="btn-m3-primary px-5 py-2 text-xs font-semibold">
                {submittingDeal ? "Submitting..." : "Submit for review"}
              </button>
            </div>
          </form>
        </ModalDialog>

        {/* Attach Document Modal */}
        <ModalDialog
          open={Boolean(docDeal)}
          onClose={handleCloseDocModal}
          title="Attach Document Metadata"
          subtitle={docDeal ? `${docDeal.dealCode} · ${docDeal.title}` : undefined}
          maxWidthClass="max-w-lg"
        >
          <form onSubmit={handleDocSubmit} className="space-y-4">
            <div>
              <label htmlFor="borrower-doc-title" className={LABEL_CLASS}>Document title *</label>
              <input id="borrower-doc-title" type="text" required value={docForm.title} onChange={(e) => setDocForm((p) => ({ ...p, title: e.target.value }))} placeholder="e.g. Q4 Property Appraisal" className={INPUT_CLASS} />
            </div>
            <div>
              <label htmlFor="borrower-doc-category" className={LABEL_CLASS}>Category *</label>
              <select id="borrower-doc-category" value={docForm.category} onChange={(e) => setDocForm((p) => ({ ...p, category: e.target.value }))} className={INPUT_CLASS}>
                <option value="loan_summary">Loan Summary</option>
                <option value="property">Property</option>
                <option value="financial">Financial</option>
                <option value="legal">Legal</option>
                <option value="due_diligence">Due Diligence</option>
                <option value="monthly_financial">Monthly Financial Statement</option>
                <option value="quarterly_report">Quarterly Borrower Report</option>
                <option value="bank_statement">Bank Statement / Payment Evidence</option>
                <option value="valuation_update">Property Valuation Update</option>
                <option value="insurance">Insurance Document</option>
                <option value="inspection_report">Inspection Report</option>
                <option value="compliance_certificate">Compliance Certificate</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label htmlFor="borrower-doc-filename" className={LABEL_CLASS}>Placeholder filename *</label>
              <input id="borrower-doc-filename" type="text" required value={docForm.fileName} onChange={(e) => setDocForm((p) => ({ ...p, fileName: e.target.value }))} placeholder="e.g. appraisal-demo.pdf" className={INPUT_CLASS} />
            </div>
            <div>
              <label htmlFor="borrower-doc-desc" className={LABEL_CLASS}>Short description</label>
              <textarea id="borrower-doc-desc" rows={2} value={docForm.description} onChange={(e) => setDocForm((p) => ({ ...p, description: e.target.value }))} className={INPUT_CLASS} />
            </div>
            {docFeedback.message && (
              <p role="alert" className="rounded-xl border border-[#f5c6c3] bg-[#fef2f2] px-3.5 py-2.5 text-xs text-[#b91c1c]">
                {docFeedback.message}
              </p>
            )}
            <div className="flex justify-end gap-2 border-t border-[#f2f2f6] pt-4">
              <button type="button" onClick={handleCloseDocModal} className="btn-m3-outlined px-4 py-2 text-xs">Cancel</button>
              <button type="submit" disabled={submittingDoc} className="btn-m3-primary px-5 py-2 text-xs font-semibold">
                {submittingDoc ? "Saving..." : "Save metadata"}
              </button>
            </div>
          </form>
        </ModalDialog>

        {/* Razorpay Sandbox Checkout Modal */}
        <RazorpayCheckoutModal
          open={Boolean(sandboxOrder)}
          order={sandboxOrder}
          busy={verifyingPayment}
          onClose={() => setSandboxOrder(null)}
          onConfirm={handleSandboxConfirm}
          onSimulateFailure={handleSandboxFailure}
        />
      </PortalShell>
    </ProtectedRoute>
  );
}
