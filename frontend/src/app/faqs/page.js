"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import CmsPageHero from "@/components/CmsPageHero";
import SiteFooter from "@/components/SiteFooter";
import { fetchPublicCms, formatLabel } from "@/lib/cms";

const CATEGORIES = [
  { id: "all", label: "All Topics" },
  { id: "general", label: "General" },
  { id: "investing", label: "Investing" },
  { id: "borrowing", label: "Borrowing" },
  { id: "security", label: "Security & VDR" },
  { id: "payments", label: "Payments" },
  { id: "careers", label: "Careers" },
];

export default function FaqsPage() {
  const [pageMeta, setPageMeta] = useState({
    eyebrow: "FAQs",
    headline: "Answers to common questions",
    subheadline:
      "Everything you need to know about Accrelith’s marketplace, underwriting process, security controls, payments, and career opportunities.",
  });
  const [faqs, setFaqs] = useState([]);
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [allExpanded, setAllExpanded] = useState(false);
  const [loading, setLoading] = useState(true);
  const accordionRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      fetchPublicCms("/pages/page_faqs", { signal: controller.signal }),
      fetchPublicCms("/faqs", { signal: controller.signal }),
    ])
      .then(([pageRes, faqRes]) => {
        if (pageRes?.page?.content) {
          setPageMeta((prev) => ({ ...prev, ...pageRes.page.content }));
        }
        if (Array.isArray(faqRes?.faqs)) {
          setFaqs(faqRes.faqs);
        }
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return faqs.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (!q) return true;
      return (
        String(item.question || "").toLowerCase().includes(q) ||
        String(item.answer || "").toLowerCase().includes(q)
      );
    });
  }, [faqs, category, query]);

  function handleToggleAll() {
    const container = accordionRef.current;
    if (!container) return;
    const next = !allExpanded;
    for (const details of container.querySelectorAll("details")) {
      details.open = next;
    }
    setAllExpanded(next);
  }

  return (
    <main className="flex-1 bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <CmsPageHero
        eyebrow={pageMeta.eyebrow}
        headline={pageMeta.headline}
        subheadline={pageMeta.subheadline}
        bannerUrl={pageMeta.heroBannerUrl}
      />

      <section className="mx-auto max-w-4xl px-5 py-14 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <search className="relative flex-1">
            <label htmlFor="faq-search" className="visually-hidden">
              Search frequently asked questions
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#757882]"
              aria-hidden="true"
            />
            <input
              id="faq-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search questions or keywords..."
              className="w-full rounded-full border border-[#e2e2ea] bg-white py-2.5 pl-10 pr-4 text-sm text-[#141416] focus:border-[#5e3bee]"
            />
          </search>

          {filtered.length > 0 && (
            <button
              type="button"
              aria-expanded={allExpanded}
              onClick={handleToggleAll}
              className="btn-m3-outlined shrink-0 px-4 py-2 text-xs font-semibold"
            >
              {allExpanded ? "Collapse all" : "Expand all"}
            </button>
          )}
        </div>

        <div role="tablist" aria-label="Filter FAQs by category" className="mt-5 flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={category === cat.id}
              onClick={() => {
                setCategory(cat.id);
                setAllExpanded(false);
              }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                category === cat.id
                  ? "bg-[var(--nav-active-bg)] text-[var(--nav-active-ink)]"
                  : "border border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--ink-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink-primary)]"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="mt-8 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="m3-card h-16 animate-pulse bg-white" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="m3-card mt-8 p-10 text-center text-sm text-[#5c5f66]">
            No FAQs matched your search. Try a different keyword or reach out directly.
          </div>
        ) : (
          <section
            ref={accordionRef}
            aria-label="Frequently asked questions"
            className="cms-accordion mt-8 space-y-3"
          >
            {filtered.map((faq) => (
              <details key={faq._id}>
                <summary>
                  <span className="flex-1 text-left">{faq.question}</span>
                  <span className="hidden rounded-full bg-[#f5f1ff] px-2.5 py-0.5 text-[10px] font-semibold text-[#5e3bee] sm:inline-block">
                    {formatLabel(faq.category)}
                  </span>
                </summary>
                <div className="cms-accordion-body">
                  <p className="whitespace-pre-line">{faq.answer}</p>
                </div>
              </details>
            ))}
          </section>
        )}

        <div className="mt-12 rounded-3xl border border-[#e6e2f5] bg-white p-8 text-center shadow-xs">
          <h2 className="text-lg font-semibold text-[#141416]">Still have questions?</h2>
          <p className="mt-1 text-sm text-[#5c5f66]">
            Our support and solutions team is happy to walk through your use case.
          </p>
          <Link href="/contact" className="btn-m3-primary mt-5 px-6 py-2.5 text-sm font-semibold">
            Contact Us
          </Link>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
