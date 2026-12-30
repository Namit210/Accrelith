"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Building2, ExternalLink } from "lucide-react";
import CmsPageHero from "@/components/CmsPageHero";
import SiteFooter from "@/components/SiteFooter";
import { fetchPublicCms, formatLabel, isSafeMediaUrl, resolveMediaUrl } from "@/lib/cms";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "client", label: "Clients" },
  { id: "partner", label: "Business Partners" },
  { id: "strategic_alliance", label: "Strategic Alliances" },
  { id: "collaboration", label: "Collaborations" },
];

export default function PartnersPage() {
  const [pageMeta, setPageMeta] = useState({
    eyebrow: "Clients & Partners",
    headline: "Trusted by forward-thinking lenders, sponsors & alliances",
    subheadline:
      "We collaborate with commercial real estate operators, legal diligence firms, payment rails, and institutional advisory partners.",
    ctaHeadline: "Interested in becoming a strategic partner?",
    ctaDescription:
      "Collaborate with Accrelith on deal origination, institutional co-investment, underwriting technology, or legal verification.",
  });
  const [partners, setPartners] = useState([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      fetchPublicCms("/pages/page_partners", { signal: controller.signal }),
      fetchPublicCms("/partners", { signal: controller.signal }),
    ])
      .then(([pageRes, partnerRes]) => {
        if (pageRes?.page?.content) {
          setPageMeta((prev) => ({ ...prev, ...pageRes.page.content }));
        }
        if (Array.isArray(partnerRes?.partners)) {
          setPartners(partnerRes.partners);
        }
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);

  const filtered = useMemo(() => {
    if (filter === "all") return partners;
    return partners.filter((p) => p.partnerType === filter);
  }, [partners, filter]);

  return (
    <main className="flex-1 bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <CmsPageHero
        eyebrow={pageMeta.eyebrow}
        headline={pageMeta.headline}
        subheadline={pageMeta.subheadline}
        bannerUrl={pageMeta.heroBannerUrl}
      />

      <section className="mx-auto max-w-6xl px-5 py-14 sm:px-6">
        <div role="tablist" aria-label="Filter partners by type" className="flex flex-wrap justify-center gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                filter === f.id
                  ? "bg-[var(--nav-active-bg)] text-[var(--nav-active-ink)]"
                  : "border border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--ink-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink-primary)]"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="m3-card h-52 animate-pulse bg-white" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="m3-card mt-10 p-10 text-center text-sm text-[#5c5f66]">
            No entries published under this category yet.
          </div>
        ) : (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((partner) => {
              const logo = resolveMediaUrl(partner.logoUrl);
              return (
                <article key={partner._id} className="m3-card m3-card-interactive flex flex-col p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-12 min-w-12 items-center justify-center rounded-2xl border border-[#ececf1] bg-[#faf9fd] px-3">
                      {logo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={logo}
                          alt={`${partner.name} logo`}
                          className="h-7 w-auto max-w-[120px] object-contain"
                        />
                      ) : (
                        <Building2 className="h-5 w-5 text-[#5e3bee]" aria-hidden="true" />
                      )}
                    </div>
                    <span className="rounded-full bg-[#f2ecff] px-2.5 py-0.5 text-[10px] font-semibold uppercase text-[#4b29d6]">
                      {formatLabel(partner.partnerType)}
                    </span>
                  </div>

                  <h2 className="mt-4 text-lg font-semibold text-[#141416]">{partner.name}</h2>
                  {partner.industry && (
                    <p className="text-xs font-medium text-[#5e3bee]">{partner.industry}</p>
                  )}
                  {partner.description && (
                    <p className="mt-2.5 flex-1 text-sm leading-relaxed text-[#5c5f66]">
                      {partner.description}
                    </p>
                  )}

                  {partner.websiteUrl && isSafeMediaUrl(partner.websiteUrl) && (
                    <a
                      href={partner.websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#5e3bee] hover:underline"
                    >
                      Visit website <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                </article>
              );
            })}
          </div>
        )}

        <div className="dash-card mt-14 p-10 text-center">
          <h2 className="font-display text-2xl font-semibold text-[#141416] sm:text-3xl">
            {pageMeta.ctaHeadline}
          </h2>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-[#5c5f66]">
            {pageMeta.ctaDescription}
          </p>
          <Link href="/contact" className="btn-m3-primary mt-6 px-7 py-2.5 text-sm font-semibold">
            Partner With Us
          </Link>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
