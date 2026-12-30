"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import AccrelithLogo from "@/components/AccrelithLogo";
import { DEFAULT_SITE_SETTINGS, fetchPublicCms, isSafeMediaUrl } from "@/lib/cms";

const CONTACT_EMAIL = "care@accrelith.cv";

export default function SiteFooter({ settingsOverride = null }) {
  const [fetchedSettings, setFetchedSettings] = useState(DEFAULT_SITE_SETTINGS);

  useEffect(() => {
    if (settingsOverride) return undefined;
    const controller = new AbortController();
    fetchPublicCms("/pages/site_settings", { signal: controller.signal }).then((data) => {
      if (data?.page?.content) {
        setFetchedSettings({ ...DEFAULT_SITE_SETTINGS, ...data.page.content });
      }
    });
    return () => controller.abort();
  }, [settingsOverride]);

  const settings = settingsOverride
    ? { ...DEFAULT_SITE_SETTINGS, ...settingsOverride }
    : fetchedSettings;

  const companyName = settings.companyName || "Accrelith";
  const social = settings.socialLinks || {};

  // Ignore legacy placeholder URLs that point only to platform homepages
  const isRealProfileUrl = (url) => {
    if (!isSafeMediaUrl(url)) return false;
    try {
      const parsed = new URL(url);
      return parsed.pathname.replace(/\//g, "").length > 0;
    } catch {
      return false;
    }
  };

  return (
    <footer className="relative overflow-hidden border-t border-[var(--border-subtle)] bg-[var(--surface)] px-6 pt-14 text-[var(--ink-primary)]">
      <div className="mx-auto max-w-6xl">
        <div className="grid gap-10 pb-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-1">
            <Link href="/" className="inline-flex items-center">
              <AccrelithLogo variant="lockup" tone="auto" size="md" />
            </Link>
            <p className="mt-3 text-sm leading-relaxed text-[var(--ink-secondary)]">
              {settings.tagline || DEFAULT_SITE_SETTINGS.tagline}
            </p>
            <div className="mt-4 space-y-2 text-xs text-[var(--ink-secondary)]">
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="flex items-center gap-2 font-medium hover:text-[var(--accent-positive-text)]"
              >
                <Mail className="h-3.5 w-3.5 shrink-0 text-[var(--accent-positive-text)]" aria-hidden="true" />
                <span>{CONTACT_EMAIL}</span>
              </a>
              {settings.phone && !settings.phone.includes("555-") && (
                <p className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 shrink-0 text-[var(--accent-positive-text)]" aria-hidden="true" />
                  <span>{settings.phone}</span>
                </p>
              )}
              {settings.addressLine1 && !settings.addressLine1.includes("400 Congress Ave") && (
                <p className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-positive-text)]" aria-hidden="true" />
                  <span>
                    {settings.addressLine1}
                    {settings.addressLine2 ? `, ${settings.addressLine2}` : ""}
                  </span>
                </p>
              )}
            </div>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-primary)]">
              Company
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-[var(--ink-secondary)]">
              <li><Link href="/" className="hover:text-[var(--ink-primary)]">Home</Link></li>
              <li><Link href="/about" className="hover:text-[var(--ink-primary)]">About Us</Link></li>
              <li><Link href="/partners" className="hover:text-[var(--ink-primary)]">Clients &amp; Partners</Link></li>
              <li><Link href="/careers" className="hover:text-[var(--ink-primary)]">Careers</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-primary)]">
              Platform &amp; Resources
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-[var(--ink-secondary)]">
              <li><Link href="/services" className="hover:text-[var(--ink-primary)]">Services &amp; Products</Link></li>
              <li><Link href="/marketplace" className="hover:text-[var(--ink-primary)]">Deal Marketplace</Link></li>
              <li><Link href="/data-room" className="hover:text-[var(--ink-primary)]">Data Rooms</Link></li>
              <li><Link href="/blog" className="hover:text-[var(--ink-primary)]">Blog &amp; Insights</Link></li>
              <li><Link href="/faqs" className="hover:text-[var(--ink-primary)]">FAQs</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-primary)]">
              Support &amp; Legal
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-[var(--ink-secondary)]">
              <li><Link href="/contact" className="hover:text-[var(--ink-primary)]">Contact Us</Link></li>
              <li><Link href="/legal#privacy" className="hover:text-[var(--ink-primary)]">Privacy Policy</Link></li>
              <li><Link href="/legal#terms" className="hover:text-[var(--ink-primary)]">Terms of Service</Link></li>
              <li><Link href="/login" className="hover:text-[var(--ink-primary)]">Sign In</Link></li>
              <li><Link href="/register" className="hover:text-[var(--ink-primary)]">Get Started</Link></li>
            </ul>
            {(isRealProfileUrl(social.linkedin) || isRealProfileUrl(social.twitter) || isRealProfileUrl(social.youtube)) && (
              <div className="mt-4 flex flex-wrap gap-2">
                {isRealProfileUrl(social.linkedin) && (
                  <a
                    href={social.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-hover)]"
                  >
                    LinkedIn
                  </a>
                )}
                {isRealProfileUrl(social.twitter) && (
                  <a
                    href={social.twitter}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-hover)]"
                  >
                    X / Twitter
                  </a>
                )}
                {isRealProfileUrl(social.youtube) && (
                  <a
                    href={social.youtube}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-hover)]"
                  >
                    YouTube
                  </a>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="border-t border-[var(--border-subtle)] pt-6 text-center text-xs text-[var(--ink-muted)]">
          <p>{settings.footerDisclaimer || DEFAULT_SITE_SETTINGS.footerDisclaimer}</p>
          <p className="mt-2 font-medium text-[var(--ink-secondary)]">
            © {new Date().getFullYear()} {companyName}. All rights reserved.
          </p>
        </div>
      </div>

      <div
        aria-hidden="true"
        className="mt-8 select-none text-center text-[15vw] font-bold leading-[0.8] tracking-tighter text-[var(--surface-inset)] sm:text-[132px]"
      >
        {companyName.toLowerCase()}
      </div>
    </footer>
  );
}
