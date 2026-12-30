"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, FolderOpen } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { formatAssetType } from "@/lib/formatters";
import SiteFooter from "@/components/SiteFooter";

export default function DataRoomDirectoryPage() {
  const [deals, setDeals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    apiFetch("/deals")
      .then((data) => {
        if (!active) return;
        setDeals(data.deals ?? []);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || "Failed to load deals for data room directory");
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

  return (
    <main className="flex-1 bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <section className="border-b border-[var(--border-subtle)] bg-[var(--surface)] px-5 pb-10 pt-10 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="inline-flex rounded-full bg-[var(--accent-positive-bg)] px-3 py-1 text-xs font-semibold text-[var(--accent-positive-text)]">
                Virtual Data Room
              </span>
              <h1 className="mt-3 text-3xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-4xl">
                Deal Data Rooms
              </h1>
              <p className="mt-2 text-sm text-[var(--ink-secondary)] sm:text-base">
                Select an open deal below to inspect its published diligence document metadata.
              </p>
            </div>

            <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3.5 py-1.5 text-xs font-medium text-[var(--ink-secondary)]">
              Sign-in required for document metadata
            </span>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-5 py-10 sm:px-6">
        {loading ? (
          <div className="grid gap-5 md:grid-cols-3">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="dash-card h-52 animate-pulse"
              />
            ))}
          </div>
        ) : error ? (
          <div
            role="alert"
            className="dash-card border-[var(--accent-negative-text)] p-6"
          >
            <p className="text-sm text-[var(--accent-negative-text)]">{error}</p>
            <button
              type="button"
              onClick={handleRetry}
              className="btn-m3-primary mt-4 px-5 py-2 text-sm"
            >
              Retry
            </button>
          </div>
        ) : deals.length === 0 ? (
          <div className="dash-card p-10 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--surface-inset)] text-[var(--ink-muted)]">
              <FolderOpen className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-3 font-semibold text-[var(--ink-primary)]">No open deals found</h2>
            <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">
              Data rooms will appear once open deals are published.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {deals.map((deal) => (
              <article
                key={deal._id}
                className="dash-card dash-card-interactive flex flex-col p-6"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-[var(--accent-positive-text)]">
                    {deal.dealCode}
                  </span>
                  <span className="rounded-full bg-[var(--surface-inset)] px-2.5 py-0.5 text-xs font-medium text-[var(--ink-secondary)]">
                    {formatAssetType(deal.assetType)}
                  </span>
                </div>

                <h2 className="mt-3 text-lg font-bold text-[var(--ink-primary)]">
                  {deal.title}
                </h2>
                <p className="mt-1 text-sm text-[var(--ink-muted)]">{deal.location}</p>
                <p className="mt-2 text-xs text-[var(--ink-secondary)]">
                  Borrower: {deal.borrowerName}
                </p>

                <div className="mt-auto flex flex-wrap gap-2.5 pt-6">
                  <Link
                    href={`/marketplace/${deal._id}/data-room`}
                    className="btn-m3-primary flex-1 px-4 py-2 text-xs font-semibold"
                  >
                    Open Data Room
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                  <Link
                    href={`/marketplace/${deal._id}`}
                    className="btn-m3-outlined px-4 py-2 text-xs font-semibold"
                  >
                    Deal Info
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <SiteFooter />
    </main>
  );
}
