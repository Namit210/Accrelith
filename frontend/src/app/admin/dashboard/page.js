"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import ProtectedRoute from "@/components/ProtectedRoute";
import AdminDealVerificationPanel from "@/components/AdminDealVerificationPanel";
import AdminLoanServicingPanel from "@/components/AdminLoanServicingPanel";
import AdminRepaymentManagementPanel from "@/components/repayments/AdminRepaymentManagementPanel";
import AdminTokenSeriesPanel from "@/components/AdminTokenSeriesPanel";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import {
  calculateFundingProgress,
  formatAssetType,
  formatCurrency,
  formatDate,
  formatDocCategory,
} from "@/lib/formatters";

const STATUS_CHIP = {
  pending_review: "bg-[#fef7e0] text-[#b06000]",
  draft: "bg-[#f1f3f4] text-[#5c5f66]",
  open: "bg-[#e8f6ee] text-[#16794c]",
  funded: "bg-[#f2ecff] text-[#4b29d6]",
  closed: "bg-[#f1f3f4] text-[#5c5f66]",
  declined: "bg-[#fce8e6] text-[#c5221f]",
};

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

const SIDEBAR_TABS = [
  { id: "overview", label: "Overview" },
  { id: "verification", label: "Deal Verification" },
  { id: "servicing", label: "Loan Servicing" },
  { id: "repayments", label: "Repayment Management" },
  { id: "deals", label: "Deals Pipeline" },
  { id: "create", label: "Create Deal" },
  { id: "users", label: "Users" },
];

function TabIcon({ id }) {
  if (id === "overview") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 fill-current">
        <path d="M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z" />
      </svg>
    );
  }
  if (id === "verification") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 fill-current">
        <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16l-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z" />
      </svg>
    );
  }
  if (id === "servicing") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 fill-current">
        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z" />
      </svg>
    );
  }
  if (id === "repayments") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 fill-current">
        <path d="M21 7H3V5h18v2zm0 4H3v2h18v-2zm-8 4H3v2h10v-2zm5.5 0l-3.5 3.5 1.4 1.4 1.1-1.1V22h2v-3.2l1.1 1.1 1.4-1.4-3.5-3.5z" />
      </svg>
    );
  }
  if (id === "deals") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 fill-current">
        <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z" />
      </svg>
    );
  }
  if (id === "create") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 fill-current">
        <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 fill-current">
      <path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5s-3 1.34-3 3 1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z" />
    </svg>
  );
}

export default function AdminDashboard() {
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState("overview");
  const [overview, setOverview] = useState(null);
  const [loadingData, setLoadingData] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState("");
  const [actionNotice, setActionNotice] = useState({ type: "", message: "" });

  // Deals filter
  const [dealSearch, setDealSearch] = useState("");
  const [dealStatusFilter, setDealStatusFilter] = useState("all");

  // Users filter
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState("all");

  // Create Deal form
  const [dealForm, setDealForm] = useState(INITIAL_DEAL_FORM);
  const [creatingDeal, setCreatingDeal] = useState(false);

  // Deal actions & documents
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [busyDealId, setBusyDealId] = useState(null);
  const [managingDocsDeal, setManagingDocsDeal] = useState(null);
  const [managingSeriesDeal, setManagingSeriesDeal] = useState(null);
  const [verificationFocusDealId, setVerificationFocusDealId] = useState(null);
  const [servicingFocusDealId, setServicingFocusDealId] = useState(null);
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
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || "Unable to load admin overview");
      })
      .finally(() => {
        if (active) setLoadingData(false);
      });

    return () => {
      active = false;
    };
  }, [user, reloadKey]);

  const deals = useMemo(() => overview?.deals ?? [], [overview]);
  const users = useMemo(() => overview?.users ?? [], [overview]);
  const statusMap = overview?.summary?.dealsByStatus ?? {};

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
        String(v ?? "")
          .toLowerCase()
          .includes(q)
      );
    });
  }, [deals, dealSearch, dealStatusFilter]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (userRoleFilter !== "all" && u.role !== userRoleFilter) return false;
      if (!q) return true;
      return [u.name, u.email, u.role].some((v) =>
        String(v ?? "")
          .toLowerCase()
          .includes(q)
      );
    });
  }, [users, userSearch, userRoleFilter]);

  async function handleStatusChange(dealId, newStatus) {
    setBusyDealId(dealId);
    setActionNotice({ type: "", message: "" });
    try {
      const res = await apiFetch(`/admin/deals/${dealId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: newStatus }),
      });
      setActionNotice({
        type: "success",
        message: `${res.deal.dealCode} updated to ${newStatus.replace("_", " ")}.`,
      });
      setReloadKey((k) => k + 1);
    } catch (err) {
      setActionNotice({
        type: "error",
        message: err.message || "Failed to update deal status",
      });
    } finally {
      setBusyDealId(null);
    }
  }

  async function handleDeleteDeal(dealId) {
    setBusyDealId(dealId);
    setActionNotice({ type: "", message: "" });
    try {
      await apiFetch(`/admin/deals/${dealId}`, { method: "DELETE" });
      setConfirmDeleteId(null);
      if (managingDocsDeal?._id === dealId) {
        setManagingDocsDeal(null);
        setDealDocs([]);
      }
      if (managingSeriesDeal?._id === dealId) {
        setManagingSeriesDeal(null);
      }
      setActionNotice({
        type: "success",
        message: "Deal and associated demo records deleted.",
      });
      setReloadKey((k) => k + 1);
    } catch (err) {
      setActionNotice({
        type: "error",
        message: err.message || "Failed to delete deal",
      });
    } finally {
      setBusyDealId(null);
    }
  }

  async function handleCreateDeal(e) {
    e.preventDefault();
    setCreatingDeal(true);
    setActionNotice({ type: "", message: "" });
    try {
      const res = await apiFetch("/admin/deals", {
        method: "POST",
        body: JSON.stringify(dealForm),
      });
      setDealForm(INITIAL_DEAL_FORM);
      setActionNotice({
        type: "success",
        message: `Created ${res.deal.dealCode} (${res.deal.status}).`,
      });
      setReloadKey((k) => k + 1);
      setActiveTab("deals");
    } catch (err) {
      setActionNotice({
        type: "error",
        message: err.message || "Failed to create deal",
      });
    } finally {
      setCreatingDeal(false);
    }
  }

  async function openDocsPanel(deal) {
    if (managingDocsDeal?._id === deal._id) {
      setManagingDocsDeal(null);
      setDealDocs([]);
      return;
    }
    setManagingDocsDeal(deal);
    setLoadingDocs(true);
    try {
      const res = await apiFetch(`/admin/deals/${deal._id}/documents`);
      setDealDocs(res.documents ?? []);
    } catch (err) {
      setActionNotice({
        type: "error",
        message: err.message || "Failed to load deal documents",
      });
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
      setReloadKey((k) => k + 1);
    } catch (err) {
      setActionNotice({
        type: "error",
        message: err.message || "Failed to create document metadata",
      });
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
      setReloadKey((k) => k + 1);
    } catch (err) {
      setActionNotice({
        type: "error",
        message: err.message || "Failed to update document",
      });
    }
  }

  return (
    <ProtectedRoute role="admin">
      <main className="flex-1 bg-[radial-gradient(ellipse_at_top,_#efe7ff_0%,_#faf9fd_40%)]">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-start">
          {/* Navigation Rail / Sidebar */}
          <aside className="w-full shrink-0 md:sticky md:top-20 md:w-60">
            <div className="rounded-3xl border border-[#ececf1] bg-white p-3 shadow-[0_8px_24px_rgba(20,20,22,0.03)]">
              <div className="px-3 pb-3 pt-2">
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#757882]">
                  Admin Workspace
                </p>
                <p className="mt-0.5 truncate text-sm font-medium text-[#141416]">
                  {user?.name ?? "Administrator"}
                </p>
              </div>

              <div
                role="tablist"
                aria-label="Admin sections"
                className="flex gap-1.5 overflow-x-auto pb-1 md:flex-col md:overflow-visible md:pb-0"
              >
                {SIDEBAR_TABS.map((tab) => {
                  const selected = activeTab === tab.id;
                  const vc = overview?.summary?.verificationCounts;
                  const openVerificationCount = vc
                    ? (vc.pending_verification || 0) +
                      (vc.in_review || 0) +
                      (vc.more_info_required || 0)
                    : 0;
                  const ss = overview?.summary?.servicingSummary;
                  const badgeCount =
                    tab.id === "verification"
                      ? openVerificationCount
                      : tab.id === "servicing"
                        ? (ss?.totalLoans ?? 0)
                        : tab.id === "deals"
                          ? deals.length
                          : tab.id === "users"
                            ? users.length
                            : null;

                  return (
                    <button
                      key={tab.id}
                      id={`admin-tab-${tab.id}`}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex shrink-0 items-center justify-between gap-3 rounded-full px-4 py-2.5 text-sm font-medium transition ${
                        selected
                          ? "bg-[#f2ecff] text-[#4b29d6]"
                          : "text-[#5c5f66] hover:bg-[#f7f5fc] hover:text-[#141416]"
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <TabIcon id={tab.id} />
                        <span>{tab.label}</span>
                      </span>
                      {badgeCount !== null && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs ${
                            selected
                              ? "bg-white text-[#4b29d6]"
                              : "bg-[#faf9fd] text-[#5c5f66]"
                          }`}
                        >
                          {badgeCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>

          {/* Main Content Area */}
          <div className="min-w-0 flex-1 space-y-6">
            {activeTab !== "repayments" && (
              <div className="flex flex-wrap items-center justify-between gap-3 px-1">
                <div>
                  <h1 className="text-2xl font-semibold text-[#141416] sm:text-3xl">
                    {SIDEBAR_TABS.find((t) => t.id === activeTab)?.label}
                  </h1>
                  <p className="mt-1 text-sm text-[#5c5f66]">
                    Manage deal approvals, data-room metadata, and platform accounts.
                  </p>
                </div>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-2xl border border-[#f6aea9] bg-[#fce8e6] px-4 py-3 text-sm text-[#c5221f]"
              >
                {error}
              </div>
            )}

            {actionNotice.message && (
              <div
                role={actionNotice.type === "error" ? "alert" : "status"}
                className={`rounded-2xl border px-4 py-3 text-sm ${
                  actionNotice.type === "error"
                    ? "border-[#f6aea9] bg-[#fce8e6] text-[#c5221f]"
                    : "border-[#ceead6] bg-[#e8f6ee] text-[#16794c]"
                }`}
              >
                {actionNotice.message}
              </div>
            )}

            {/* TAB 1: OVERVIEW */}
            <section
              role="tabpanel"
              aria-labelledby="admin-tab-overview"
              hidden={activeTab !== "overview"}
              className="space-y-6"
            >
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl bg-[linear-gradient(135deg,_#6d4aff_0%,_#4b29d6_100%)] p-5 text-white shadow-[0_14px_30px_rgba(98,60,234,0.2)]">
                  <p className="text-xs font-medium text-white/80">
                    Simulated Volume
                  </p>
                  <p className="mt-2 text-3xl font-semibold">
                    {formatCurrency(overview?.summary?.simulatedInvestmentsVolume ?? 0)}
                  </p>
                  <p className="mt-1 text-xs text-white/80">
                    {overview?.summary?.simulatedInvestmentsCount ?? 0} demo allocations
                  </p>
                </div>

                <div className="rounded-2xl border border-[#ececf1] bg-white p-5">
                  <p className="text-xs font-medium text-[#757882]">Pending Review</p>
                  <p className="mt-2 text-3xl font-semibold text-[#b06000]">
                    {statusMap.pending_review ?? 0}
                  </p>
                  <p className="mt-1 text-xs text-[#757882]">Awaiting approval</p>
                </div>

                <div className="rounded-2xl border border-[#ececf1] bg-white p-5">
                  <p className="text-xs font-medium text-[#757882]">Open Deals</p>
                  <p className="mt-2 text-3xl font-semibold text-[#16794c]">
                    {statusMap.open ?? 0}
                  </p>
                  <p className="mt-1 text-xs text-[#757882]">
                    of {overview?.summary?.totalDeals ?? 0} total •{" "}
                    {overview?.summary?.activeTokenSeriesCount ?? 0} demo token series
                  </p>
                </div>

                <div className="rounded-2xl border border-[#ececf1] bg-white p-5">
                  <p className="text-xs font-medium text-[#757882]">
                    Registered Users
                  </p>
                  <p className="mt-2 text-3xl font-semibold text-[#5e3bee]">
                    {overview?.summary?.registeredUsers ?? 0}
                  </p>
                  <p className="mt-1 text-xs text-[#757882]">
                    {overview?.summary?.publishedDocuments ?? 0} published docs
                  </p>
                </div>
              </div>

              <div className="rounded-3xl border border-[#ececf1] bg-white p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-[#141416]">
                      Approval Queue
                    </h2>
                    <p className="mt-0.5 text-sm text-[#5c5f66]">
                      Borrower submissions waiting to be published to the marketplace.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("deals")}
                    className="rounded-full border border-[#e2e2ea] px-4 py-2 text-xs font-medium text-[#5e3bee] hover:bg-[#f2ecff]"
                  >
                    View all deals
                  </button>
                </div>

                {loadingData ? (
                  <p className="mt-5 text-sm text-[#757882]">Loading...</p>
                ) : pendingDeals.length === 0 ? (
                  <p className="mt-5 rounded-2xl bg-[#faf9fd] p-5 text-sm text-[#5c5f66]">
                    No deals pending review. All submissions have been processed.
                  </p>
                ) : (
                  <ul className="mt-4 divide-y divide-[#ececf1]">
                    {pendingDeals.map((deal) => (
                      <li
                        key={deal._id}
                        className="flex flex-wrap items-center justify-between gap-4 py-4"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-medium text-[#5e3bee]">
                              {deal.dealCode}
                            </span>
                            <span className="text-sm font-medium text-[#141416]">
                              {deal.title}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[#5c5f66]">
                            {deal.borrowerName} • {formatCurrency(deal.targetAmount)} •{" "}
                            {deal.targetAPY}% target APY
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setVerificationFocusDealId(deal._id);
                              setActiveTab("verification");
                            }}
                            className="rounded-full border border-[#d6cef5] bg-[#faf8ff] px-4 py-2 text-xs font-medium text-[#4b29d6] hover:bg-[#f2ecff]"
                          >
                            Review & Verify
                          </button>
                          <button
                            type="button"
                            disabled={busyDealId === deal._id}
                            onClick={() => handleStatusChange(deal._id, "open")}
                            className="rounded-full bg-[#141416] px-4 py-2 text-xs font-medium text-white hover:bg-[#2a2a30] disabled:opacity-50"
                          >
                            Approve & Publish
                          </button>
                          <button
                            type="button"
                            disabled={busyDealId === deal._id}
                            onClick={() => handleStatusChange(deal._id, "declined")}
                            className="rounded-full border border-[#e2e2ea] px-4 py-2 text-xs font-medium text-[#5c5f66] hover:bg-[#f7f5fc]"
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

            {/* TAB 2: DEAL VERIFICATION */}
            <section
              role="tabpanel"
              aria-labelledby="admin-tab-verification"
              hidden={activeTab !== "verification"}
              className="space-y-6"
            >
              {activeTab === "verification" && (
                <AdminDealVerificationPanel
                  selectedDealId={verificationFocusDealId}
                  onSelectDeal={setVerificationFocusDealId}
                  onUpdated={() => setReloadKey((k) => k + 1)}
                />
              )}
            </section>

            {/* TAB 3: LOAN SERVICING */}
            <section
              role="tabpanel"
              aria-labelledby="admin-tab-servicing"
              hidden={activeTab !== "servicing"}
              className="space-y-6"
            >
              {activeTab === "servicing" && (
                <AdminLoanServicingPanel
                  selectedDealId={servicingFocusDealId}
                  onSelectDeal={setServicingFocusDealId}
                  onUpdated={() => setReloadKey((k) => k + 1)}
                />
              )}
            </section>

            {/* TAB 4: REPAYMENT MANAGEMENT */}
            <section
              role="tabpanel"
              aria-labelledby="admin-tab-repayments"
              hidden={activeTab !== "repayments"}
              className="space-y-6"
            >
              {activeTab === "repayments" && (
                <AdminRepaymentManagementPanel
                  onOpenRecoveryModule={(dealCode) => {
                    setActionNotice({
                      type: "error",
                      message: dealCode
                        ? `Handoff requested: ${dealCode} has been flagged for Default Management & Recovery (separate from Repayment Management).`
                        : "Handoff requested to Default Management & Recovery.",
                    });
                    const matchingDeal = deals.find((d) => d.dealCode === dealCode);
                    if (matchingDeal) {
                      setServicingFocusDealId(matchingDeal._id);
                      setActiveTab("servicing");
                    }
                  }}
                />
              )}
            </section>

            {/* TAB 3: DEALS PIPELINE */}
            <section
              role="tabpanel"
              aria-labelledby="admin-tab-deals"
              hidden={activeTab !== "deals"}
              className="space-y-6"
            >
              <div className="rounded-3xl border border-[#e0e3e7] bg-white p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-1 flex-wrap items-center gap-3">
                    <label htmlFor="admin-deal-search" className="visually-hidden">
                      Search deals
                    </label>
                    <input
                      id="admin-deal-search"
                      type="search"
                      value={dealSearch}
                      onChange={(e) => setDealSearch(e.target.value)}
                      placeholder="Search deals by code, title, borrower..."
                      className="w-full max-w-xs rounded-full border border-[#dadce0] bg-[#f8f9fa] px-4 py-2 text-sm text-[#1f1f1f]"
                    />

                    <label htmlFor="admin-deal-status-filter" className="visually-hidden">
                      Filter by status
                    </label>
                    <select
                      id="admin-deal-status-filter"
                      value={dealStatusFilter}
                      onChange={(e) => setDealStatusFilter(e.target.value)}
                      className="rounded-full border border-[#dadce0] bg-white px-4 py-2 text-sm text-[#444746]"
                    >
                      <option value="all">All statuses</option>
                      <option value="pending_review">Pending review</option>
                      <option value="open">Open</option>
                      <option value="funded">Funded</option>
                      <option value="draft">Draft</option>
                      <option value="closed">Closed</option>
                      <option value="declined">Declined</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveTab("create")}
                    className="rounded-full bg-[#141416] px-4 py-2 text-sm font-medium text-white hover:bg-[#2a2a30]"
                  >
                    + New Deal
                  </button>
                </div>

                {loadingData ? (
                  <p className="mt-6 text-sm text-[#5f6368]">Loading deals...</p>
                ) : filteredDeals.length === 0 ? (
                  <p className="mt-6 rounded-2xl bg-[#f8f9fa] p-6 text-center text-sm text-[#444746]">
                    No deals match your filter.
                  </p>
                ) : (
                  <div
                    tabIndex={0}
                    role="region"
                    aria-labelledby="admin-deals-caption"
                    className="mt-5 overflow-x-auto"
                  >
                    <table className="min-w-full border-collapse text-left text-sm">
                      <caption id="admin-deals-caption" className="visually-hidden">
                        Deals pipeline management table
                      </caption>
                      <thead>
                        <tr className="border-b border-[#e0e3e7] text-xs font-medium text-[#5f6368]">
                          <th scope="col" className="py-3 pr-4">Deal</th>
                          <th scope="col" className="py-3 pr-4">Asset & Borrower</th>
                          <th scope="col" className="py-3 pr-4">Terms</th>
                          <th scope="col" className="py-3 pr-4">Funding</th>
                          <th scope="col" className="py-3 pr-4">Status</th>
                          <th scope="col" className="py-3 pr-4">Demo Series</th>
                          <th scope="col" className="py-3">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#f1f3f4]">
                        {filteredDeals.map((deal) => {
                          const progress = calculateFundingProgress(
                            deal.fundedAmount,
                            deal.targetAmount
                          );
                          return (
                            <tr key={deal._id} className="align-top hover:bg-[#f8f9fa]">
                              <th scope="row" className="py-4 pr-4 font-medium text-[#1f1f1f]">
                                <span className="font-mono text-xs text-[#0b57d0]">
                                  {deal.dealCode}
                                </span>
                                <p className="mt-0.5">{deal.title}</p>
                              </th>
                              <td className="py-4 pr-4 text-xs text-[#444746]">
                                <p className="font-medium text-[#1f1f1f]">
                                  {formatAssetType(deal.assetType)}
                                </p>
                                <p>{deal.borrowerName}</p>
                                {deal.borrowerUser && (
                                  <p className="text-[#5f6368]">{deal.borrowerUser.email}</p>
                                )}
                              </td>
                              <td className="py-4 pr-4 text-xs text-[#444746]">
                                <p className="font-medium text-[#137333]">
                                  {deal.targetAPY}% APY
                                </p>
                                <p>
                                  {deal.durationMonths} mo • {deal.LTV}% LTV
                                </p>
                              </td>
                              <td className="py-4 pr-4 text-xs text-[#444746]">
                                <p className="font-medium text-[#1f1f1f]">
                                  {formatCurrency(deal.fundedAmount)} ({progress.toFixed(0)}%)
                                </p>
                                <p className="text-[#5f6368]">
                                  of {formatCurrency(deal.targetAmount)}
                                </p>
                              </td>
                              <td className="py-4 pr-4">
                                <span
                                  className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                                    STATUS_CHIP[deal.status] || "bg-[#f1f3f4] text-[#444746]"
                                  }`}
                                >
                                  {deal.status.replace("_", " ")}
                                </span>
                              </td>
                              <td className="py-4 pr-4 text-xs">
                                {deal.tokenSeries ? (
                                  <div>
                                    <span
                                      className={`inline-block rounded-full px-2.5 py-0.5 font-medium capitalize ${
                                        deal.tokenSeries.status === "active"
                                          ? "bg-[#e8f6ee] text-[#16794c]"
                                          : deal.tokenSeries.status === "paused"
                                            ? "bg-[#fff4e5] text-[#9a4b00]"
                                            : "bg-[#fef7e0] text-[#b06000]"
                                      }`}
                                    >
                                      {deal.tokenSeries.status === "active"
                                        ? "Active Sim"
                                        : deal.tokenSeries.status === "draft"
                                          ? "Draft"
                                          : "Paused"}
                                    </span>
                                    <p className="mt-1 font-mono text-[11px] text-[#5c5f66]">
                                      {deal.tokenSeries.symbol}
                                    </p>
                                  </div>
                                ) : (
                                  <span className="text-[#757882]">None</span>
                                )}
                              </td>
                              <td className="py-4">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {deal.status !== "open" && (
                                    <button
                                      type="button"
                                      disabled={busyDealId === deal._id}
                                      onClick={() => handleStatusChange(deal._id, "open")}
                                      className="rounded-full bg-[#e6f4ea] px-3 py-1 text-xs font-medium text-[#137333] hover:bg-[#ceead6]"
                                    >
                                      Publish
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() =>
                                      setManagingSeriesDeal((prev) =>
                                        prev?._id === deal._id ? null : deal
                                      )
                                    }
                                    className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                                      managingSeriesDeal?._id === deal._id
                                        ? "border-[#623cea] bg-[#f2ecff] text-[#4b29d6]"
                                        : "border-[#dadce0] bg-white text-[#444746] hover:bg-[#f1f4f9]"
                                    }`}
                                  >
                                    {managingSeriesDeal?._id === deal._id
                                      ? "Hide Series"
                                      : "Demo Tokens"}
                                  </button>

                                  <select
                                    aria-label={`Change status for ${deal.dealCode}`}
                                    value={deal.status}
                                    disabled={busyDealId === deal._id}
                                    onChange={(e) =>
                                      handleStatusChange(deal._id, e.target.value)
                                    }
                                    className="rounded-full border border-[#dadce0] bg-white px-2.5 py-1 text-xs text-[#444746]"
                                  >
                                    <option value="pending_review">Pending review</option>
                                    <option value="draft">Draft</option>
                                    <option value="open">Open</option>
                                    <option value="funded">Funded</option>
                                    <option value="closed">Closed</option>
                                    <option value="declined">Declined</option>
                                  </select>

                                  <button
                                    type="button"
                                    onClick={() => openDocsPanel(deal)}
                                    className="rounded-full border border-[#dadce0] bg-white px-3 py-1 text-xs font-medium text-[#444746] hover:bg-[#f1f4f9]"
                                  >
                                    {managingDocsDeal?._id === deal._id ? "Hide docs" : "Docs"}
                                  </button>

                                  {confirmDeleteId === deal._id ? (
                                    <span className="inline-flex items-center gap-1">
                                      <button
                                        type="button"
                                        disabled={busyDealId === deal._id}
                                        onClick={() => handleDeleteDeal(deal._id)}
                                        className="rounded-full bg-[#c5221f] px-3 py-1 text-xs font-medium text-white"
                                      >
                                        Confirm
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteId(null)}
                                        className="rounded-full border border-[#dadce0] px-2.5 py-1 text-xs text-[#444746]"
                                      >
                                        Cancel
                                      </button>
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(deal._id)}
                                      className="rounded-full px-2.5 py-1 text-xs font-medium text-[#c5221f] hover:bg-[#fce8e6]"
                                    >
                                      Delete
                                    </button>
                                  )}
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

              {managingSeriesDeal && (
                <AdminTokenSeriesPanel
                  key={managingSeriesDeal._id}
                  deal={managingSeriesDeal}
                  onClose={() => setManagingSeriesDeal(null)}
                  onUpdated={() => setReloadKey((k) => k + 1)}
                />
              )}

              {managingDocsDeal && (
                <div className="rounded-3xl border border-[#d3e3fd] bg-white p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e0e3e7] pb-4">
                    <div>
                      <h2 className="text-lg font-semibold text-[#1f1f1f]">
                        Data Room — {managingDocsDeal.dealCode}
                      </h2>
                      <p className="text-sm text-[#444746]">{managingDocsDeal.title}</p>
                    </div>
                    <Link
                      href={`/marketplace/${managingDocsDeal._id}/data-room`}
                      className="rounded-full border border-[#dadce0] px-4 py-1.5 text-xs font-medium text-[#0b57d0] hover:bg-[#f1f4f9]"
                    >
                      Open Data Room →
                    </Link>
                  </div>

                  <div className="mt-5 grid gap-6 lg:grid-cols-2">
                    <div>
                      <h3 className="text-sm font-medium text-[#1f1f1f]">
                        Metadata Records
                      </h3>
                      {loadingDocs ? (
                        <p className="mt-3 text-sm text-[#5f6368]">Loading documents...</p>
                      ) : dealDocs.length === 0 ? (
                        <p className="mt-3 text-sm text-[#444746]">
                          No documents attached to this deal yet.
                        </p>
                      ) : (
                        <ul className="mt-3 space-y-2.5">
                          {dealDocs.map((doc) => (
                            <li
                              key={doc._id}
                              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e0e3e7] bg-[#f8f9fa] p-3.5"
                            >
                              <div>
                                <p className="text-sm font-medium text-[#1f1f1f]">
                                  {doc.title}
                                </p>
                                <p className="text-xs text-[#5f6368]">
                                  {formatDocCategory(doc.category)} • {doc.fileName} •{" "}
                                  {doc.visibility}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleToggleDocPublished(doc)}
                                className={`rounded-full px-3 py-1 text-xs font-medium ${
                                  doc.isPublished
                                    ? "bg-[#e6f4ea] text-[#137333]"
                                    : "bg-[#f1f3f4] text-[#444746]"
                                }`}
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
                      className="space-y-3 rounded-2xl border border-[#e0e3e7] bg-[#f8f9fa] p-4"
                    >
                      <h3 className="text-sm font-medium text-[#1f1f1f]">
                        Add Placeholder Document
                      </h3>

                      <div>
                        <label
                          htmlFor="admin-doc-title"
                          className="mb-1 block text-xs font-medium text-[#444746]"
                        >
                          Title *
                        </label>
                        <input
                          id="admin-doc-title"
                          type="text"
                          required
                          value={docForm.title}
                          onChange={(e) =>
                            setDocForm((p) => ({ ...p, title: e.target.value }))
                          }
                          className="w-full rounded-xl border border-[#dadce0] bg-white px-3 py-2 text-sm"
                        />
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="admin-doc-category"
                            className="mb-1 block text-xs font-medium text-[#444746]"
                          >
                            Category
                          </label>
                          <select
                            id="admin-doc-category"
                            value={docForm.category}
                            onChange={(e) =>
                              setDocForm((p) => ({ ...p, category: e.target.value }))
                            }
                            className="w-full rounded-xl border border-[#dadce0] bg-white px-3 py-2 text-sm"
                          >
                            <option value="loan_summary">Loan Summary</option>
                            <option value="property">Property</option>
                            <option value="financial">Financial</option>
                            <option value="legal">Legal</option>
                            <option value="due_diligence">Due Diligence</option>
                            <option value="other">Other</option>
                          </select>
                        </div>
                        <div>
                          <label
                            htmlFor="admin-doc-visibility"
                            className="mb-1 block text-xs font-medium text-[#444746]"
                          >
                            Visibility
                          </label>
                          <select
                            id="admin-doc-visibility"
                            value={docForm.visibility}
                            onChange={(e) =>
                              setDocForm((p) => ({ ...p, visibility: e.target.value }))
                            }
                            className="w-full rounded-xl border border-[#dadce0] bg-white px-3 py-2 text-sm"
                          >
                            <option value="investors">Investors</option>
                            <option value="public">Public</option>
                            <option value="admin">Admin Only</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="admin-doc-filename"
                          className="mb-1 block text-xs font-medium text-[#444746]"
                        >
                          Placeholder Filename *
                        </label>
                        <input
                          id="admin-doc-filename"
                          type="text"
                          required
                          value={docForm.fileName}
                          onChange={(e) =>
                            setDocForm((p) => ({ ...p, fileName: e.target.value }))
                          }
                          placeholder="e.g. legal-summary-demo.pdf"
                          className="w-full rounded-xl border border-[#dadce0] bg-white px-3 py-2 text-sm"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="admin-doc-desc"
                          className="mb-1 block text-xs font-medium text-[#444746]"
                        >
                          Description
                        </label>
                        <input
                          id="admin-doc-desc"
                          type="text"
                          value={docForm.description}
                          onChange={(e) =>
                            setDocForm((p) => ({ ...p, description: e.target.value }))
                          }
                          className="w-full rounded-xl border border-[#dadce0] bg-white px-3 py-2 text-sm"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={savingDoc}
                        className="rounded-full bg-[#141416] px-5 py-2 text-xs font-medium text-white hover:bg-[#2a2a30] disabled:opacity-50"
                      >
                        {savingDoc ? "Adding..." : "Add Document"}
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </section>

            {/* TAB 3: CREATE DEAL */}
            <section
              role="tabpanel"
              aria-labelledby="admin-tab-create"
              hidden={activeTab !== "create"}
              className="rounded-3xl border border-[#e0e3e7] bg-white p-6"
            >
              <h2 className="text-lg font-semibold text-[#1f1f1f]">
                Create New Deal
              </h2>
              <p className="mt-1 text-sm text-[#444746]">
                Publish a new illustrative deal directly or save it as a draft.
              </p>

              <form
                onSubmit={handleCreateDeal}
                className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
              >
                <div className="sm:col-span-2">
                  <label
                    htmlFor="admin-deal-title"
                    className="mb-1.5 block text-xs font-medium text-[#444746]"
                  >
                    Title *
                  </label>
                  <input
                    id="admin-deal-title"
                    type="text"
                    required
                    value={dealForm.title}
                    onChange={(e) =>
                      setDealForm((p) => ({ ...p, title: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#dadce0] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="admin-deal-borrower"
                    className="mb-1.5 block text-xs font-medium text-[#444746]"
                  >
                    Borrower Display Name
                  </label>
                  <input
                    id="admin-deal-borrower"
                    type="text"
                    value={dealForm.borrowerName}
                    onChange={(e) =>
                      setDealForm((p) => ({ ...p, borrowerName: e.target.value }))
                    }
                    placeholder="Accrelith Series LLC"
                    className="w-full rounded-xl border border-[#dadce0] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="admin-deal-asset"
                    className="mb-1.5 block text-xs font-medium text-[#444746]"
                  >
                    Asset Type *
                  </label>
                  <select
                    id="admin-deal-asset"
                    value={dealForm.assetType}
                    onChange={(e) =>
                      setDealForm((p) => ({ ...p, assetType: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#dadce0] bg-white px-3.5 py-2.5 text-sm"
                  >
                    <option value="multifamily">Multifamily</option>
                    <option value="commercial">Commercial</option>
                    <option value="residential">Residential</option>
                    <option value="industrial">Industrial</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="admin-deal-location"
                    className="mb-1.5 block text-xs font-medium text-[#444746]"
                  >
                    Location *
                  </label>
                  <input
                    id="admin-deal-location"
                    type="text"
                    required
                    value={dealForm.location}
                    onChange={(e) =>
                      setDealForm((p) => ({ ...p, location: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#dadce0] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="admin-deal-status"
                    className="mb-1.5 block text-xs font-medium text-[#444746]"
                  >
                    Initial Status
                  </label>
                  <select
                    id="admin-deal-status"
                    value={dealForm.status}
                    onChange={(e) =>
                      setDealForm((p) => ({ ...p, status: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#dadce0] bg-white px-3.5 py-2.5 text-sm"
                  >
                    <option value="open">Open (Published)</option>
                    <option value="draft">Draft (Hidden)</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="admin-deal-apy"
                    className="mb-1.5 block text-xs font-medium text-[#444746]"
                  >
                    Target APY (%) *
                  </label>
                  <input
                    id="admin-deal-apy"
                    type="number"
                    step="0.05"
                    required
                    value={dealForm.targetAPY}
                    onChange={(e) =>
                      setDealForm((p) => ({ ...p, targetAPY: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#dadce0] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="admin-deal-duration"
                    className="mb-1.5 block text-xs font-medium text-[#444746]"
                  >
                    Term (Months) *
                  </label>
                  <input
                    id="admin-deal-duration"
                    type="number"
                    required
                    value={dealForm.durationMonths}
                    onChange={(e) =>
                      setDealForm((p) => ({ ...p, durationMonths: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#dadce0] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="admin-deal-ltv"
                    className="mb-1.5 block text-xs font-medium text-[#444746]"
                  >
                    LTV (%) *
                  </label>
                  <input
                    id="admin-deal-ltv"
                    type="number"
                    step="0.1"
                    required
                    value={dealForm.LTV}
                    onChange={(e) => setDealForm((p) => ({ ...p, LTV: e.target.value }))}
                    className="w-full rounded-xl border border-[#dadce0] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="admin-deal-target"
                    className="mb-1.5 block text-xs font-medium text-[#444746]"
                  >
                    Target Amount (USD) *
                  </label>
                  <input
                    id="admin-deal-target"
                    type="number"
                    required
                    value={dealForm.targetAmount}
                    onChange={(e) =>
                      setDealForm((p) => ({ ...p, targetAmount: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#dadce0] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="admin-deal-min"
                    className="mb-1.5 block text-xs font-medium text-[#444746]"
                  >
                    Min Allocation (USD) *
                  </label>
                  <input
                    id="admin-deal-min"
                    type="number"
                    required
                    value={dealForm.minimumInvestment}
                    onChange={(e) =>
                      setDealForm((p) => ({
                        ...p,
                        minimumInvestment: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-[#dadce0] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <label
                    htmlFor="admin-deal-desc"
                    className="mb-1.5 block text-xs font-medium text-[#444746]"
                  >
                    Description
                  </label>
                  <textarea
                    id="admin-deal-desc"
                    rows={3}
                    value={dealForm.description}
                    onChange={(e) =>
                      setDealForm((p) => ({ ...p, description: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#dadce0] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <button
                    type="submit"
                    disabled={creatingDeal}
                    className="rounded-full bg-[#141416] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#2a2a30] disabled:opacity-50"
                  >
                    {creatingDeal ? "Creating..." : "Create Deal"}
                  </button>
                </div>
              </form>
            </section>

            {/* TAB 4: USERS */}
            <section
              role="tabpanel"
              aria-labelledby="admin-tab-users"
              hidden={activeTab !== "users"}
              className="rounded-3xl border border-[#e0e3e7] bg-white p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-1 flex-wrap items-center gap-3">
                  <label htmlFor="admin-user-search" className="visually-hidden">
                    Search users
                  </label>
                  <input
                    id="admin-user-search"
                    type="search"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search users by name or email..."
                    className="w-full max-w-xs rounded-full border border-[#dadce0] bg-[#f8f9fa] px-4 py-2 text-sm text-[#1f1f1f]"
                  />

                  <label htmlFor="admin-user-role" className="visually-hidden">
                    Filter users by role
                  </label>
                  <select
                    id="admin-user-role"
                    value={userRoleFilter}
                    onChange={(e) => setUserRoleFilter(e.target.value)}
                    className="rounded-full border border-[#dadce0] bg-white px-4 py-2 text-sm text-[#444746]"
                  >
                    <option value="all">All roles</option>
                    <option value="investor">Investors</option>
                    <option value="borrower">Borrowers</option>
                    <option value="admin">Admins</option>
                  </select>
                </div>

                <span className="text-xs text-[#5f6368]">
                  {filteredUsers.length} account{filteredUsers.length === 1 ? "" : "s"}
                </span>
              </div>

              {loadingData ? (
                <p className="mt-5 text-sm text-[#5f6368]">Loading users...</p>
              ) : filteredUsers.length === 0 ? (
                <p className="mt-5 rounded-2xl bg-[#f8f9fa] p-6 text-center text-sm text-[#444746]">
                  No registered users match your filter.
                </p>
              ) : (
                <div
                  tabIndex={0}
                  role="region"
                  aria-labelledby="admin-users-caption"
                  className="mt-5 overflow-x-auto"
                >
                  <table className="min-w-full border-collapse text-left text-sm">
                    <caption id="admin-users-caption" className="visually-hidden">
                      Registered platform accounts
                    </caption>
                    <thead>
                      <tr className="border-b border-[#e0e3e7] text-xs font-medium text-[#5f6368]">
                        <th scope="col" className="py-3 pr-4">Name</th>
                        <th scope="col" className="py-3 pr-4">Email</th>
                        <th scope="col" className="py-3 pr-4">Role</th>
                        <th scope="col" className="py-3">Joined</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f1f3f4]">
                      {filteredUsers.map((u) => (
                        <tr key={u._id} className="hover:bg-[#f8f9fa]">
                          <th scope="row" className="py-3.5 pr-4 font-medium text-[#1f1f1f]">
                            {u.name}
                          </th>
                          <td className="py-3.5 pr-4 text-[#444746]">{u.email}</td>
                          <td className="py-3.5 pr-4">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                                u.role === "admin"
                                  ? "bg-[#d3e3fd] text-[#041e49]"
                                  : u.role === "borrower"
                                    ? "bg-[#fef7e0] text-[#b06000]"
                                    : "bg-[#e6f4ea] text-[#137333]"
                              }`}
                            >
                              {u.role}
                            </span>
                          </td>
                          <td className="py-3.5 text-[#5f6368]">
                            {formatDate(u.createdAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </div>
      </main>
    </ProtectedRoute>
  );
}
