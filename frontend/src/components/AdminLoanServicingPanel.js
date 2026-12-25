"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { formatCurrency, formatDate } from "@/lib/formatters";
import AdminLoanServicingWorkspace, {
  LOAN_STATUS_META,
} from "@/components/AdminLoanServicingWorkspace";

const STATUS_FILTERS = [
  { id: "all", label: "All Loans" },
  { id: "active", label: "Active" },
  { id: "attention_required", label: "Attention Required" },
  { id: "delinquent", label: "Delinquent" },
  { id: "restructured", label: "Restructured" },
  { id: "matured", label: "Matured" },
  { id: "closed", label: "Closed" },
];

export default function AdminLoanServicingPanel({
  selectedDealId = null,
  onSelectDeal,
  onUpdated,
}) {
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [loans, setLoans] = useState([]);
  const [counts, setCounts] = useState({
    all: 0,
    active: 0,
    attention_required: 0,
    delinquent: 0,
    restructured: 0,
    matured: 0,
    closed: 0,
  });
  const [summary, setSummary] = useState({
    totalLoans: 0,
    totalPrincipal: 0,
    totalOutstanding: 0,
    totalOpenAlerts: 0,
    totalViolatedCovenants: 0,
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

    apiFetch(`/admin/servicing/loans?${params.toString()}`)
      .then((res) => {
        if (!active) return;
        setLoans(res.loans || []);
        if (res.counts) setCounts(res.counts);
        if (res.summary) setSummary(res.summary);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || "Unable to load loan servicing portfolio");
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
      <AdminLoanServicingWorkspace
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
      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl bg-[linear-gradient(135deg,_#6d4aff_0%,_#4b29d6_100%)] p-5 text-white shadow-[0_14px_30px_rgba(98,60,234,0.18)]">
          <p className="text-xs font-medium text-white/80">Outstanding Principal</p>
          <p className="mt-2 text-2xl font-semibold sm:text-3xl">
            {formatCurrency(summary.totalOutstanding)}
          </p>
          <p className="mt-1 text-xs text-white/80">
            of {formatCurrency(summary.totalPrincipal)} original principal
          </p>
        </div>

        <div className="rounded-2xl border border-[#ececf1] bg-white p-5">
          <p className="text-xs font-medium text-[#757882]">Serviced Loans</p>
          <p className="mt-2 text-3xl font-semibold text-[#141416]">
            {summary.totalLoans}
          </p>
          <p className="mt-1 text-xs text-[#757882]">
            {counts.active || 0} active • {counts.attention_required || 0} attention
          </p>
        </div>

        <div className="rounded-2xl border border-[#ececf1] bg-white p-5">
          <p className="text-xs font-medium text-[#757882]">Open Alerts</p>
          <p
            className={`mt-2 text-3xl font-semibold ${
              summary.totalOpenAlerts > 0 ? "text-[#b06000]" : "text-[#16794c]"
            }`}
          >
            {summary.totalOpenAlerts}
          </p>
          <p className="mt-1 text-xs text-[#757882]">
            Automated &amp; manual risk flags
          </p>
        </div>

        <div className="rounded-2xl border border-[#ececf1] bg-white p-5">
          <p className="text-xs font-medium text-[#757882]">Covenants Flagged</p>
          <p
            className={`mt-2 text-3xl font-semibold ${
              summary.totalViolatedCovenants > 0 ? "text-[#c5221f]" : "text-[#16794c]"
            }`}
          >
            {summary.totalViolatedCovenants}
          </p>
          <p className="mt-1 text-xs text-[#757882]">
            Under review (not automatic default)
          </p>
        </div>
      </div>

      {/* Filters Card */}
      <div className="rounded-3xl border border-[#ececf1] bg-white p-5 shadow-[0_8px_24px_rgba(20,20,22,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#141416]">
              Loan Servicing Overview
            </h2>
            <p className="mt-0.5 text-xs text-[#5c5f66]">
              Continuous post-funding monitoring across repayment schedules, borrower performance, collateral, covenants, documents, alerts, communications, and activity logs.
            </p>
          </div>

          <label htmlFor="servicing-search" className="visually-hidden">
            Search serviced loans
          </label>
          <input
            id="servicing-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Loan ID, borrower, deal..."
            className="w-full max-w-xs rounded-full border border-[#dadce0] bg-[#faf9fd] px-4 py-2 text-sm text-[#141416]"
          />
        </div>

        <div
          role="group"
          aria-label="Filter loans by servicing status"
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

      {/* Loans Table */}
      <div className="overflow-hidden rounded-3xl border border-[#ececf1] bg-white shadow-[0_8px_24px_rgba(20,20,22,0.03)]">
        {loading ? (
          <div className="p-8 text-sm text-[#5c5f66]">Loading serviced loans...</div>
        ) : loans.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-medium text-[#141416]">
              No funded loans match the current filter
            </p>
            <p className="mt-1 text-xs text-[#5c5f66]">
              Funded deals automatically appear here with a repayment monitoring schedule, collateral baseline, and covenant checklist.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#ececf1] bg-[#faf9fd] text-xs font-medium text-[#757882]">
                  <th scope="col" className="px-5 py-3.5">Loan ID</th>
                  <th scope="col" className="px-4 py-3.5">Borrower</th>
                  <th scope="col" className="px-4 py-3.5">Deal Name</th>
                  <th scope="col" className="px-4 py-3.5">Principal</th>
                  <th scope="col" className="px-4 py-3.5">Outstanding</th>
                  <th scope="col" className="px-4 py-3.5">Interest Rate</th>
                  <th scope="col" className="px-4 py-3.5">Duration</th>
                  <th scope="col" className="px-4 py-3.5">Next Payment</th>
                  <th scope="col" className="px-4 py-3.5">Loan Status</th>
                  <th scope="col" className="px-5 py-3.5 text-right">Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f2f2f6]">
                {loans.map((loan) => {
                  const statusMeta = LOAN_STATUS_META[loan.loanStatus] || {
                    label: loan.loanStatus,
                    chip: "bg-[#f1f3f4] text-[#5c5f66]",
                  };
                  return (
                    <tr
                      key={loan._id}
                      onClick={() => onSelectDeal?.(loan.dealId)}
                      className="cursor-pointer transition hover:bg-[#faf8ff]"
                    >
                      <td className="px-5 py-4 font-mono text-xs font-semibold text-[#4b29d6]">
                        {loan.loanId}
                      </td>
                      <td className="px-4 py-4 font-medium text-[#141416]">
                        {loan.borrowerName}
                      </td>
                      <td className="px-4 py-4 text-[#141416]">
                        <p className="font-medium">{loan.dealName}</p>
                        {(loan.openAlertsCount > 0 || loan.violatedCovenantsCount > 0) && (
                          <div className="mt-1 flex flex-wrap gap-1.5">
                            {loan.openAlertsCount > 0 && (
                              <span className="rounded-full bg-[#fef7e0] px-2 py-0.5 text-[10px] font-medium text-[#b06000]">
                                {loan.openAlertsCount} open alert{loan.openAlertsCount === 1 ? "" : "s"}
                              </span>
                            )}
                            {loan.violatedCovenantsCount > 0 && (
                              <span className="rounded-full bg-[#fce8e6] px-2 py-0.5 text-[10px] font-medium text-[#c5221f]">
                                {loan.violatedCovenantsCount} covenant review
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-4 text-[#141416]">
                        {formatCurrency(loan.principalAmount)}
                      </td>
                      <td className="px-4 py-4 font-semibold text-[#141416]">
                        {formatCurrency(loan.outstandingAmount)}
                      </td>
                      <td className="px-4 py-4 text-[#5c5f66]">
                        {loan.interestRate}%
                      </td>
                      <td className="px-4 py-4 text-[#5c5f66]">
                        {loan.durationMonths} mo
                      </td>
                      <td className="px-4 py-4 text-[#5c5f66]">
                        {loan.nextPaymentDate ? formatDate(loan.nextPaymentDate) : "Paid / None"}
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${statusMeta.chip}`}
                        >
                          {statusMeta.label}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectDeal?.(loan.dealId);
                          }}
                          className="rounded-full border border-[#d6cef5] bg-[#faf8ff] px-3.5 py-1.5 text-xs font-medium text-[#4b29d6] hover:bg-[#f2ecff]"
                        >
                          Open Profile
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

      {/* Clear Separation of Concerns Architectural Note */}
      <div className="grid gap-3 rounded-3xl border border-[#e6e0f8] bg-[#faf8ff] p-5 sm:grid-cols-3">
        <div>
          <p className="text-xs font-semibold text-[#4b29d6]">Loan Servicing (This Module)</p>
          <p className="mt-1 text-xs text-[#5c5f66]">
            Monitoring ongoing loan health, repayment adherence, borrower performance, collateral, covenants, documents, alerts, and communications.
          </p>
        </div>
        <div>
          <p className="text-xs font-semibold text-[#141416]">Repayment Management (Separate)</p>
          <p className="mt-1 text-xs text-[#5c5f66]">
            Recording, reconciling, and processing actual payment collections and smart-contract / investor distributions.
          </p>
        </div>
        <div>
          <p className="text-xs font-semibold text-[#141416]">Default &amp; Recovery (Separate)</p>
          <p className="mt-1 text-xs text-[#5c5f66]">
            Handling contractual defaults, restructuring, enforcement, and collateral recovery procedures.
          </p>
        </div>
      </div>
    </div>
  );
}
