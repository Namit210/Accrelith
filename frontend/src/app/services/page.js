"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Building2,
  Check,
  Compass,
  FolderLock,
  Layers,
  ShieldCheck,
} from "lucide-react";
import CmsPageHero from "@/components/CmsPageHero";
import SiteFooter from "@/components/SiteFooter";
import { fetchPublicCms, formatLabel, resolveMediaUrl } from "@/lib/cms";

const ICON_MAP = {
  Compass,
  Building2,
  FolderLock,
  Activity,
  ShieldCheck,
  Layers,
};

const CATEGORIES = [
  { id: "all", label: "All Offerings" },
  { id: "service", label: "Services" },
  { id: "product", label: "Products" },
  { id: "solution", label: "Solutions" },
];

export default function ServicesPage() {
  const [pageMeta, setPageMeta] = useState({
    eyebrow: "Services & Products",
    headline: "End-to-end private credit solutions built for scale",
    subheadline:
      "From structured borrower origination and institutional diligence rooms to investor portfolio management and loan servicing automation.",
    ctaTitle: "Need a tailored capital markets setup?",
    ctaDescription:
      "Speak with our solutions team to configure workflows, data rooms, and onboarding for your organization.",
  });
  const [services, setServices] = useState([]);
  const [category, setCategory] = useState("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      fetchPublicCms("/pages/page_services", { signal: controller.signal }),
      fetchPublicCms("/services", { signal: controller.signal }),
    ])
      .then(([pageRes, svcRes]) => {
        if (pageRes?.page?.content) {
          setPageMeta((prev) => ({ ...prev, ...pageRes.page.content }));
        }
        if (Array.isArray(svcRes?.services)) {
          setServices(svcRes.services);
        }
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);

  const filtered = useMemo(() => {
    if (category === "all") return services;
    return services.filter((s) => s.category === category);
  }, [services, category]);

  return (
    <main className="flex-1 bg-[#faf9fd] text-[#141416]">
      <CmsPageHero
        eyebrow={pageMeta.eyebrow}
        headline={pageMeta.headline}
        subheadline={pageMeta.subheadline}
        bannerUrl={pageMeta.heroBannerUrl}
        actions={
          <>
            <Link href="/marketplace" className="btn-m3-primary px-6 py-2.5 text-sm">
              View Live Marketplace
            </Link>
            <Link href="/contact" className="btn-m3-outlined px-6 py-2.5 text-sm">
              Request a Demo
            </Link>
          </>
        }
      />

      <section className="mx-auto max-w-6xl px-5 py-14 sm:px-6">
        <div role="tablist" aria-label="Filter offerings by category" className="flex flex-wrap justify-center gap-2">
          {CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(cat.id)}
                className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                  active
                    ? "bg-[#5e3bee] text-white shadow-sm"
                    : "border border-[#e2e2ea] bg-white text-[#4b4e57] hover:border-[#6d4aff] hover:text-[#4b29d6]"
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="m3-card h-80 animate-pulse bg-white p-6" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="m3-card mt-10 p-10 text-center text-sm text-[#5c5f66]">
            No published offerings found in this category yet.
          </div>
        ) : (
          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((svc) => {
              const Icon = ICON_MAP[svc.iconName] || Layers;
              const imgUrl = resolveMediaUrl(svc.mediaUrl);
              return (
                <article
                  key={svc._id}
                  className="m3-card m3-card-interactive flex flex-col overflow-hidden"
                >
                  {imgUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={imgUrl} alt={svc.name} className="h-44 w-full object-cover" />
                  )}
                  <div className="flex flex-1 flex-col p-6">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#f2ecff] text-[#5e3bee]">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="rounded-full bg-[#f5f1ff] px-2.5 py-0.5 text-[11px] font-semibold uppercase text-[#4b29d6]">
                        {formatLabel(svc.category)}
                      </span>
                    </div>

                    <h2 className="mt-4 text-xl font-semibold text-[#141416]">{svc.name}</h2>
                    {svc.tagline && (
                      <p className="mt-1 text-xs font-medium text-[#5e3bee]">{svc.tagline}</p>
                    )}
                    <p className="mt-3 text-sm leading-relaxed text-[#5c5f66]">
                      {svc.description}
                    </p>

                    {Array.isArray(svc.features) && svc.features.length > 0 && (
                      <ul className="mt-5 space-y-2 border-t border-[#efedf7] pt-4 text-xs text-[#3f424a]">
                        {svc.features.map((feat, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#10b981]" aria-hidden="true" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    <div className="mt-auto pt-6">
                      <div className="rounded-2xl bg-[#f7f4ff] px-4 py-3">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6d6f78]">
                          Pricing / Fee Structure
                        </p>
                        <p className="mt-0.5 text-sm font-bold text-[#141416]">
                          {svc.pricingLabel || "Custom Pricing"}
                        </p>
                      </div>
                      <Link
                        href={svc.ctaUrl || "/contact"}
                        className="btn-m3-primary mt-4 w-full py-2.5 text-xs font-semibold"
                      >
                        {svc.ctaText || "Learn More"}
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Bottom CTA */}
        <div className="mt-14 rounded-3xl bg-[linear-gradient(135deg,_#151226_0%,_#381e78_100%)] p-8 text-center text-white sm:p-12">
          <h2 className="font-display text-2xl font-semibold sm:text-3xl">
            {pageMeta.ctaTitle}
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-white/85 sm:text-base">
            {pageMeta.ctaDescription}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/contact" className="btn-m3-primary px-6 py-2.5 text-sm">
              Contact Sales
            </Link>
            <Link href="/faqs" className="rounded-full border border-white/30 bg-white/10 px-6 py-2.5 text-sm font-medium text-white hover:bg-white/20">
              Browse FAQs
            </Link>
          </div>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
