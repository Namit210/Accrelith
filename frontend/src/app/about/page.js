"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Compass, ShieldCheck, Target, Users } from "lucide-react";
import CmsPageHero from "@/components/CmsPageHero";
import SafeRichText from "@/components/SafeRichText";
import SiteFooter from "@/components/SiteFooter";
import { fetchPublicCms } from "@/lib/cms";

const TEAM_MEMBERS = [
  {
    name: "Amit Chausali",
    role: "Head Of Technology",
    initials: "AC",
  },
  {
    name: "Anima Mishra",
    role: "Head Of Department",
    initials: "AM",
  },
];

const FALLBACK_ABOUT = {
  eyebrow: "About Accrelith",
  headline: "Rebuilding private credit infrastructure from the ground up",
  subheadline:
    "Accrelith bridges commercial real estate sponsors and disciplined capital providers with transparent governance and modern digital workflows.",
  backgroundTitle: "Our Story & Background",
  backgroundBody:
    "Commercial real estate lending has traditionally lived inside fragmented spreadsheets, PDF attachments, and lengthy email threads. We built Accrelith so origination, verification, fractional participation, and post-funding loan servicing operate on one verifiable record.",
  missionTitle: "Our Mission",
  missionText:
    "To deliver a transparent, secure, and operationally seamless private credit marketplace where every stakeholder has real-time clarity from deal origination through final repayment.",
  visionTitle: "Our Vision",
  visionText:
    "To become a trusted digital operating system for asset-backed private credit—combining underwriting rigor with clean, modern software.",
  values: [
    {
      title: "Transparency First",
      description: "Clear LTV ratios, covenant status, payment histories, and fee disclosures.",
    },
    {
      title: "Disciplined Governance",
      description: "Structured verification stages backed by immutable audit logs.",
    },
  ],
};

export default function AboutPage() {
  const [content, setContent] = useState(FALLBACK_ABOUT);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    fetchPublicCms("/pages/page_about", { signal: controller.signal })
      .then((data) => {
        if (data?.page?.content) {
          setContent({
            ...FALLBACK_ABOUT,
            ...data.page.content,
          });
        }
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);

  const values = Array.isArray(content.values) ? content.values : [];

  return (
    <main className="flex-1 bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <CmsPageHero
        eyebrow={content.eyebrow}
        headline={content.headline}
        subheadline={content.subheadline}
        bannerUrl={content.heroBannerUrl}
        actions={
          <>
            <Link href="/services" className="btn-m3-primary px-6 py-2.5 text-sm">
              Explore Services
            </Link>
            <Link href="/contact" className="btn-m3-outlined px-6 py-2.5 text-sm">
              Contact Us
            </Link>
          </>
        }
      />

      {/* Company Background */}
      <section className="mx-auto max-w-5xl px-5 py-14 sm:px-6">
        <div className="dash-card p-8 sm:p-10">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--accent-positive-text)]">
            <Compass className="h-4 w-4" aria-hidden="true" />
            <span>{content.backgroundTitle || "Our Story & Background"}</span>
          </div>
          <div className="mt-4">
            <SafeRichText content={content.backgroundBody} />
          </div>
        </div>

        {/* Mission & Vision */}
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <article className="dash-card p-8">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-positive-bg)] text-[var(--accent-positive-text)]">
              <Target className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-display text-2xl font-bold text-[var(--ink-primary)]">
              {content.missionTitle || "Our Mission"}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-base">
              {content.missionText}
            </p>
          </article>

          <article className="dash-card p-8">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--surface-inset)] text-[var(--ink-primary)]">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-display text-2xl font-bold text-[var(--ink-primary)]">
              {content.visionTitle || "Our Vision"}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-base">
              {content.visionText}
            </p>
          </article>
        </div>
      </section>

      {/* Core Values */}
      {values.length > 0 && (
        <section className="mx-auto max-w-6xl px-5 py-12 sm:px-6">
          <h2 className="text-center text-3xl font-bold tracking-tight text-[var(--ink-primary)]">
            Core values that guide us
          </h2>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {values.map((val, idx) => (
              <article key={idx} className="dash-card p-6">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent-positive-bg)] font-mono text-xs font-bold text-[var(--accent-positive-text)]">
                  0{idx + 1}
                </span>
                <h3 className="mt-4 text-base font-bold text-[var(--ink-primary)]">
                  {val.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                  {val.description}
                </p>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Team */}
      <section className="border-t border-[var(--border-subtle)] bg-[var(--surface)] px-5 py-16 sm:px-6">
        <div className="mx-auto max-w-4xl">
          <div className="text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-positive-bg)] px-3.5 py-1 text-xs font-semibold text-[var(--accent-positive-text)]">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              Team
            </span>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-[var(--ink-primary)]">
              Meet the people behind Accrelith
            </h2>
          </div>

          <div className="mx-auto mt-10 grid max-w-2xl gap-6 sm:grid-cols-2">
            {TEAM_MEMBERS.map((member) => (
              <article
                key={member.name}
                className="dash-card dash-card-interactive p-7 text-center"
              >
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[var(--nav-active-bg)] text-base font-bold text-[var(--nav-active-ink)]">
                  {member.initials}
                </div>
                <h3 className="mt-4 text-lg font-bold text-[var(--ink-primary)]">
                  {member.name}
                </h3>
                <p className="mt-1 text-sm font-medium text-[var(--accent-positive-text)]">
                  {member.role}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {loading && (
        <p className="sr-only" role="status">
          Loading company overview
        </p>
      )}

      <SiteFooter />
    </main>
  );
}
