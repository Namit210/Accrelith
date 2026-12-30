"use client";

import Link from "next/link";
import { ArrowRight, MessageSquare } from "lucide-react";
import CmsPageHero from "@/components/CmsPageHero";
import SiteFooter from "@/components/SiteFooter";

export default function TestimonialsPage() {
  return (
    <main className="flex-1 bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <CmsPageHero
        eyebrow="Reviews"
        headline="Customer reviews"
        subheadline="Verified reviews will be published here once collected from active Accrelith participants."
      />

      <section className="mx-auto max-w-3xl px-5 py-16 sm:px-6">
        <div className="dash-card p-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--surface-inset)] text-[var(--ink-muted)]">
            <MessageSquare className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-[var(--ink-primary)]">
            No published reviews yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[var(--ink-secondary)]">
            We do not display placeholder or unverified testimonials. If you would like to share feedback or have questions, email{" "}
            <a
              href="mailto:care@accrelith.cv"
              className="font-semibold text-[var(--accent-positive-text)] hover:underline"
            >
              care@accrelith.cv
            </a>
            .
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/marketplace" className="btn-m3-primary px-5 py-2.5 text-sm">
              Explore Marketplace
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link href="/contact" className="btn-m3-outlined px-5 py-2.5 text-sm">
              Contact Us
            </Link>
          </div>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
