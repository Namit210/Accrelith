"use client";

import Link from "next/link";
import { Briefcase, Mail } from "lucide-react";
import CmsPageHero from "@/components/CmsPageHero";
import SiteFooter from "@/components/SiteFooter";

export default function CareersPage() {
  return (
    <main className="flex-1 bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <CmsPageHero
        eyebrow="Careers"
        headline="Careers at Accrelith"
        subheadline="We are not currently hiring—open positions will be posted here once finalized."
      />

      <section className="mx-auto max-w-3xl px-5 py-16 sm:px-6">
        <div className="dash-card p-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--surface-inset)] text-[var(--ink-muted)]">
            <Briefcase className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-[var(--ink-primary)]">
            No open positions right now
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[var(--ink-secondary)]">
            We haven&apos;t finalized upcoming roles yet. For general enquiries, reach out to{" "}
            <a
              href="mailto:care@accrelith.cv"
              className="font-semibold text-[var(--accent-positive-text)] hover:underline"
            >
              care@accrelith.cv
            </a>
            .
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <a
              href="mailto:care@accrelith.cv"
              className="btn-m3-primary px-5 py-2.5 text-sm"
            >
              <Mail className="h-4 w-4" aria-hidden="true" />
              Email Us
            </a>
            <Link href="/about" className="btn-m3-outlined px-5 py-2.5 text-sm">
              About Accrelith
            </Link>
          </div>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
