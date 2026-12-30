"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  Building2,
  CalendarClock,
  CheckCircle2,
  Compass,
  CreditCard,
  FilePlus2,
  FolderOpen,
  Receipt,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserPlus,
  Wallet,
} from "lucide-react";

const GUIDES = {
  investor: {
    label: "Investor",
    headline: "Start investing in asset-backed private credit in 5 steps",
    description:
      "Browse open deals, inspect diligence metadata, allocate via Razorpay (or demo simulation), and track pro-rata yield distributions in one sidebar workspace.",
    ctaHref: "/marketplace",
    ctaLabel: "Explore Marketplace",
    secondaryHref: "/register",
    secondaryLabel: "Create Investor Account",
    accentGradient: "from-[#181b1a] via-[#121413] to-[#0a0b0b]",
    softBg: "bg-[var(--accent-positive-bg)]",
    softText: "text-[var(--accent-positive-text)]",
    steps: [
      {
        title: "Create your Investor account",
        icon: UserPlus,
        where: "/register",
        detail:
          "Sign up as an Investor and complete your risk preference, asset interests, and target ticket range. Or sign in with the demo account (investor@credifi.demo).",
        highlights: [
          "Secure HttpOnly cookie session",
          "Tailored investor profile & consents",
          "Instant access to your Investor sidebar",
        ],
      },
      {
        title: "Discover open deals",
        icon: Compass,
        where: "Marketplace",
        detail:
          "Filter live commercial real estate and private debt facilities by asset class, target APY, LTV, duration, and funding progress.",
        highlights: [
          "Only admin-approved open deals appear",
          "Real-time funding progress bars",
          "Persistent sidebar stays intact while browsing",
        ],
      },
      {
        title: "Review the Deal Data Room",
        icon: FolderOpen,
        where: "Data Rooms",
        detail:
          "Open any deal's protected Data Room to review published loan summaries, property appraisals, financial statements, legal docs, and due diligence records.",
        highlights: [
          "Role-scoped metadata protection",
          "Category filtering (Legal, Financial, Property)",
          "No private admin notes ever leak",
        ],
      },
      {
        title: "Fund via Razorpay or Simulate",
        icon: CreditCard,
        where: "Deal Details",
        detail:
          "Enter your allocation amount (USD basis), choose INR or USD checkout, and pay with Razorpay (UPI, Card, Netbanking, Wallet) or record a zero-checkout simulated allocation.",
        highlights: [
          "HMAC-SHA256 verified server-side",
          "Instant downloadable JSON receipt",
          "Automatic demo token unit calculation",
        ],
      },
      {
        title: "Track payouts & loan updates",
        icon: Bell,
        where: "Portfolio → Transactions & Updates",
        detail:
          "As the borrower pays installments, Admin distributes pro-rata net payouts (after the fixed servicing fee) right into your Transactions ledger and publishes servicing notices.",
        highlights: [
          "Live weighted target APY & allocation mix",
          "Pro-rata share calculated automatically",
          "Real-time notifications via floating cards",
        ],
      },
    ],
  },
  borrower: {
    label: "Borrower",
    headline: "Raise structured capital & manage repayments in 5 steps",
    description:
      "Submit property-backed financing proposals, attach diligence metadata, go live after admin verification, and repay installments seamlessly via Razorpay.",
    ctaHref: "/register",
    ctaLabel: "Apply as Borrower",
    secondaryHref: "/borrower/dashboard",
    secondaryLabel: "Open Borrower Portal",
    accentGradient: "from-[#1f1b16] via-[#161412] to-[#0a0b0b]",
    softBg: "bg-[var(--accent-amber-bg)]",
    softText: "text-[var(--accent-amber-text)]",
    steps: [
      {
        title: "Register as a Borrower",
        icon: UserPlus,
        where: "/register",
        detail:
          "Create your Borrower account with company details, property location, financing purpose, and estimated collateral valuation (or try borrower@credifi.demo).",
        highlights: [
          "Dedicated Borrower workspace & sidebar",
          "Direct link to submitted facilities",
          "Strictly scoped to your own deals only",
        ],
      },
      {
        title: "Submit a new deal proposal",
        icon: FilePlus2,
        where: "Borrower Sidebar → New Deal",
        detail:
          "Fill in deal title, asset class, target raise, minimum ticket, target APY, duration, LTV, and collateral summary. New deals enter Pending Review automatically.",
        highlights: [
          "Hidden from Marketplace until approved",
          "Unique deal code generated automatically",
          "Zod-validated financial terms",
        ],
      },
      {
        title: "Attach Data Room metadata",
        icon: FolderOpen,
        where: "My Deals → + Document",
        detail:
          "Upload document placeholders for appraisals, financials, bank statements, insurance certificates, and compliance reports to speed up underwriting review.",
        highlights: [
          "Reviewers verify every document version",
          "Servicing uploads trigger audit logs",
          "Only your entity can upload to your deals",
        ],
      },
      {
        title: "Track approval & fundraising",
        icon: ShieldCheck,
        where: "Borrower Sidebar → My Deals",
        detail:
          "Once an Admin verifies and publishes your deal, it goes live on the Marketplace. Watch funding fill up in real time — at 100%, Loan Servicing activates automatically!",
        highlights: [
          "Auto-enrolled into Loan Servicing at 100%",
          "Repayment schedule generated instantly",
          "No manual wait to view due dates",
        ],
      },
      {
        title: "Pay installments via Razorpay",
        icon: CalendarClock,
        where: "Repayments & Covenants",
        detail:
          "Click Pay with Razorpay on any upcoming, due, or overdue installment right from your Overview or Repayments tab. Download receipts and track open covenants anytime.",
        highlights: [
          "INR or USD checkout options",
          "Auto-updates outstanding balance & alerts",
          "Supports optional Auto-Distribute to investors",
        ],
      },
    ],
  },
};

export default function RoleJourneyGuide() {
  const [role, setRole] = useState(null); // null = initial question prompt
  const [stepIndex, setStepIndex] = useState(0);

  const activeGuide = role ? GUIDES[role] : null;
  const activeStep = activeGuide ? activeGuide.steps[stepIndex] : null;

  function chooseRole(nextRole) {
    setRole(nextRole);
    setStepIndex(0);
  }

  return (
    <section
      id="how-it-works"
      aria-label="Interactive platform guide"
      className="px-4 py-14 sm:px-6 sm:py-20"
    >
      <div className="mx-auto max-w-6xl">
        {/* Section Header */}
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f2ecff] px-3.5 py-1 text-xs font-semibold text-[#5e3bee]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Interactive Platform Guide
          </span>
          <h2 className="mt-4 text-3xl font-semibold tracking-tight text-[#141416] sm:text-4xl">
            First, tell us who you are
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-[#5c5f66] sm:text-base">
            Choose your role below to see a step-by-step walkthrough of how to use
            Accrelith from signup to Razorpay settlements.
          </p>
        </div>

        {/* Persona Chooser: "I am an Investor" vs "I am a Borrower" */}
        <div className="mx-auto mt-8 grid max-w-3xl gap-4 sm:grid-cols-2">
          <button
            type="button"
            aria-pressed={role === "investor"}
            onClick={() => chooseRole("investor")}
            className={`group relative overflow-hidden rounded-3xl border p-6 text-left transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.985] ${
              role === "investor"
                ? "border-[var(--nav-active-bg)] bg-[var(--nav-active-bg)] text-[var(--nav-active-ink)] shadow-lg"
                : "border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
            }`}
          >
            <div className="flex items-center justify-between">
              <span
                className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl transition-transform duration-200 group-hover:scale-105 ${
                  role === "investor"
                    ? "bg-black/12 text-[var(--nav-active-ink)]"
                    : "bg-[var(--accent-positive-bg)] text-[var(--accent-positive-text)]"
                }`}
              >
                <TrendingUp className="h-6 w-6" aria-hidden="true" />
              </span>
              {role === "investor" && (
                <span className="rounded-full bg-black/12 px-2.5 py-0.5 text-[11px] font-semibold">
                  Selected
                </span>
              )}
            </div>
            <h3 className="mt-4 text-lg font-bold">I am an Investor</h3>
            <p
              className={`mt-1 text-xs leading-relaxed sm:text-sm ${
                role === "investor" ? "opacity-80" : "text-[var(--ink-secondary)]"
              }`}
            >
              Discover deals, review Data Rooms, invest with Razorpay, and earn
              pro-rata payouts.
            </p>
          </button>

          <button
            type="button"
            aria-pressed={role === "borrower"}
            onClick={() => chooseRole("borrower")}
            className={`group relative overflow-hidden rounded-3xl border p-6 text-left transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.985] ${
              role === "borrower"
                ? "border-[#f59e0b] bg-[#f59e0b] text-[#0f1111] shadow-lg"
                : "border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
            }`}
          >
            <div className="flex items-center justify-between">
              <span
                className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl transition-transform duration-200 group-hover:scale-105 ${
                  role === "borrower"
                    ? "bg-black/12 text-[#0f1111]"
                    : "bg-[var(--accent-amber-bg)] text-[var(--accent-amber-text)]"
                }`}
              >
                <Building2 className="h-6 w-6" aria-hidden="true" />
              </span>
              {role === "borrower" && (
                <span className="rounded-full bg-black/12 px-2.5 py-0.5 text-[11px] font-semibold">
                  Selected
                </span>
              )}
            </div>
            <h3 className="mt-4 text-lg font-bold">I am a Borrower</h3>
            <p
              className={`mt-1 text-xs leading-relaxed sm:text-sm ${
                role === "borrower" ? "opacity-80" : "text-[var(--ink-secondary)]"
              }`}
            >
              Submit financing proposals, attach diligence docs, and pay loan
              installments via Razorpay.
            </p>
          </button>
        </div>

        {/* Interactive Step-by-Step Walkthrough Panel */}
        {!activeGuide ? (
          <div className="mx-auto mt-6 max-w-3xl rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] px-6 py-8 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent-positive-bg)] text-[var(--accent-positive-text)]">
              <Wallet className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-3 text-sm font-medium text-[var(--ink-primary)]">
              Pick <strong>Investor</strong> or <strong>Borrower</strong> above to unlock your interactive tutorial.
            </p>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              You can switch between both guides anytime.
            </p>
          </div>
        ) : (
          <div
            key={role}
            role="tabpanel"
            className="mt-8 overflow-hidden rounded-3xl border border-[#e6e0f8] bg-white shadow-[0_20px_50px_-20px_rgba(94,59,238,0.18)]"
          >
            {/* Guide Header Banner */}
            <div className={`bg-gradient-to-r ${activeGuide.accentGradient} px-6 py-6 text-white sm:px-8`}>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="inline-block rounded-full bg-white/20 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-wider">
                    {activeGuide.label} Tutorial
                  </span>
                  <h3 className="mt-2 text-xl font-semibold sm:text-2xl">
                    {activeGuide.headline}
                  </h3>
                  <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-white/85 sm:text-sm">
                    {activeGuide.description}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Link
                    href={activeGuide.ctaHref}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-[#141416] shadow-md transition hover:-translate-y-0.5 hover:bg-[#faf8ff]"
                  >
                    {activeGuide.ctaLabel}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                  <Link
                    href={activeGuide.secondaryHref}
                    className="inline-flex items-center rounded-full border border-white/35 bg-white/10 px-4 py-2.5 text-xs font-medium text-white backdrop-blur-sm transition hover:bg-white/20"
                  >
                    {activeGuide.secondaryLabel}
                  </Link>
                </div>
              </div>
            </div>

            {/* Step Selector Pills */}
            <div className="dash-tablist gap-2 border-b border-[var(--border-subtle)] bg-[var(--surface-inset)] px-4 py-3 sm:px-6">
              {activeGuide.steps.map((step, idx) => {
                const selected = idx === stepIndex;
                return (
                  <button
                    key={step.title}
                    type="button"
                    onClick={() => setStepIndex(idx)}
                    className={`inline-flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold transition-all duration-150 ${
                      selected
                        ? "bg-[var(--pill-active-bg)] text-[var(--pill-active-ink)] shadow-sm"
                        : "border border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--ink-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink-primary)]"
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
                        selected ? "bg-[var(--accent-lime)] text-[#0f1111]" : `${activeGuide.softBg} ${activeGuide.softText}`
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <span className="whitespace-nowrap">{step.title}</span>
                  </button>
                );
              })}
            </div>

            {/* Active Step Detail Card */}
            {activeStep && (
              <div
                key={`${role}-${stepIndex}`}
                role="tabpanel"
                className="grid gap-6 p-6 sm:p-8 lg:grid-cols-12 lg:items-center"
              >
                <div className="lg:col-span-7">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span
                      className={`inline-flex h-10 w-10 items-center justify-center rounded-2xl ${activeGuide.softBg} ${activeGuide.softText}`}
                    >
                      <activeStep.icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="rounded-full bg-[#f2f2f6] px-3 py-1 font-mono text-[11px] font-medium text-[#5c5f66]">
                      Step {stepIndex + 1} of {activeGuide.steps.length} · {activeStep.where}
                    </span>
                  </div>

                  <h4 className="mt-4 text-xl font-semibold text-[#141416] sm:text-2xl">
                    {activeStep.title}
                  </h4>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#5c5f66]">
                    {activeStep.detail}
                  </p>

                  <div className="mt-6 flex flex-wrap items-center gap-2.5">
                    {stepIndex > 0 && (
                      <button
                        type="button"
                        onClick={() => setStepIndex((i) => i - 1)}
                        className="btn-m3-outlined px-4 py-2 text-xs"
                      >
                        ← Previous Step
                      </button>
                    )}
                    {stepIndex < activeGuide.steps.length - 1 ? (
                      <button
                        type="button"
                        onClick={() => setStepIndex((i) => i + 1)}
                        className="btn-m3-primary px-5 py-2 text-xs font-semibold"
                      >
                        Next Step
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    ) : (
                      <Link
                        href={activeGuide.ctaHref}
                        className="btn-m3-primary px-5 py-2 text-xs font-semibold"
                      >
                        {activeGuide.ctaLabel}
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-5 lg:col-span-5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#757882]">
                    Key Highlights
                  </p>
                  <ul className="mt-3 space-y-2.5">
                    {activeStep.highlights.map((hl) => (
                      <li key={hl} className="flex items-start gap-2.5 text-xs leading-relaxed text-[#141416] sm:text-sm">
                        <CheckCircle2
                          className={`mt-0.5 h-4 w-4 shrink-0 ${activeGuide.softText}`}
                          aria-hidden="true"
                        />
                        <span>{hl}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-5 flex items-center gap-2 border-t border-[#e6e6eb] pt-3.5 text-[11px] text-[#757882]">
                    <Receipt className="h-3.5 w-3.5 shrink-0 text-[#5e3bee]" aria-hidden="true" />
                    <span>
                      Sandbox Razorpay demo ready out of the box · password:{" "}
                      <code className="font-mono font-semibold text-[#141416]">DemoPassword123!</code>
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
