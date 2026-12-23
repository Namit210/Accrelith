"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import {
  formatAssetType,
  formatCurrency,
  formatDate,
} from "@/lib/formatters";
import AdminDealVerificationWorkspace, {
  RISK_BADGE_META,
  VERIFICATION_STATUS_META,
} from "@/components/AdminDealVerificationWorkspace";

const STATUS_FILTERS = [
  { id: "all", label: "All Deals" },
  { id: "pending_verification", label: "Pending verification" },
  { id: "in_review", label: "In review" },
  { id: "more_info_required", label: "More information required" },
  { id: "approved", label: "Approved" },
  { id: "rejected", label: "Rejected" },
];

export default function AdminDealVerificationPanel({
  selectedDealId = null,
  onSelectDeal,
  onUpdated,
}) {
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [deals, setDeals] = useState([]);
  const [counts, setCounts] = useState({
    all: 0,
    pending_verification: 0,
    in_review: 0,
    more_info_required: 0,
    approved: 0,
    rejected: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 200);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (statusFilter !== "all") params.set("status", statusFilter);
    if (debouncedSearch) params.set("q", debouncedSearch);

    apiFetch(`/admin/verification/deals?${params.toString()}`)
      .then((res) => {
        if (!active) return;
        setDeals(res.deals || []);
        if (res.counts) setCounts(res.counts);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || "Unable to load verification queue");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [statusFilter, debouncedSearch, refreshTick]);

  function handleWorkspaceUpdated() {
    setRefreshTick((t) => t + 1);
    onUpdated?.();
  }

  if (selectedDealId) {
    return (
      <AdminDealVerificationWorkspace
        key={selectedDealId}
        dealId={selectedDealId}
        onBack={() => {
          onSelectDeal?.(null);
          setRefreshTick((t) => t + 1);
        }}
        onUpdated={handleWorkspaceUpdated}
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Status Filter Pills Card */}
      <div className="rounded-3xl border border-[#ececf1] bg-white p-5 shadow-[0_8px_24px_rgba(20,20,22,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#141416]">
              Verification Queue
            </h2>
            <p className="mt-0.5 text-xs text-[#5c5f66]">
              Select any submitted deal to open the A–F verification workspace (borrower, property, financial, legal, documents, risk & audit trail).
            </p>
          </div>

          <label htmlFor="verification-search" className="visually-hidden">
            Search deals for verification
          </label>
          <input
            id="verification-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by code, title, borrower..."
            className="w-full max-w-xs rounded-full border border-[#dadce0] bg-[#faf9fd] px-4 py-2 text-sm text-[#141416]"
          />
        </div>

        <div
          role="group"
          aria-label="Filter deals by verification status"
          className="mt-4 flex flex-wrap gap-2"
        >
          {STATUS_FILTERS.map((filter) => {
            const active = statusFilter === filter.id;
            const count = counts[filter.id] ?? 0;
            return (
              <button
                key={filter.id}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(filter.id)}
                className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  active
                    ? "bg-[#141416] text-white"
                    : "border border-[#e2e2ea] bg-[#faf9fd] text-[#5c5f66] hover:bg-[#f2ecff] hover:text-[#4b29d6]"
                }`}
              >
                <span>{filter.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    active ? "bg-white/20 text-white" : "bg-white text-[#5c5f66]"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-[#f6aea9] bg-[#fce8e6] px-4 py-3 text-sm text-[#c5221f]"
        >
          {error}
        </div>
      )}

      {/* Queue Table */}
      <div className="rounded-3xl border border-[#ececf1] bg-white p-6">
        {loading ? (
          <p className="text-sm text-[#5c5f66]">Loading deals for verification...</p>
        ) : deals.length === 0 ? (
          <div className="rounded-2xl bg-[#faf9fd] p-8 text-center">
            <p className="text-sm font-medium text-[#141416]">
              No deals match this verification filter
            </p>
            <p className="mt-1 text-xs text-[#5c5f66]">
              Try switching status filters or clearing the search query.
            </p>
          </div>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-label="Deal verification queue table"
            className="overflow-x-auto"
          >
            <table className="min-w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#ececf1] text-xs font-medium text-[#757882]">
                  <th scope="col" className="pb-3 pr-4">Deal</th>
                  <th scope="col" className="pb-3 pr-4">Verification Status</th>
                  <th scope="col" className="pb-3 pr-4">Checklist</th>
                  <th scope="col" className="pb-3 pr-4">Documents</th>
                  <th scope="col" className="pb-3 pr-4">Risk & Issues</th>
                  <th scope="col" className="pb-3 pr-4">Reviewer / Auth</th>
                  <th scope="col" className="pb-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f3f4]">
                {deals.map((deal) => {
                  const statusMeta =
                    VERIFICATION_STATUS_META[deal.verificationStatus] ||
                    VERIFICATION_STATUS_META.pending_verification;
                  const riskMeta =
                    RISK_BADGE_META[deal.overallRisk || "unassessed"] ||
                    RISK_BADGE_META.unassessed;
                  const cl = deal.checklist || { verified: 0, total: 24, percent: 0 };
                  const ds = deal.documentsSummary || { total: 0, verified: 0 };

                  return (
                    <tr
                      key={deal._id}
                      onClick={() => onSelectDeal?.(deal._id)}
                      className="cursor-pointer align-top transition hover:bg-[#faf9fd]"
                    >
                      <th scope="row" className="py-4 pr-4 font-medium text-[#141416]">
                        <span className="font-mono text-xs text-[#5e3bee]">
                          {deal.dealCode}
                        </span>
                        <p className="mt-0.5">{deal.title}</p>
                        <p className="mt-0.5 text-xs font-normal text-[#5c5f66]">
                          {deal.borrowerName} • {formatAssetType(deal.assetType)} •{" "}
                          {formatCurrency(deal.targetAmount)}
                        </p>
                      </th>

                      <td className="py-4 pr-4">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${statusMeta.chip}`}
                        >
                          {statusMeta.label}
                        </span>
                        <p className="mt-1 text-[11px] capitalize text-[#757882]">
                          Market: {deal.status.replace("_", " ")}
                        </p>
                      </td>

                      <td className="py-4 pr-4 text-xs">
                        <p className="font-medium text-[#141416]">
                          {cl.verified}/{cl.total} ({cl.percent}%)
                        </p>
                        <div className="mt-1.5 h-1.5 w-24 rounded-full bg-[#e6e6eb]">
                          <div
                            className="h-full rounded-full bg-[#623cea]"
                            style={{ width: `${cl.percent}%` }}
                          />
                        </div>
                      </td>

                      <td className="py-4 pr-4 text-xs text-[#5c5f66]">
                        <p className="font-medium text-[#141416]">
                          {ds.verified}/{ds.total} verified
                        </p>
                        {ds.rejected > 0 && (
                          <p className="mt-0.5 text-[11px] text-[#c5221f]">
                            {ds.rejected} rejected
                          </p>
                        )}
                      </td>

                      <td className="py-4 pr-4 text-xs">
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${riskMeta.chip}`}
                        >
                          {riskMeta.label}
                        </span>
                        {deal.openIssuesCount > 0 && (
                          <p className="mt-1 text-[11px] font-medium text-[#c5221f]">
                            {deal.openIssuesCount} issue{deal.openIssuesCount === 1 ? "" : "s"}
                          </p>
                        )}
                      </td>

                      <td className="py-4 pr-4 text-xs text-[#5c5f66]">
                        {deal.authorizedByName ? (
                          <>
                            <p className="font-medium text-[#16794c]">
                              {deal.authorizedByName}
                            </p>
                            <p className="text-[11px] text-[#757882]">
                              Auth • {formatDate(deal.authorizedAt)}
                            </p>
                          </>
                        ) : deal.lastReviewedByName ? (
                          <>
                            <p className="font-medium text-[#141416]">
                              {deal.lastReviewedByName}
                            </p>
                            <p className="text-[11px] text-[#757882]">
                              Checked • {formatDate(deal.lastReviewedAt)}
                            </p>
                          </>
                        ) : (
                          <span className="text-[#757882]">Not yet reviewed</span>
                        )}
                      </td>

                      <td className="py-4 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectDeal?.(deal._id);
                          }}
                          className="rounded-full bg-[#141416] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-[#2a2a30]"
                        >
                          Verify →
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
