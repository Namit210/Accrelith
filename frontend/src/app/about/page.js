"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Award, Compass, ShieldCheck, Target, Users } from "lucide-react";
import CmsPageHero from "@/components/CmsPageHero";
import SafeRichText from "@/components/SafeRichText";
import SiteFooter from "@/components/SiteFooter";
import { fetchPublicCms } from "@/lib/cms";

const FALLBACK_ABOUT = {
  eyebrow: "About Accrelith",
  headline: "Rebuilding private credit infrastructure from the ground up",
  subheadline:
    "Accrelith bridges commercial real estate sponsors and disciplined capital providers with institutional diligence, transparent governance, and modern digital workflows.",
  backgroundTitle: "Our Story & Background",
  backgroundBody:
    "Commercial real estate lending has traditionally lived inside fragmented spreadsheets, PDF attachments, and lengthy email threads. We built Accrelith so origination, verification, fractional participation, and post-funding loan servicing operate on one verifiable record.",
  missionTitle: "Our Mission",
  missionText:
    "To deliver a transparent, secure, and operationally seamless private credit marketplace where every stakeholder has real-time clarity from deal origination through final repayment.",
  visionTitle: "Our Vision",
  visionText:
    "To become the trusted digital operating system for global asset-backed private credit—combining institutional underwriting rigor with effortless modern software.",
  values: [
    { title: "Transparency First", description: "Clear LTV ratios, covenant status, payment histories, and fee disclosures." },
    { title: "Disciplined Governance", description: "Structured verification stages backed by immutable audit logs." },
  ],
  achievements: [],
  leadership: [],
  journey: [],
};

export default function AboutPage() {
  const [content, setContent] = useState(FALLBACK_ABOUT);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    fetchPublicCms("/pages/page_about", { signal: controller.signal })
      .then((data) => {
        if (data?.page?.content) {
          setContent({ ...FALLBACK_ABOUT, ...data.page.content });
        }
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);

  const values = Array.isArray(content.values) ? content.values : [];
  const achievements = Array.isArray(content.achievements) ? content.achievements : [];
  const leadership = Array.isArray(content.leadership) ? content.leadership : [];
  const journey = Array.isArray(content.journey) ? content.journey : [];

  return (
    <main className="flex-1 bg-white text-[#141416]">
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
            <Link href="/careers" className="btn-m3-outlined px-6 py-2.5 text-sm">
              Join Our Team
            </Link>
          </>
        }
      />

      {/* Company Background */}
      <section className="mx-auto max-w-5xl px-5 py-16 sm:px-6">
        <div className="m3-card p-8 sm:p-10">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#5e3bee]">
            <Compass className="h-4 w-4" aria-hidden="true" />
            <span>{content.backgroundTitle || "Our Story & Background"}</span>
          </div>
          <div className="mt-4">
            <SafeRichText content={content.backgroundBody} />
          </div>
        </div>

        {/* Mission & Vision */}
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <article className="rounded-3xl bg-[linear-gradient(135deg,_#6d4aff_0%,_#4b29d6_100%)] p-8 text-white shadow-lg">
            <Target className="h-7 w-7 text-white/85" aria-hidden="true" />
            <h2 className="mt-4 font-display text-2xl font-semibold">
              {content.missionTitle || "Our Mission"}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-white/90 sm:text-base">
              {content.missionText}
            </p>
          </article>

          <article className="rounded-3xl bg-[linear-gradient(135deg,_#151226_0%,_#381e78_100%)] p-8 text-white shadow-lg">
            <ShieldCheck className="h-7 w-7 text-amber-300" aria-hidden="true" />
            <h2 className="mt-4 font-display text-2xl font-semibold">
              {content.visionTitle || "Our Vision"}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-white/90 sm:text-base">
              {content.visionText}
            </p>
          </article>
        </div>
      </section>

      {/* Achievements */}
      {achievements.length > 0 && (
        <section className="border-y border-[#efedf7] bg-[#faf9fd] px-5 py-16 sm:px-6">
          <div className="mx-auto max-w-6xl">
            <div className="text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f2ecff] px-3 py-1 text-xs font-semibold text-[#5e3bee]">
                <Award className="h-3.5 w-3.5" aria-hidden="true" />
                Achievements
              </span>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#141416]">
                Measurable operational rigor
              </h2>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {achievements.map((item, idx) => (
                <div key={idx} className="m3-card p-6 text-center">
                  <p className="font-display text-3xl font-bold text-[#4b29d6]">{item.metric}</p>
                  <p className="mt-1.5 text-sm font-semibold text-[#141416]">{item.label}</p>
                  {item.detail && <p className="mt-1 text-xs text-[#6d6f78]">{item.detail}</p>}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Core Values */}
      {values.length > 0 && (
        <section className="mx-auto max-w-6xl px-5 py-16 sm:px-6">
          <h2 className="text-center text-3xl font-semibold tracking-tight text-[#141416]">
            Core values that guide us
          </h2>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {values.map((val, idx) => (
              <article key={idx} className="m3-card p-6">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#f2ecff] font-mono text-xs font-bold text-[#5e3bee]">
                  0{idx + 1}
                </span>
                <h3 className="mt-4 text-base font-semibold text-[#141416]">{val.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#5c5f66]">{val.description}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Leadership Team */}
      {leadership.length > 0 && (
        <section className="border-t border-[#efedf7] bg-[#faf9fd] px-5 py-16 sm:px-6">
          <div className="mx-auto max-w-6xl">
            <div className="text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f2ecff] px-3 py-1 text-xs font-semibold text-[#5e3bee]">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                Leadership Team
              </span>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#141416]">
                Meet the people behind Accrelith
              </h2>
            </div>

            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {leadership.map((member, idx) => (
                <article key={idx} className="m3-card m3-card-interactive p-6 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[linear-gradient(135deg,_#6d4aff_0%,_#4b29d6_100%)] text-base font-bold text-white shadow-sm">
                    {member.initials || String(member.name || "A").slice(0, 2).toUpperCase()}
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-[#141416]">{member.name}</h3>
                  <p className="text-xs font-medium text-[#5e3bee]">{member.role}</p>
                  <p className="mt-3 text-xs leading-relaxed text-[#5c5f66]">{member.bio}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Journey Timeline */}
      {journey.length > 0 && (
        <section className="mx-auto max-w-4xl px-5 py-16 sm:px-6">
          <h2 className="text-center text-3xl font-semibold tracking-tight text-[#141416]">
            Our Journey
          </h2>
          <ol className="mt-10 space-y-6 border-l-2 border-[#d8cbf9] pl-6">
            {journey.map((step, idx) => (
              <li key={idx} className="relative">
                <span
                  aria-hidden="true"
                  className="absolute -left-[33px] top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#5e3bee] ring-4 ring-[#f2ecff]"
                />
                <span className="inline-block rounded-full bg-[#f2ecff] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#4b29d6]">
                  {step.year}
                </span>
                <h3 className="mt-2 text-lg font-semibold text-[#141416]">{step.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-[#5c5f66]">{step.description}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {loading && (
        <p className="sr-only" role="status">Loading company overview</p>
      )}

      <SiteFooter />
    </main>
  );
}
