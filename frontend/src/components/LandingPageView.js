"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Star } from "lucide-react";
import AccrelithLogo from "@/components/AccrelithLogo";
import RoleJourneyGuide from "@/components/RoleJourneyGuide";
import SiteFooter from "@/components/SiteFooter";
import {
  DEFAULT_SITE_SETTINGS,
  fetchPublicCms,
  formatCmsDate,
  formatLabel,
  isDirectVideoUrl,
  resolveMediaUrl,
} from "@/lib/cms";

const FALLBACK_HOME = {
  heroBadge: "Institutional Private Credit & CRE Platform",
  heroHeadline: "Turn private credit into confidence",
  heroSubheadline:
    "Originate commercial real estate loans, govern multi-stage diligence approvals, and explore role-protected data rooms in one transparent platform.",
  heroPrimaryCtaLabel: "Explore Marketplace",
  heroPrimaryCtaUrl: "/marketplace",
  heroSecondaryCtaLabel: "Explore Our Services",
  heroSecondaryCtaUrl: "/services",
  heroBannerUrl: "",
  heroVideoUrl: "",
  visionEyebrow: "Our Vision",
  visionHeadline: "Making institutional-grade real estate debt transparent and accessible",
  visionDescription:
    "Accrelith replaces disconnected spreadsheets with one structured lending lifecycle for borrowers, admins, and investors.",
  usps: [
    {
      title: "Structured Deal Discovery",
      description:
        "Search by title, code, or location, filter by asset class and APY, and inspect bounded funding progress.",
      highlight: "Transparent underwriting",
    },
    {
      title: "Protected Data Rooms",
      description:
        "Inspect categorized diligence metadata enforced on the server by role and deal ownership.",
      highlight: "Enterprise VDR security",
    },
    {
      title: "End-to-End Role Portals",
      description:
        "Borrowers originate proposals, admins approve listings, and investors track simulated allocations.",
      highlight: "Audit-ready lifecycle",
    },
  ],
  metrics: [
    { label: "Target Annualized Yield", value: "10.5%–12.8%", note: "Senior-secured CRE notes" },
    { label: "Average Loan-to-Value", value: "58.6%", note: "Conservative collateral cushions" },
    { label: "Verification Controls", value: "6-Stage", note: "Diligence & compliance sign-off" },
    { label: "Portal Availability", value: "24/7", note: "Real-time investor & borrower access" },
  ],
  ctaHeadline: "Your private credit, your clarity. Accrelith",
  ctaSubheadline:
    "Join institutional investors, commercial developers, and credit operations teams building smarter real estate capital markets.",
};

const FALLBACK_TESTIMONIALS = [
  {
    _id: "f1",
    authorName: "Institutional & Retail Investors",
    authorRole: "Private Credit Discovery",
    companyName: "",
    rating: 5,
    quote:
      "Accrelith turns fragmented deal spreadsheets into clear target APY, LTV, and diligence metadata before any allocation is simulated.",
  },
  {
    _id: "f2",
    authorName: "Commercial Real Estate Borrowers",
    authorRole: "Structured Origination",
    companyName: "",
    rating: 5,
    quote:
      "Submitting bridge and development financing proposals with standardized Data Room placeholders takes minutes instead of back-and-forth emails.",
  },
  {
    _id: "f3",
    authorName: "Credit & Operations Admins",
    authorRole: "Pipeline Governance",
    companyName: "",
    rating: 5,
    quote:
      "Every borrower submission enters a controlled review queue with explicit publish controls, document toggles, and full role separation.",
  },
];

const HERO_TABS = ["Overview", "Marketplace", "Data Room", "Portfolio"];

function getInitials(name = "") {
  return String(name)
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("") || "AC";
}

export default function LandingPageView() {
  const router = useRouter();
  const rootRef = useRef(null);
  const [heroEmail, setHeroEmail] = useState("");
  const [activeHeroTab, setActiveHeroTab] = useState("Overview");
  const [activeStory, setActiveStory] = useState(0);

  const [homeContent, setHomeContent] = useState(FALLBACK_HOME);
  const [siteSettings, setSiteSettings] = useState(DEFAULT_SITE_SETTINGS);
  const [services, setServices] = useState([]);
  const [partners, setPartners] = useState([]);
  const [testimonials, setTestimonials] = useState(FALLBACK_TESTIMONIALS);
  const [posts, setPosts] = useState([]);

  useEffect(() => {
    const controller = new AbortController();
    fetchPublicCms("/bootstrap", { signal: controller.signal }).then((data) => {
      if (!data?.success) return;
      if (data.pages?.page_home?.content) {
        setHomeContent({ ...FALLBACK_HOME, ...data.pages.page_home.content });
      }
      if (data.pages?.site_settings?.content) {
        setSiteSettings({ ...DEFAULT_SITE_SETTINGS, ...data.pages.site_settings.content });
      }
      if (Array.isArray(data.services)) setServices(data.services.slice(0, 3));
      if (Array.isArray(data.partners)) setPartners(data.partners.slice(0, 8));
      if (Array.isArray(data.testimonials) && data.testimonials.length > 0) {
        setTestimonials(data.testimonials.slice(0, 6));
        setActiveStory(0);
      }
      if (Array.isArray(data.posts)) setPosts(data.posts.slice(0, 3));
    });
    return () => controller.abort();
  }, []);

  // IntersectionObserver fallback only when native CSS scroll-driven animations are unsupported
  useEffect(() => {
    const container = rootRef.current;
    if (!container) return undefined;

    const prefersMotion = window.matchMedia(
      "(prefers-reduced-motion: no-preference)"
    ).matches;
    const supportsViewTimeline =
      typeof CSS !== "undefined" &&
      CSS.supports("(animation-timeline: view()) and (animation-range: entry)");

    if (!prefersMotion || supportsViewTimeline) {
      return undefined;
    }

    const targets = Array.from(
      container.querySelectorAll(
        ".scroll-reveal, .scroll-reveal-left, .scroll-reveal-right"
      )
    );

    if (targets.length === 0) return undefined;

    for (const el of targets) {
      el.classList.add("reveal-fallback-pending");
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.remove("reveal-fallback-pending");
            entry.target.classList.add("reveal-fallback-visible");
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.14 }
    );

    for (const el of targets) {
      observer.observe(el);
    }

    return () => observer.disconnect();
  }, [services.length, posts.length, partners.length]);

  function handleHeroSubmit(e) {
    e.preventDefault();
    const trimmed = heroEmail.trim();
    if (trimmed) {
      router.push(`/register?email=${encodeURIComponent(trimmed)}`);
    } else {
      router.push(homeContent.heroPrimaryCtaUrl || "/marketplace");
    }
  }

  const currentStory = testimonials[activeStory] || testimonials[0] || FALLBACK_TESTIMONIALS[0];
  const heroBanner = resolveMediaUrl(homeContent.heroBannerUrl);
  const heroVideo = resolveMediaUrl(homeContent.heroVideoUrl);
  const usps = Array.isArray(homeContent.usps) && homeContent.usps.length > 0 ? homeContent.usps : FALLBACK_HOME.usps;
  const metrics = Array.isArray(homeContent.metrics) && homeContent.metrics.length > 0 ? homeContent.metrics : FALLBACK_HOME.metrics;

  return (
    <main ref={rootRef} className="flex-1 bg-white text-[#141416]">
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden bg-[radial-gradient(ellipse_at_top,_#e7dcff_0%,_#f5f1ff_45%,_#ffffff_85%)] px-5 pb-20 pt-14 sm:px-6 sm:pt-20">
        {heroBanner && !heroVideo && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-12">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={heroBanner} alt="" className="h-full w-full object-cover" />
          </div>
        )}
        {heroVideo && isDirectVideoUrl(heroVideo) && (
          <video
            aria-hidden="true"
            src={heroVideo}
            autoPlay
            muted
            loop
            playsInline
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-12"
          />
        )}

        <div className="relative z-10 mx-auto max-w-5xl text-center">
          <div className="hero-animate" style={{ "--hero-delay": "0ms" }}>
            <Link
              href={homeContent.heroSecondaryCtaUrl || "/services"}
              className="inline-flex items-center gap-2 rounded-full bg-[#623cea] px-4 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-[#512fd4]"
            >
              <span>{homeContent.heroBadge}</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>

          <h1
            className="hero-animate mx-auto mt-7 max-w-3xl text-4xl font-semibold tracking-tight text-[#141416] sm:text-6xl sm:leading-[1.08]"
            style={{ "--hero-delay": "70ms" }}
          >
            {homeContent.heroHeadline}
          </h1>

          <p
            className="hero-animate mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[#5c5f66] sm:text-lg"
            style={{ "--hero-delay": "140ms" }}
          >
            {homeContent.heroSubheadline}
          </p>

          <form
            onSubmit={handleHeroSubmit}
            className="hero-animate mx-auto mt-8 flex max-w-md items-center rounded-full border border-[#e2ddf5] bg-white p-1.5 shadow-[0_8px_30px_rgba(98,60,234,0.08)]"
            style={{ "--hero-delay": "210ms" }}
          >
            <label htmlFor="landing-hero-email" className="visually-hidden">
              Email address
            </label>
            <input
              id="landing-hero-email"
              type="email"
              autoComplete="email"
              value={heroEmail}
              onChange={(e) => setHeroEmail(e.target.value)}
              placeholder="Enter your email"
              className="min-w-0 flex-1 bg-transparent px-4 py-2 text-sm text-[#141416] placeholder-[#8c8f97] focus:outline-none"
            />
            <button
              type="submit"
              className="shrink-0 rounded-full bg-[#141416] px-5 py-2.5 text-xs font-medium text-white transition hover:bg-[#2a2a30] sm:text-sm"
            >
              {heroEmail.trim() ? "Get started" : homeContent.heroPrimaryCtaLabel || "Open Marketplace"}
            </button>
          </form>

          <div
            className="hero-animate mt-5 flex flex-wrap items-center justify-center gap-4 text-xs font-medium text-[#5c5f66]"
            style={{ "--hero-delay": "250ms" }}
          >
            <Link href={homeContent.heroSecondaryCtaUrl || "/services"} className="hover:text-[#4b29d6]">
              {homeContent.heroSecondaryCtaLabel || "Explore Services"} →
            </Link>
            <span aria-hidden="true" className="text-[#d4d2e0]">•</span>
            <Link href="/about" className="hover:text-[#4b29d6]">
              About Us →
            </Link>
            <span aria-hidden="true" className="text-[#d4d2e0]">•</span>
            <Link href="/contact" className="hover:text-[#4b29d6]">
              Talk to Our Team →
            </Link>
          </div>

          {/* Interactive Browser/Tablet Dashboard Mockup */}
          <div
            className="hero-animate mx-auto mt-12 max-w-4xl rounded-[28px] border-[8px] border-[#18181c] bg-white p-4 text-left shadow-[0_28px_70px_rgba(20,20,22,0.14)] sm:p-6"
            style={{ "--hero-delay": "290ms" }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#efeff3] pb-4">
              <AccrelithLogo variant="lockup" size="sm" />

              <div className="flex flex-wrap items-center gap-1 rounded-full bg-[#f5f5f8] p-1">
                {HERO_TABS.map((tab) => {
                  const active = activeHeroTab === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setActiveHeroTab(tab)}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                        active
                          ? "bg-[#141416] text-white"
                          : "text-[#5c5f66] hover:text-[#141416]"
                      }`}
                    >
                      {tab}
                    </button>
                  );
                })}
              </div>

              <Link
                href="/marketplace"
                className="rounded-full bg-[#141416] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#2a2a30]"
              >
                + Explore Deals
              </Link>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-lg font-semibold text-[#141416] sm:text-xl">
                  {activeHeroTab === "Overview" && "Good morning, Investor!"}
                  {activeHeroTab === "Marketplace" && "Active Open Deals"}
                  {activeHeroTab === "Data Room" && "Diligence Metadata Vault"}
                  {activeHeroTab === "Portfolio" && "Simulated Allocation Ledger"}
                </p>
                <p className="text-xs text-[#757882]">
                  Illustrative platform preview • Live CMS-managed website
                </p>
              </div>
              <span className="rounded-full bg-[#f2ecff] px-3 py-1 text-[11px] font-medium text-[#5e3bee]">
                Platform Preview
              </span>
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-3">
              <div className="flex flex-col justify-between rounded-2xl bg-[linear-gradient(135deg,_#6d4aff_0%,_#4b29d6_100%)] p-5 text-white">
                <div className="flex items-center justify-between text-xs text-white/80">
                  <span>{activeHeroTab === "Data Room" ? "Published Docs" : "Target Funding"}</span>
                  <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px]">
                    USD
                  </span>
                </div>
                <div className="my-5">
                  <p className="text-2xl font-semibold sm:text-3xl">
                    {activeHeroTab === "Data Room" ? "12 Records" : "$3,300,000"}
                  </p>
                  <p className="mt-1 text-xs text-white/80">
                    {activeHeroTab === "Data Room"
                      ? "Role-verified metadata only"
                      : "Across 3 open CRE facilities"}
                  </p>
                </div>
                <div className="flex items-center justify-between border-t border-white/15 pt-3 text-xs text-white/90">
                  <span>Avg Target APY</span>
                  <span className="font-semibold">11.25%</span>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-2xl border border-[#ececf1] bg-[#fafafa] p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#5c5f66]">
                    Funding Velocity
                  </span>
                  <span className="rounded-full bg-[#e8f6ee] px-2 py-0.5 text-[11px] font-medium text-[#16794c]">
                    60.6% Funded
                  </span>
                </div>
                <div className="my-4">
                  <p className="text-2xl font-semibold text-[#141416]">$2.00M</p>
                  <p className="text-xs text-[#757882]">Simulated capital committed</p>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2">
                  <div>
                    <div className="h-2.5 rounded-full bg-[#6d4aff]" />
                    <p className="mt-1.5 text-[10px] text-[#757882]">CRD-0042</p>
                  </div>
                  <div>
                    <div className="h-2.5 rounded-full bg-[#a68eff]" />
                    <p className="mt-1.5 text-[10px] text-[#757882]">CRD-0043</p>
                  </div>
                  <div>
                    <div className="h-2.5 rounded-full bg-[#dfd7ff]" />
                    <p className="mt-1.5 text-[10px] text-[#757882]">CRD-0044</p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-center justify-between rounded-2xl border border-[#ececf1] bg-white p-5">
                <div className="flex w-full items-center justify-between">
                  <span className="text-xs font-medium text-[#5c5f66]">
                    Asset Mix
                  </span>
                  <span className="text-[11px] text-[#8c8f97]">58.6% Avg LTV</span>
                </div>

                <div className="relative my-3 flex h-28 w-28 items-center justify-center rounded-full bg-[conic-gradient(#6d4aff_0_45%,#f59e0b_45%_75%,#10b981_75%_100%)]">
                  <div className="flex h-20 w-20 flex-col items-center justify-center rounded-full bg-white">
                    <span className="text-sm font-semibold text-[#141416]">3 Deals</span>
                    <span className="text-[10px] text-[#757882]">Open</span>
                  </div>
                </div>

                <div className="flex w-full justify-center gap-3 text-[10px] text-[#5c5f66]">
                  <span className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-[#6d4aff]" />
                    Multifamily
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-[#f59e0b]" />
                    Commercial
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-[#10b981]" />
                    Residential
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. DYNAMIC CLIENTS & PARTNERS STRIP */}
      <section className="border-y border-[#f0f0f4] bg-white px-6 py-8">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-4 text-sm font-semibold text-[#7d808c]">
            {partners.length > 0 ? (
              partners.map((partner) => (
                <Link
                  key={partner._id}
                  href="/partners"
                  className="inline-flex items-center gap-2 transition-colors hover:text-[#4b29d6]"
                >
                  {partner.logoUrl && resolveMediaUrl(partner.logoUrl) ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={resolveMediaUrl(partner.logoUrl)}
                      alt={partner.name}
                      className="h-6 w-auto object-contain"
                    />
                  ) : (
                    <span>{partner.name}</span>
                  )}
                </Link>
              ))
            ) : (
              <>
                <span>Meridian Capital Group</span>
                <span>Apex Property Holdings</span>
                <span>Razorpay Enterprise</span>
                <span>ClearTitle Legal Partners</span>
                <span>Northstar Valuation Labs</span>
              </>
            )}
          </div>
        </div>
      </section>

      {/* 2B. KEY PLATFORM METRICS */}
      <section className="bg-[#faf9fd] px-6 py-14">
        <div className="mx-auto grid max-w-6xl gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.map((m, idx) => (
            <div key={idx} className="m3-card p-6 text-center">
              <p className="font-display text-3xl font-bold tracking-tight text-[#4b29d6]">
                {m.value}
              </p>
              <p className="mt-1.5 text-sm font-semibold text-[#141416]">{m.label}</p>
              {m.note && <p className="mt-1 text-xs text-[#6d6f78]">{m.note}</p>}
            </div>
          ))}
        </div>
      </section>

      {/* 2C. INTERACTIVE INVESTOR / BORROWER TUTORIAL GUIDE */}
      <RoleJourneyGuide />

      {/* 3. OUR VISION & USPs */}
      <section className="bg-white px-6 py-20">
        <div className="mx-auto max-w-6xl">
          <div className="text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e6e6eb] bg-[#fafafa] px-3.5 py-1 text-xs font-medium text-[#5c5f66]">
              {homeContent.visionEyebrow || "Our Vision"}
            </span>
            <h2 className="mx-auto mt-4 max-w-3xl text-3xl font-semibold tracking-tight text-[#141416] sm:text-5xl">
              {homeContent.visionHeadline}
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-base text-[#62646c]">
              {homeContent.visionDescription}
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {usps.map((usp, idx) => (
              <article key={idx} className="m3-card m3-card-interactive flex flex-col p-6">
                <span className="inline-flex w-fit rounded-full bg-[#f2ecff] px-3 py-1 text-[11px] font-semibold text-[#5e3bee]">
                  {usp.highlight || `0${idx + 1}`}
                </span>
                <h3 className="mt-4 text-lg font-semibold text-[#141416]">{usp.title}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-[#62646c]">
                  {usp.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 4. FEATURED SERVICES & PRODUCTS (DYNAMIC FROM CMS) */}
      {services.length > 0 && (
        <section className="border-y border-[#efedf7] bg-[#faf9fd] px-6 py-20">
          <div className="mx-auto max-w-6xl">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <span className="inline-flex rounded-full bg-[#f2ecff] px-3 py-1 text-xs font-semibold text-[#5e3bee]">
                  Key Offerings
                </span>
                <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#141416] sm:text-4xl">
                  Services &amp; Products
                </h2>
              </div>
              <Link href="/services" className="btn-m3-outlined px-5 py-2 text-xs font-semibold">
                View all offerings <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {services.map((svc) => (
                <article key={svc._id} className="m3-card m3-card-interactive flex flex-col p-6">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-[#f2ecff] px-2.5 py-0.5 text-[11px] font-semibold uppercase text-[#5e3bee]">
                      {formatLabel(svc.category)}
                    </span>
                    <span className="text-xs font-semibold text-[#146c43]">
                      {svc.pricingLabel}
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-semibold text-[#141416]">{svc.name}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-[#5c5f66]">
                    {svc.tagline || svc.description}
                  </p>
                  <Link
                    href={svc.ctaUrl || "/services"}
                    className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#5e3bee] hover:text-[#4b29d6]"
                  >
                    {svc.ctaText || "Learn more"} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 5. INTERACTIVE TESTIMONIALS CAROUSEL (DYNAMIC FROM CMS) */}
      <section className="bg-white px-6 py-20">
        <div className="mx-auto max-w-4xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e6e6eb] bg-[#fafafa] px-3.5 py-1 text-xs font-medium text-[#5c5f66]">
            Testimonials &amp; Perspectives
          </span>

          <h2 className="mt-4 text-3xl font-semibold tracking-tight text-[#141416] sm:text-5xl">
            Trusted by every stakeholder
          </h2>

          <div className="relative mx-auto mt-12 flex max-w-lg items-center justify-center py-6">
            <div
              aria-hidden="true"
              className="absolute inset-x-10 top-6 bottom-6 -rotate-12 rounded-3xl border border-[#efeff4] bg-[#fafafa]"
            />
            <div
              aria-hidden="true"
              className="absolute inset-x-6 top-4 bottom-4 rotate-6 rounded-3xl border border-[#efeff4] bg-[#fcfcfd]"
            />

            <article
              key={currentStory._id || currentStory.authorName}
              className="hero-animate relative z-10 w-full rounded-3xl border border-[#e6e6eb] bg-white p-8 shadow-[0_24px_60px_rgba(20,20,22,0.08)]"
            >
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#f2ecff] text-sm font-semibold text-[#5e3bee]">
                {getInitials(currentStory.authorName)}
              </div>

              <h3 className="mt-4 text-lg font-semibold text-[#141416]">
                {currentStory.authorName}
              </h3>
              <p className="text-xs text-[#757882]">
                {[currentStory.authorRole, currentStory.companyName].filter(Boolean).join(" · ")}
              </p>

              <p className="mt-3 inline-flex items-center gap-0.5 text-amber-500">
                {Array.from({ length: currentStory.rating || 5 }).map((_, i) => (
                  <Star key={i} className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                ))}
                <span className="ml-1.5 text-xs font-semibold text-[#141416]">
                  {(currentStory.rating || 5).toFixed(1)}
                </span>
              </p>

              <p className="mt-4 text-sm leading-relaxed text-[#4b4e57]">
                &ldquo;{currentStory.quote}&rdquo;
              </p>
            </article>
          </div>

          <div
            role="group"
            aria-label="Select testimonial"
            className="mt-4 flex items-center justify-center gap-2"
          >
            {testimonials.map((card, idx) => {
              const active = idx === activeStory;
              return (
                <button
                  key={card._id || idx}
                  type="button"
                  aria-label={`View testimonial from ${card.authorName}`}
                  aria-pressed={active}
                  onClick={() => setActiveStory(idx)}
                  className={`h-2 rounded-full transition-all ${
                    active ? "w-8 bg-[#6d4aff]" : "w-4 bg-[#e0e0e8] hover:bg-[#c8c8d4]"
                  }`}
                />
              );
            })}
          </div>

          <div className="mt-6">
            <Link href="/testimonials" className="text-sm font-semibold text-[#5e3bee] hover:underline">
              Read all customer stories →
            </Link>
          </div>
        </div>
      </section>

      {/* 6. LATEST BLOG / INSIGHTS PREVIEW */}
      {posts.length > 0 && (
        <section className="border-t border-[#efedf7] bg-[#faf9fd] px-6 py-20">
          <div className="mx-auto max-w-6xl">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <span className="inline-flex rounded-full bg-[#f2ecff] px-3 py-1 text-xs font-semibold text-[#5e3bee]">
                  Blog &amp; Insights
                </span>
                <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#141416] sm:text-4xl">
                  Latest updates &amp; research
                </h2>
              </div>
              <Link href="/blog" className="btn-m3-outlined px-5 py-2 text-xs font-semibold">
                All articles <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {posts.map((post) => (
                <article key={post._id} className="m3-card m3-card-interactive flex flex-col overflow-hidden">
                  {post.coverImageUrl && resolveMediaUrl(post.coverImageUrl) && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={resolveMediaUrl(post.coverImageUrl)}
                      alt={post.title}
                      className="h-44 w-full object-cover"
                    />
                  )}
                  <div className="flex flex-1 flex-col p-6">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#6d6f78]">
                      <span className="rounded-full bg-[#f2ecff] px-2.5 py-0.5 font-semibold text-[#5e3bee]">
                        {formatLabel(post.category)}
                      </span>
                      <span>{formatCmsDate(post.publishedAt || post.createdAt)}</span>
                    </div>
                    <h3 className="mt-3 text-lg font-semibold leading-snug text-[#141416]">
                      <Link href={`/blog/${post.slug}`} className="hover:text-[#4b29d6]">
                        {post.title}
                      </Link>
                    </h3>
                    <p className="mt-2 flex-1 text-sm text-[#5c5f66] line-clamp-3">
                      {post.excerpt}
                    </p>
                    <Link
                      href={`/blog/${post.slug}`}
                      className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#5e3bee] hover:text-[#4b29d6]"
                    >
                      Read article <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 7. SOFT LAVENDER CTA BANNER */}
      <section className="bg-white px-5 pb-16 pt-10 sm:px-6">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[32px] bg-[radial-gradient(circle_at_center,_#ebe2ff_0%,_#f5f1ff_60%,_#f9f7ff_100%)] px-6 py-20 text-center">
          <div className="relative z-10 mx-auto max-w-xl">
            <div className="mx-auto inline-flex h-16 w-16 items-center justify-center rounded-2xl border border-[#e6e8f0] bg-white p-2 shadow-md">
              <AccrelithLogo variant="mark" className="h-10 w-auto" decorative />
            </div>

            <h2 className="mt-6 text-3xl font-semibold tracking-tight text-[#141416] sm:text-5xl">
              {homeContent.ctaHeadline}
            </h2>
            {homeContent.ctaSubheadline && (
              <p className="mt-3 text-sm leading-relaxed text-[#5c5f66] sm:text-base">
                {homeContent.ctaSubheadline}
              </p>
            )}

            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link
                href={homeContent.heroPrimaryCtaUrl || "/marketplace"}
                className="btn-m3-navy px-7 py-3 text-sm font-medium"
              >
                {homeContent.heroPrimaryCtaLabel || "Explore Marketplace"}
              </Link>
              <Link
                href="/contact"
                className="btn-m3-outlined px-7 py-3 text-sm font-medium"
              >
                Contact Our Team
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 8. DYNAMIC SITE FOOTER (ALL 10 PAGES LINKED) */}
      <SiteFooter settingsOverride={siteSettings} />
    </main>
  );
}
