"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Quote, Star } from "lucide-react";
import CmsPageHero from "@/components/CmsPageHero";
import SiteFooter from "@/components/SiteFooter";
import { fetchPublicCms, formatLabel, resolveMediaUrl } from "@/lib/cms";

const FILTERS = [
  { id: "all", label: "All Reviews" },
  { id: "investor", label: "Investors" },
  { id: "borrower", label: "Borrowers" },
  { id: "institutional", label: "Institutional" },
  { id: "partner", label: "Partners" },
];

export default function TestimonialsPage() {
  const [pageMeta, setPageMeta] = useState({
    eyebrow: "Testimonials",
    headline: "Stories from investors, borrowers & partners",
    subheadline:
      "Discover how real estate sponsors, credit committees, and capital allocators use Accrelith to move faster with stronger confidence.",
  });
  const [testimonials, setTestimonials] = useState([]);
  const [summary, setSummary] = useState({ total: 0, averageRating: 5.0 });
  const [category, setCategory] = useState("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      fetchPublicCms("/pages/page_testimonials", { signal: controller.signal }),
      fetchPublicCms("/testimonials", { signal: controller.signal }),
    ])
      .then(([pageRes, tRes]) => {
        if (pageRes?.page?.content) {
          setPageMeta((prev) => ({ ...prev, ...pageRes.page.content }));
        }
        if (Array.isArray(tRes?.testimonials)) {
          setTestimonials(tRes.testimonials);
        }
        if (tRes?.summary) setSummary(tRes.summary);
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);

  const filtered = useMemo(() => {
    if (category === "all") return testimonials;
    return testimonials.filter((t) => t.category === category);
  }, [testimonials, category]);

  return (
    <main className="flex-1 bg-[#faf9fd] text-[#141416]">
      <CmsPageHero
        eyebrow={pageMeta.eyebrow}
        headline={pageMeta.headline}
        subheadline={pageMeta.subheadline}
        bannerUrl={pageMeta.heroBannerUrl}
      />

      <section className="mx-auto max-w-6xl px-5 py-14 sm:px-6">
        {/* Aggregate Rating Banner */}
        <div className="m3-card mb-10 flex flex-wrap items-center justify-between gap-4 p-6">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,_#6d4aff_0%,_#4b29d6_100%)] font-display text-2xl font-bold text-white">
              {Number(summary.averageRating || 5).toFixed(1)}
            </div>
            <div>
              <div className="flex items-center gap-0.5 text-amber-400">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Star key={i} className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden="true" />
                ))}
              </div>
              <p className="mt-1 text-sm font-semibold text-[#141416]">
                Average customer satisfaction rating
              </p>
              <p className="text-xs text-[#6d6f78]">
                Based on {summary.total || testimonials.length} published stakeholder stories
              </p>
            </div>
          </div>

          <Link href="/contact" className="btn-m3-tonal px-5 py-2 text-xs font-semibold">
            Share your experience
          </Link>
        </div>

        <div role="tablist" aria-label="Filter reviews by stakeholder" className="flex flex-wrap justify-center gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={category === f.id}
              onClick={() => setCategory(f.id)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                category === f.id
                  ? "bg-[#5e3bee] text-white"
                  : "border border-[#e2e2ea] bg-white text-[#4b4e57] hover:border-[#6d4aff]"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="m3-card h-60 animate-pulse bg-white" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="m3-card mt-10 p-10 text-center text-sm text-[#5c5f66]">
            No testimonials published in this category yet.
          </div>
        ) : (
          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((item) => {
              const avatar = resolveMediaUrl(item.avatarUrl);
              const initials = String(item.authorName || "A")
                .split(" ")
                .filter(Boolean)
                .slice(0, 2)
                .map((p) => p[0]?.toUpperCase())
                .join("");
              return (
                <article key={item._id} className="m3-card m3-card-interactive flex flex-col p-6">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: item.rating || 5 }).map((_, i) => (
                        <Star key={i} className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden="true" />
                      ))}
                    </div>
                    <Quote className="h-5 w-5 text-[#d6c9ff]" aria-hidden="true" />
                  </div>

                  {item.headline && (
                    <h2 className="mt-3 text-base font-semibold text-[#141416]">
                      {item.headline}
                    </h2>
                  )}

                  <p className="mt-2 flex-1 text-sm leading-relaxed text-[#4b4e57]">
                    &ldquo;{item.quote}&rdquo;
                  </p>

                  <div className="mt-5 flex items-center gap-3 border-t border-[#efedf7] pt-4">
                    {avatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={avatar}
                        alt={item.authorName}
                        className="h-10 w-10 rounded-full object-cover"
                      />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#f2ecff] text-xs font-bold text-[#5e3bee]">
                        {initials}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#141416]">
                        {item.authorName}
                      </p>
                      <p className="truncate text-xs text-[#6d6f78]">
                        {[item.authorRole, item.companyName].filter(Boolean).join(" · ") ||
                          formatLabel(item.category)}
                      </p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <SiteFooter />
    </main>
  );
}
