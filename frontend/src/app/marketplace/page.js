"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { apiFetch } from "@/lib/api";
import {
  calculateFundingProgress,
  formatAssetType,
  formatCurrency,
} from "@/lib/formatters";

function MarketplaceContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [deals, setDeals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [stats, setStats] = useState(null);
  const [statsMeta, setStatsMeta] = useState({ currency: "USD", asOf: "" });
  const [reloadKey, setReloadKey] = useState(0);

  // Initialize from URL query parameters so back navigation preserves context (DEAL-006)
  const [search, setSearch] = useState(() => searchParams.get("q") || "");
  const [assetType, setAssetType] = useState(() => searchParams.get("assetType") || "all");
  const [minAPY, setMinAPY] = useState(() => searchParams.get("minAPY") || "all");
  const [sortBy, setSortBy] = useState(() => searchParams.get("sort") || "newest");

  useEffect(() => {
    let active = true;
    Promise.all([apiFetch("/deals"), apiFetch("/deals/stats")])
      .then(([dealsData, statsData]) => {
        if (!active) return;
        setDeals(dealsData.deals ?? []);
        setStats(statsData.stats ?? null);
        setStatsMeta({
          currency: statsData.currency || "USD",
          asOf: statsData.asOf || "",
        });
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || "Failed to load marketplace data");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  function handleRetry() {
    setLoading(true);
    setError("");
    setReloadKey((k) => k + 1);
  }

  // Keep URL query string synced with active filters for shareable & restorable context
  useEffect(() => {
    const params = new URLSearchParams();
    if (search.trim()) params.set("q", search.trim());
    if (assetType !== "all") params.set("assetType", assetType);
    if (minAPY !== "all") params.set("minAPY", minAPY);
    if (sortBy !== "newest") params.set("sort", sortBy);

    const queryString = params.toString();
    const targetUrl = queryString ? `/marketplace?${queryString}` : "/marketplace";
    router.replace(targetUrl, { scroll: false });
  }, [search, assetType, minAPY, sortBy, router]);

  const filteredDeals = useMemo(() => {
    let result = [...deals];

    if (search.trim()) {
      const term = search.toLowerCase().trim();
      result = result.filter((deal) =>
        [deal.title, deal.location, deal.dealCode, deal.borrowerName].some((value) =>
          String(value ?? "")
            .toLowerCase()
            .includes(term)
        )
      );
    }

    if (assetType !== "all") {
      result = result.filter((deal) => deal.assetType === assetType);
    }

    if (minAPY !== "all") {
      result = result.filter((deal) => Number(deal.targetAPY) >= Number(minAPY));
    }

    if (sortBy === "apy-high") {
      result.sort((a, b) => Number(b.targetAPY) - Number(a.targetAPY) || String(b._id).localeCompare(String(a._id)));
    } else if (sortBy === "apy-low") {
      result.sort((a, b) => Number(a.targetAPY) - Number(b.targetAPY) || String(b._id).localeCompare(String(a._id)));
    } else if (sortBy === "funding") {
      result.sort((a, b) => {
        const progressA = calculateFundingProgress(a.fundedAmount, a.targetAmount);
        const progressB = calculateFundingProgress(b.fundedAmount, b.targetAmount);
        return progressB - progressA || String(b._id).localeCompare(String(a._id));
      });
    } else {
      result.sort(
        (a, b) =>
          new Date(b.createdAt) - new Date(a.createdAt) ||
          String(b._id).localeCompare(String(a._id))
      );
    }

    return result;
  }, [deals, search, assetType, minAPY, sortBy]);

  function resetFilters() {
    setSearch("");
    setAssetType("all");
    setMinAPY("all");
    setSortBy("newest");
  }

  const returnQuery = useMemo(() => {
    const params = new URLSearchParams();
    if (search.trim()) params.set("q", search.trim());
    if (assetType !== "all") params.set("assetType", assetType);
    if (minAPY !== "all") params.set("minAPY", minAPY);
    if (sortBy !== "newest") params.set("sort", sortBy);
    return params.toString();
  }, [search, assetType, minAPY, sortBy]);

  if (loading) {
    return (
      <main className="flex-1 bg-[var(--bg-canvas)] px-6 py-10">
        <div className="mx-auto max-w-7xl">
          <h1 className="text-3xl font-bold text-[var(--ink-primary)]">Investment Marketplace</h1>
          <p className="mt-2 text-sm text-[var(--ink-secondary)]" role="status" aria-live="polite">
            Loading investment opportunities...
          </p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="dash-card h-24 animate-pulse" />
            ))}
          </div>
          <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="dash-card h-80 animate-pulse" />
            ))}
          </div>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="flex-1 bg-[var(--bg-canvas)] px-6 py-10">
        <div className="dash-card mx-auto max-w-3xl border-[var(--accent-negative-text)] p-8">
          <h1 className="text-2xl font-bold text-[var(--ink-primary)]">
            Unable to Load Marketplace
          </h1>
          <p role="alert" className="mt-3 text-sm text-[var(--accent-negative-text)]">
            {error}
          </p>
          <div className="mt-6 flex gap-3">
            <button
              type="button"
              onClick={handleRetry}
              className="btn-m3-primary px-5 py-2.5 text-sm"
            >
              Retry
            </button>
            <Link
              href="/"
              className="btn-m3-outlined px-5 py-2.5 text-sm"
            >
              Return Home
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      {/* Clean Header Band */}
      <section className="border-b border-[var(--border-subtle)] bg-[var(--surface)] px-5 pb-10 pt-10 sm:px-6">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="inline-flex rounded-full bg-[var(--accent-positive-bg)] px-3 py-1 text-xs font-semibold text-[var(--accent-positive-text)]">
                Private Credit &amp; CRE
              </span>
              <h1 className="mt-3 text-3xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-4xl">
                Investment Marketplace
              </h1>
              <p className="mt-2 text-sm text-[var(--ink-secondary)] sm:text-base">
                Discover illustrative private credit and commercial real estate lending opportunities.
              </p>
            </div>
            <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3.5 py-1.5 text-xs font-medium text-[var(--ink-secondary)]">
              Demo Data ({statsMeta.currency})
            </span>
          </div>

          {/* Marketplace Statistics */}
          {stats && (
            <section
              aria-label="Marketplace aggregate metrics"
              className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5"
            >
              <div className="rounded-3xl bg-[var(--nav-active-bg)] p-5 text-[var(--nav-active-ink)]">
                <p className="text-xs font-medium opacity-75">Target Funding</p>
                <p className="mt-2 text-2xl font-bold tabular-nums">
                  {formatCurrency(stats.totalTargetFunding, statsMeta.currency)}
                </p>
              </div>

              <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5">
                <p className="text-xs text-[var(--ink-muted)]">Open Deals</p>
                <p className="mt-2 text-2xl font-bold tabular-nums text-[var(--ink-primary)]">
                  {stats.totalDeals}
                </p>
              </div>

              <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5">
                <p className="text-xs text-[var(--ink-muted)]">Total Funded</p>
                <p className="mt-2 text-2xl font-bold tabular-nums text-[var(--ink-primary)]">
                  {formatCurrency(stats.totalFunded, statsMeta.currency)}
                </p>
              </div>

              <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5">
                <p className="text-xs text-[var(--ink-muted)]">Average Target APY</p>
                <p className="mt-2 text-2xl font-bold tabular-nums text-[var(--accent-positive-text)]">
                  {stats.averageAPY}%
                </p>
              </div>

              <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5">
                <p className="text-xs text-[var(--ink-muted)]">Average LTV</p>
                <p className="mt-2 text-2xl font-bold tabular-nums text-[var(--ink-primary)]">
                  {stats.averageLTV}%
                </p>
              </div>
            </section>
          )}
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-5 pb-14 pt-8 sm:px-6">
        {/* Search and Filters */}
        <section className="dash-card p-6">
          <h2 className="mb-4 text-base font-bold text-[var(--ink-primary)]">
            Find Investment Opportunities
          </h2>

          <search>
            <form
              onSubmit={(e) => e.preventDefault()}
              className="grid gap-4 md:grid-cols-2 lg:grid-cols-4"
            >
              <div>
                <label
                  htmlFor="marketplace-search"
                  className="mb-1.5 block text-xs font-medium text-[#5c5f66]"
                >
                  Search
                </label>
                <input
                  id="marketplace-search"
                  name="q"
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Title, location, code, borrower..."
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  className="w-full rounded-2xl border border-[#e2e2ea] bg-[#faf9fd] px-3.5 py-2.5 text-sm text-[#141416]"
                />
              </div>

              <div>
                <label
                  htmlFor="marketplace-asset-type"
                  className="mb-1.5 block text-xs font-medium text-[#5c5f66]"
                >
                  Asset Type
                </label>
                <select
                  id="marketplace-asset-type"
                  name="assetType"
                  value={assetType}
                  onChange={(e) => setAssetType(e.target.value)}
                  className="w-full rounded-2xl border border-[#e2e2ea] bg-[#faf9fd] px-3.5 py-2.5 text-sm text-[#141416]"
                >
                  <option value="all">All Asset Types</option>
                  <option value="multifamily">Multifamily</option>
                  <option value="commercial">Commercial</option>
                  <option value="residential">Residential</option>
                  <option value="industrial">Industrial</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="marketplace-min-apy"
                  className="mb-1.5 block text-xs font-medium text-[#5c5f66]"
                >
                  Minimum Target APY
                </label>
                <select
                  id="marketplace-min-apy"
                  name="minAPY"
                  value={minAPY}
                  onChange={(e) => setMinAPY(e.target.value)}
                  className="w-full rounded-2xl border border-[#e2e2ea] bg-[#faf9fd] px-3.5 py-2.5 text-sm text-[#141416]"
                >
                  <option value="all">Any APY</option>
                  <option value="8">8% or higher</option>
                  <option value="10">10% or higher</option>
                  <option value="11">11% or higher</option>
                  <option value="12">12% or higher</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="marketplace-sort"
                  className="mb-1.5 block text-xs font-medium text-[#5c5f66]"
                >
                  Sort By
                </label>
                <select
                  id="marketplace-sort"
                  name="sort"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="w-full rounded-2xl border border-[#e2e2ea] bg-[#faf9fd] px-3.5 py-2.5 text-sm text-[#141416]"
                >
                  <option value="newest">Newest First</option>
                  <option value="apy-high">Highest APY</option>
                  <option value="apy-low">Lowest APY</option>
                  <option value="funding">Most Funded</option>
                </select>
              </div>
            </form>
          </search>

          <div className="mt-4 flex items-center justify-between">
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-full border border-[#e2e2ea] px-4 py-2 text-xs font-medium text-[#5c5f66] hover:bg-[#f7f5fc]"
            >
              Reset Filters
            </button>
          </div>
        </section>

        {/* Results */}
        <div className="mt-8 flex items-center justify-between">
          <h2 className="text-xl font-semibold text-[#141416]">
            Available Opportunities
          </h2>

          <span role="status" aria-live="polite" className="text-sm text-[#757882]">
            {filteredDeals.length} of {deals.length} deals
          </span>
        </div>

        {deals.length === 0 ? (
          <div className="mt-6 rounded-3xl border border-[#ececf1] bg-white p-10 text-center">
            <h3 className="font-semibold text-[#141416]">
              No open opportunities available
            </h3>
            <p className="mt-2 text-sm text-[#5c5f66]">
              Published open deals will appear here once added to the database.
            </p>
          </div>
        ) : filteredDeals.length === 0 ? (
          <div className="mt-6 rounded-3xl border border-[#ececf1] bg-white p-10 text-center">
            <h3 className="font-semibold text-[#141416]">
              No matching opportunities found
            </h3>
            <p className="mt-2 text-sm text-[#5c5f66]">
              Try changing your search term or clearing active filters.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 rounded-full bg-[#141416] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#2a2a30]"
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredDeals.map((deal) => {
              const progress = calculateFundingProgress(
                deal.fundedAmount,
                deal.targetAmount
              );
              const detailHref = returnQuery
                ? `/marketplace/${deal._id}?returnTo=${encodeURIComponent(`/marketplace?${returnQuery}`)}`
                : `/marketplace/${deal._id}`;

              return (
                <article
                  key={deal._id}
                  className="deal-card flex flex-col rounded-3xl border border-[#ececf1] bg-white p-6 shadow-[0_8px_24px_rgba(20,20,22,0.03)] transition hover:-translate-y-0.5 hover:shadow-[0_16px_40px_rgba(20,20,22,0.08)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-medium text-[#5e3bee]">
                      {deal.dealCode}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-[#f2ecff] px-2.5 py-0.5 text-xs font-medium text-[#4b29d6]">
                        {formatAssetType(deal.assetType)}
                      </span>
                      <span className="rounded-full bg-[#e8f6ee] px-2.5 py-0.5 text-xs font-medium capitalize text-[#16794c]">
                        {deal.status}
                      </span>
                    </div>
                  </div>

                  <h3 className="mt-4 text-xl font-semibold text-[#141416]">
                    <Link href={detailHref} className="card-link hover:text-[#5e3bee]">
                      {deal.title}
                    </Link>
                  </h3>

                  <p className="mt-1.5 text-sm text-[#757882]">{deal.location}</p>

                  {deal.tokenSeries && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-[#fef7e0] px-2.5 py-0.5 text-[11px] font-medium text-[#b06000]">
                        {deal.tokenSeries.status === "paused"
                          ? "Demo Series Paused (Sim)"
                          : "Demo Token Series (Sim)"}
                      </span>
                      <span className="font-mono text-[11px] text-[#5e3bee]">
                        ${Number(deal.tokenSeries.unitDenomination).toLocaleString()}/unit
                      </span>
                    </div>
                  )}

                  {deal.description && (
                    <p className="mt-3 line-clamp-2 text-sm text-[#5c5f66]">
                      {deal.description}
                    </p>
                  )}

                  <div className="mt-5 grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs text-[#757882]">
                        Target APY (Illustrative)
                      </p>
                      <p className="text-xl font-semibold text-[#16794c]">
                        {deal.targetAPY}%
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-[#757882]">Term</p>
                      <p className="font-semibold text-[#141416]">
                        {deal.durationMonths} months
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-[#757882]">Minimum</p>
                      <p className="font-semibold text-[#141416]">
                        {formatCurrency(deal.minimumInvestment)}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-[#757882]">LTV</p>
                      <p className="font-semibold text-[#141416]">{deal.LTV}%</p>
                    </div>
                  </div>

                  <div className="mt-6">
                    <div className="flex justify-between text-xs">
                      <span className="text-[#757882]">Funding Progress</span>
                      <span className="font-semibold text-[#141416]">
                        {progress.toFixed(0)}%
                      </span>
                    </div>

                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--surface-inset)]">
                      <div
                        className="h-full rounded-full bg-[var(--accent-lime)] transition-all duration-300"
                        style={{ width: `${progress}%` }}
                      />
                    </div>

                    <div className="mt-2 flex justify-between text-xs text-[#757882]">
                      <span>{formatCurrency(deal.fundedAmount)} funded</span>
                      <span>{formatCurrency(deal.targetAmount)} target</span>
                    </div>
                  </div>

                  <p className="mt-auto border-t border-[#f0f0f4] pt-4 text-xs text-[#5c5f66]">
                    Borrower: {deal.borrowerName}
                  </p>
                </article>
              );
            })}
          </div>
        )}

        <p className="mt-10 text-xs text-[#757882]">
          Demo data only. Target APY is illustrative and not guaranteed. No actual
          investments are offered or processed.
        </p>
      </div>
    </main>
  );
}

export default function MarketplacePage() {
  return (
    <Suspense
      fallback={
        <main className="flex-1 bg-[var(--bg-canvas)] px-6 py-10">
          <div className="mx-auto max-w-7xl text-sm text-[var(--ink-secondary)]">
            Loading marketplace...
          </div>
        </main>
      }
    >
      <MarketplaceContent />
    </Suspense>
  );
}
