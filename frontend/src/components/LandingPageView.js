"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AccrelithLogo from "@/components/AccrelithLogo";
import RoleJourneyGuide from "@/components/RoleJourneyGuide";

const PERSONA_CARDS = [
  {
    name: "Institutional & Retail Investors",
    subtitle: "Private Credit Discovery",
    rating: "5.0",
    quote:
      "Accrelith turns fragmented deal spreadsheets into clear target APY, LTV, and diligence metadata before any allocation is simulated.",
    initials: "IN",
  },
  {
    name: "Commercial Real Estate Borrowers",
    subtitle: "Structured Origination",
    rating: "5.0",
    quote:
      "Submitting bridge and development financing proposals with standardized Data Room placeholders takes minutes instead of back-and-forth emails.",
    initials: "BR",
  },
  {
    name: "Credit & Operations Admins",
    subtitle: "Pipeline Governance",
    rating: "5.0",
    quote:
      "Every borrower submission enters a controlled review queue with explicit publish controls, document toggles, and full role separation.",
    initials: "AD",
  },
  {
    name: "Compliance & Diligence Teams",
    subtitle: "Role-Scoped Access",
    rating: "5.0",
    quote:
      "Server-side document authorization ensures unpublished drafts and private metadata never leak to unauthenticated visitors.",
    initials: "CM",
  },
];

const HERO_TABS = ["Overview", "Marketplace", "Data Room", "Portfolio"];

export default function LandingPageView() {
  const router = useRouter();
  const rootRef = useRef(null);
  const [heroEmail, setHeroEmail] = useState("");
  const [activeHeroTab, setActiveHeroTab] = useState("Overview");
  const [activeStory, setActiveStory] = useState(0);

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
  }, []);

  function handleHeroSubmit(e) {
    e.preventDefault();
    const trimmed = heroEmail.trim();
    if (trimmed) {
      router.push(`/register?email=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/marketplace");
    }
  }

  const currentStory = PERSONA_CARDS[activeStory];

  return (
    <main ref={rootRef} className="flex-1 bg-white text-[#141416]">
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden bg-[radial-gradient(ellipse_at_top,_#e7dcff_0%,_#f5f1ff_45%,_#ffffff_85%)] px-5 pb-20 pt-14 sm:px-6 sm:pt-20">
        <div className="mx-auto max-w-5xl text-center">
          <div className="hero-animate" style={{ "--hero-delay": "0ms" }}>
            <Link
              href="/marketplace"
              className="inline-flex items-center gap-2 rounded-full bg-[#623cea] px-4 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-[#512fd4]"
            >
              <span>Live Web2 Prototype • Simulated Demo</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>

          <h1
            className="hero-animate mx-auto mt-7 max-w-3xl text-4xl font-semibold tracking-tight text-[#141416] sm:text-6xl sm:leading-[1.08]"
            style={{ "--hero-delay": "70ms" }}
          >
            Turn private credit into confidence
          </h1>

          <p
            className="hero-animate mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[#5c5f66] sm:text-lg"
            style={{ "--hero-delay": "140ms" }}
          >
            Originate commercial real estate loans, govern deal approvals, and explore
            role-protected data rooms in one transparent platform.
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
              value={heroEmail}
              onChange={(e) => setHeroEmail(e.target.value)}
              placeholder="Enter your email"
              className="min-w-0 flex-1 bg-transparent px-4 py-2 text-sm text-[#141416] placeholder-[#8c8f97] focus:outline-none"
            />
            <button
              type="submit"
              className="shrink-0 rounded-full bg-[#141416] px-5 py-2.5 text-xs font-medium text-white transition hover:bg-[#2a2a30] sm:text-sm"
            >
              {heroEmail.trim() ? "Get started" : "Open Marketplace"}
            </button>
          </form>

          {/* Interactive Browser/Tablet Dashboard Mockup */}
          <div
            className="hero-animate mx-auto mt-14 max-w-4xl rounded-[28px] border-[8px] border-[#18181c] bg-white p-4 text-left shadow-[0_28px_70px_rgba(20,20,22,0.14)] sm:p-6"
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
                  Illustrative platform preview • Synthetic demo metrics
                </p>
              </div>
              <span className="rounded-full bg-[#f2ecff] px-3 py-1 text-[11px] font-medium text-[#5e3bee]">
                Demo Preview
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

      {/* 2. ARCHITECTURE & CAPABILITY STRIP */}
      <section className="border-y border-[#f0f0f4] bg-white px-6 py-8">
        <div className="scroll-reveal mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-x-10 gap-y-4 text-sm font-medium text-[#9a9da6]">
          <span>Next.js App Router</span>
          <span>Express REST API</span>
          <span>MongoDB Atlas</span>
          <span>Role-Scoped VDR</span>
          <span>HTTP-Only Sessions</span>
        </div>
      </section>

      {/* 2B. INTERACTIVE INVESTOR / BORROWER TUTORIAL GUIDE */}
      <RoleJourneyGuide />

      {/* 3. HOW ACCRELITH WORKS */}
      <section className="bg-white px-6 py-20">
        <div className="mx-auto max-w-5xl text-center">
          <div className="scroll-reveal">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e6e6eb] bg-[#fafafa] px-3.5 py-1 text-xs font-medium text-[#5c5f66]">
              How it works
            </span>

            <h2 className="mt-4 text-3xl font-semibold tracking-tight text-[#141416] sm:text-5xl">
              How Accrelith works
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-base text-[#62646c]">
              Accrelith replaces disconnected spreadsheets with one structured lending
              lifecycle for borrowers, admins, and investors.
            </p>
          </div>

          <div className="mt-14 grid items-center gap-6 md:grid-cols-3 md:gap-0">
            <div className="scroll-reveal-left rounded-3xl border border-[#ececf1] bg-white p-6 text-left shadow-[0_14px_40px_rgba(20,20,22,0.06)] transition hover:-translate-y-1 md:-rotate-3 md:translate-x-3">
              <div className="rounded-2xl bg-[linear-gradient(135deg,_#6d4aff_0%,_#512fd4_100%)] p-4 text-white">
                <div className="flex items-center justify-between text-xs text-white/80">
                  <span>Borrower Origination</span>
                  <span>Step 01</span>
                </div>
                <p className="mt-3 text-2xl font-semibold">$1,500,000</p>
                <p className="mt-1 text-xs text-white/80">
                  Target raise • 11.25% Target APY
                </p>
              </div>
              <div className="mt-4 flex items-center justify-between text-xs text-[#5c5f66]">
                <span>Status on submit</span>
                <span className="rounded-full bg-[#fef7e0] px-2.5 py-0.5 font-medium text-[#b06000]">
                  Pending Review
                </span>
              </div>
            </div>

            <div className="scroll-reveal relative z-10 rounded-3xl border border-[#e6e6eb] bg-white p-7 text-left shadow-[0_24px_60px_rgba(20,20,22,0.1)] transition hover:-translate-y-1">
              <p className="text-xs font-medium text-[#62646c]">
                Marketplace & Pipeline
              </p>
              <p className="mt-2 text-4xl font-semibold tracking-tight text-[#141416]">
                100%
              </p>
              <p className="mt-1 text-xs text-[#62646c]">
                Server-validated deal approvals & funding caps
              </p>

              <div className="mt-6 grid grid-cols-2 gap-3">
                <div className="h-24 rounded-2xl bg-[linear-gradient(180deg,_#7d5cff_0%,_#5e3bee_100%)] p-3 text-white">
                  <span className="text-[10px] uppercase tracking-wide text-white/80">
                    Open
                  </span>
                  <p className="mt-1 text-lg font-semibold">Live</p>
                </div>
                <div className="h-24 rounded-2xl bg-[linear-gradient(180deg,_#2d235a_0%,_#18142c_100%)] p-3 text-white">
                  <span className="text-[10px] uppercase tracking-wide text-white/80">
                    VDR
                  </span>
                  <p className="mt-1 text-lg font-semibold">Scoped</p>
                </div>
              </div>
            </div>

            <div className="scroll-reveal-right rounded-3xl border border-[#ececf1] bg-white p-6 text-left shadow-[0_14px_40px_rgba(20,20,22,0.06)] transition hover:-translate-y-1 md:rotate-3 md:-translate-x-3">
              <div className="flex items-center justify-between border-b border-[#f0f0f4] pb-3">
                <span className="text-xs font-semibold text-[#141416]">
                  Role Workspaces
                </span>
                <span className="rounded-full bg-[#141416] px-2.5 py-0.5 text-[10px] font-medium text-white">
                  Role-Aware
                </span>
              </div>
              <ul className="mt-3 space-y-2.5 text-xs">
                <li className="flex items-center justify-between rounded-xl bg-[#f5f1ff] px-3 py-2">
                  <span className="font-medium text-[#141416]">Demo Investor</span>
                  <span className="text-[#5e3bee]">Simulate</span>
                </li>
                <li className="flex items-center justify-between rounded-xl bg-[#f8f9fa] px-3 py-2">
                  <span className="font-medium text-[#141416]">Demo Borrower</span>
                  <span className="text-[#5c5f66]">Originate</span>
                </li>
                <li className="flex items-center justify-between rounded-xl bg-[#f8f9fa] px-3 py-2">
                  <span className="font-medium text-[#141416]">Demo Admin</span>
                  <span className="text-[#5c5f66]">Approve</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 4. WHY TEAMS CHOOSE ACCRELITH */}
      <section className="bg-white px-6 py-20">
        <div className="mx-auto max-w-5xl">
          <div className="scroll-reveal text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e6e6eb] bg-[#fafafa] px-3.5 py-1 text-xs font-medium text-[#5c5f66]">
              Platform capabilities
            </span>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight text-[#141416] sm:text-5xl">
              Why teams choose Accrelith
            </h2>
          </div>

          <div className="mt-14 grid gap-8 md:grid-cols-3">
            <article className="scroll-reveal flex flex-col">
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#e6e6eb] bg-[#fafafa] text-[#141416]">
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-current">
                  <path d="M16 6l2.29 2.29-4.88 4.88-4-4L2 16.59 3.41 18l6-6 4 4 6.3-6.29L22 12V6z" />
                </svg>
              </div>
              <h3 className="mt-4 text-lg font-semibold text-[#141416]">
                Structured Deal Discovery
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#62646c]">
                Search by title, code, or location, filter by asset class and APY, and
                inspect bounded funding progress.
              </p>

              <div className="mt-6 h-44 overflow-hidden rounded-2xl border border-[#ececf1] bg-[#fafafa] p-4">
                <div className="rounded-2xl bg-[linear-gradient(135deg,_#6d4aff_0%,_#4b29d6_100%)] p-4 text-white shadow-sm">
                  <span className="text-[11px] text-white/80">CRD-0042 • Open</span>
                  <p className="mt-2 text-2xl font-semibold">11.25% APY</p>
                  <p className="mt-1 text-xs text-white/80">
                    Austin Multifamily Bridge • 58.4% LTV
                  </p>
                </div>
              </div>
            </article>

            <article className="scroll-reveal flex flex-col">
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#e6e6eb] bg-[#fafafa] text-[#141416]">
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-current">
                  <path d="M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z" />
                </svg>
              </div>
              <h3 className="mt-4 text-lg font-semibold text-[#141416]">
                Protected Data Rooms
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#62646c]">
                Inspect categorized diligence metadata enforced on the server by role
                and deal ownership.
              </p>

              <div className="mt-6 h-44 overflow-hidden rounded-2xl border border-[#ececf1] bg-[#fafafa] p-4">
                <div className="space-y-2.5 rounded-2xl border border-[#ececf1] bg-white p-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#141416]">Loan Summary</span>
                    <span className="rounded-full bg-[#e6f4ea] px-2 py-0.5 text-[10px] text-[#137333]">
                      Published
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#141416]">Due Diligence</span>
                    <span className="rounded-full bg-[#fef7e0] px-2 py-0.5 text-[10px] text-[#b06000]">
                      Sample Metadata
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#f1f4f9]">
                    <div className="h-full w-3/4 rounded-full bg-[#6d4aff]" />
                  </div>
                </div>
              </div>
            </article>

            <article className="scroll-reveal flex flex-col">
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#e6e6eb] bg-[#fafafa] text-[#141416]">
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-current">
                  <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z" />
                </svg>
              </div>
              <h3 className="mt-4 text-lg font-semibold text-[#141416]">
                End-to-End Role Portals
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#62646c]">
                Borrowers originate proposals, admins approve listings, and investors
                track simulated allocations.
              </p>

              <div className="mt-6 h-44 overflow-hidden rounded-2xl border border-[#ececf1] bg-[#fafafa] p-4">
                <div className="space-y-2 rounded-2xl border border-[#ececf1] bg-white p-3.5 text-xs">
                  <div className="flex justify-between font-medium text-[#141416]">
                    <span>Admin Pipeline</span>
                    <span className="text-[#5e3bee]">Verified</span>
                  </div>
                  <div className="flex justify-between text-[#62646c]">
                    <span>Borrower Intake</span>
                    <span>Active</span>
                  </div>
                  <div className="flex justify-between text-[#62646c]">
                    <span>Simulated Portfolio</span>
                    <span>Live</span>
                  </div>
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* 5. INTERACTIVE PERSONA / WORKFLOW CAROUSEL */}
      <section className="bg-white px-6 py-20">
        <div className="mx-auto max-w-4xl text-center">
          <div className="scroll-reveal">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e6e6eb] bg-[#fafafa] px-3.5 py-1 text-xs font-medium text-[#5c5f66]">
              Workflow perspectives
            </span>

            <h2 className="mt-4 text-3xl font-semibold tracking-tight text-[#141416] sm:text-5xl">
              Designed for every stakeholder
            </h2>
          </div>

          <div className="scroll-reveal relative mx-auto mt-14 flex max-w-md items-center justify-center py-6">
            <div
              aria-hidden="true"
              className="absolute inset-x-10 top-6 bottom-6 -rotate-12 rounded-3xl border border-[#efeff4] bg-[#fafafa]"
            />
            <div
              aria-hidden="true"
              className="absolute inset-x-6 top-4 bottom-4 rotate-6 rounded-3xl border border-[#efeff4] bg-[#fcfcfd]"
            />

            <article
              key={currentStory.name}
              className="hero-animate relative z-10 w-full rounded-3xl border border-[#e6e6eb] bg-white p-8 shadow-[0_24px_60px_rgba(20,20,22,0.08)]"
            >
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#f2ecff] text-sm font-semibold text-[#5e3bee]">
                {currentStory.initials}
              </div>

              <h3 className="mt-4 text-lg font-semibold text-[#141416]">
                {currentStory.name}
              </h3>
              <p className="text-xs text-[#757882]">{currentStory.subtitle}</p>

              <p className="mt-3 text-xs font-medium text-[#f59e0b]">
                ★★★★★ <span className="ml-1 text-[#141416]">{currentStory.rating}</span>
              </p>

              <p className="mt-4 text-sm leading-relaxed text-[#4b4e57]">
                &ldquo;{currentStory.quote}&rdquo;
              </p>
            </article>
          </div>

          <div
            role="group"
            aria-label="Select stakeholder perspective"
            className="scroll-reveal mt-6 flex items-center justify-center gap-2"
          >
            {PERSONA_CARDS.map((card, idx) => {
              const active = idx === activeStory;
              return (
                <button
                  key={card.name}
                  type="button"
                  aria-label={`View ${card.name}`}
                  aria-pressed={active}
                  onClick={() => setActiveStory(idx)}
                  className={`h-2 rounded-full transition-all ${
                    active
                      ? "w-8 bg-[#6d4aff]"
                      : "w-4 bg-[#e0e0e8] hover:bg-[#c8c8d4]"
                  }`}
                />
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. SOFT LAVENDER CTA BANNER */}
      <section className="bg-white px-5 pb-12 pt-4 sm:px-6">
        <div className="scroll-reveal relative mx-auto max-w-6xl overflow-hidden rounded-[32px] bg-[radial-gradient(circle_at_center,_#ebe2ff_0%,_#f5f1ff_60%,_#f9f7ff_100%)] px-6 py-20 text-center">
          <div
            aria-hidden="true"
            className="scroll-reveal-left pointer-events-none absolute left-6 top-8 hidden w-48 -rotate-6 rounded-2xl border border-white/80 bg-white/95 p-3.5 text-left shadow-lg lg:block"
          >
            <p className="text-[10px] text-[#757882]">Role Account</p>
            <p className="mt-1 text-xs font-semibold text-[#141416]">
              Demo Borrower
            </p>
            <span className="mt-1.5 inline-block rounded-full bg-[#e6f4ea] px-2 py-0.5 text-[10px] text-[#137333]">
              Active Portal
            </span>
          </div>

          <div
            aria-hidden="true"
            className="scroll-reveal-left pointer-events-none absolute bottom-6 left-10 hidden w-48 rotate-6 rounded-2xl border border-white/80 bg-white/95 p-3.5 text-left shadow-lg lg:block"
          >
            <p className="text-[10px] text-[#757882]">Minimum Ticket</p>
            <p className="mt-1 text-base font-semibold text-[#141416]">$100 USD</p>
            <div className="mt-2 h-1.5 rounded-full bg-[#e8defe]">
              <div className="h-full w-2/3 rounded-full bg-[#6d4aff]" />
            </div>
          </div>

          <div
            aria-hidden="true"
            className="scroll-reveal-right pointer-events-none absolute right-8 top-8 hidden w-44 rotate-6 rounded-2xl border border-white/80 bg-white/95 p-3.5 text-left shadow-lg lg:block"
          >
            <p className="text-[10px] text-[#757882]">Target APY</p>
            <p className="mt-1 text-base font-semibold text-[#137333]">11.25%</p>
            <p className="text-[10px] text-[#757882]">Illustrative demo rate</p>
          </div>

          <div
            aria-hidden="true"
            className="scroll-reveal-right pointer-events-none absolute bottom-6 right-12 hidden w-44 -rotate-6 rounded-2xl border border-white/80 bg-white/95 p-3.5 text-left shadow-lg lg:block"
          >
            <p className="text-[10px] text-[#757882]">Data Room</p>
            <p className="mt-1 text-xs font-semibold text-[#141416]">
              4 Sample Records
            </p>
            <p className="text-[10px] text-[#5e3bee]">Metadata Protected</p>
          </div>

          <div className="relative z-10 mx-auto max-w-xl">
            <div className="mx-auto inline-flex h-16 w-16 items-center justify-center rounded-2xl border border-[#e6e8f0] bg-white p-2 shadow-md">
              <AccrelithLogo variant="mark" className="h-10 w-auto" decorative />
            </div>

            <h2 className="mt-6 text-3xl font-semibold tracking-tight text-[#141416] sm:text-5xl">
              Your private credit, your clarity. Accrelith
            </h2>

            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link
                href="/marketplace"
                className="rounded-full bg-[#141416] px-7 py-3 text-sm font-medium text-white transition hover:bg-[#2a2a30]"
              >
                Explore Marketplace
              </Link>
              <Link
                href="/login"
                className="rounded-full border border-[#d6cef5] bg-white px-7 py-3 text-sm font-medium text-[#141416] transition hover:bg-[#f5f1ff]"
              >
                Sign in with Demo
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 7. LAVENDER FOOTER WITH OVERSIZED WATERMARK */}
      <footer className="relative overflow-hidden bg-[linear-gradient(180deg,_#ffffff_0%,_#f2ebff_45%,_#e3d5ff_100%)] px-6 pt-12">
        <div className="scroll-reveal mx-auto max-w-5xl text-center">
          <div className="mb-7 flex justify-center">
            <AccrelithLogo variant="full" size="lg" />
          </div>
          <nav
            aria-label="Footer"
            className="flex flex-wrap justify-center gap-x-8 gap-y-3 text-sm font-medium text-[#4b4e57]"
          >
            <Link href="/marketplace" className="hover:text-[#141416]">
              Marketplace
            </Link>
            <Link href="/data-room" className="hover:text-[#141416]">
              Data Room
            </Link>
            <Link href="/investor/dashboard" className="hover:text-[#141416]">
              Investor Portal
            </Link>
            <Link href="/borrower/dashboard" className="hover:text-[#141416]">
              Borrower Portal
            </Link>
            <Link href="/login" className="hover:text-[#141416]">
              Sign In
            </Link>
            <Link href="/register" className="hover:text-[#141416]">
              Register
            </Link>
          </nav>

          <p className="mt-6 text-xs text-[#6d6f78]">
            Demo prototype only. Synthetic deals and simulated allocations; no real funds
            or securities offerings are active.
          </p>
        </div>

        <div
          aria-hidden="true"
          className="scroll-reveal mt-10 select-none text-center text-[15vw] font-bold leading-[0.8] tracking-tighter text-white/65 sm:text-[140px]"
        >
          accrelith
        </div>
      </footer>
    </main>
  );
}
