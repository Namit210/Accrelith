"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import AccrelithLogo from "@/components/AccrelithLogo";
import { DEFAULT_SITE_SETTINGS, fetchPublicCms, isSafeMediaUrl } from "@/lib/cms";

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

  return (
    <footer className="relative overflow-hidden border-t border-[#ece7fa] bg-[linear-gradient(180deg,_#ffffff_0%,_#f2ebff_48%,_#e3d5ff_100%)] px-6 pt-14">
      <div className="mx-auto max-w-6xl">
        <div className="grid gap-10 pb-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-1">
            <Link href="/" className="inline-flex items-center">
              <AccrelithLogo variant="lockup" size="md" />
            </Link>
            <p className="mt-3 text-sm leading-relaxed text-[#5c5f66]">
              {settings.tagline || DEFAULT_SITE_SETTINGS.tagline}
            </p>
            <div className="mt-4 space-y-2 text-xs text-[#4b4e57]">
              {settings.supportEmail && (
                <a
                  href={`mailto:${settings.supportEmail}`}
                  className="flex items-center gap-2 hover:text-[#4b29d6]"
                >
                  <Mail className="h-3.5 w-3.5 shrink-0 text-[#5e3bee]" aria-hidden="true" />
                  <span>{settings.supportEmail}</span>
                </a>
              )}
              {settings.phone && (
                <p className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 shrink-0 text-[#5e3bee]" aria-hidden="true" />
                  <span>{settings.phone}</span>
                </p>
              )}
              {settings.addressLine1 && (
                <p className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#5e3bee]" aria-hidden="true" />
                  <span>
                    {settings.addressLine1}
                    {settings.addressLine2 ? `, ${settings.addressLine2}` : ""}
                  </span>
                </p>
              )}
            </div>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#141416]">
              Company
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-[#4b4e57]">
              <li><Link href="/" className="hover:text-[#4b29d6]">Home</Link></li>
              <li><Link href="/about" className="hover:text-[#4b29d6]">About Us</Link></li>
              <li><Link href="/partners" className="hover:text-[#4b29d6]">Clients &amp; Partners</Link></li>
              <li><Link href="/testimonials" className="hover:text-[#4b29d6]">Testimonials &amp; Reviews</Link></li>
              <li><Link href="/careers" className="hover:text-[#4b29d6]">Careers</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#141416]">
              Platform &amp; Resources
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-[#4b4e57]">
              <li><Link href="/services" className="hover:text-[#4b29d6]">Services &amp; Products</Link></li>
              <li><Link href="/marketplace" className="hover:text-[#4b29d6]">Deal Marketplace</Link></li>
              <li><Link href="/data-room" className="hover:text-[#4b29d6]">Data Rooms</Link></li>
              <li><Link href="/blog" className="hover:text-[#4b29d6]">Blog &amp; Insights</Link></li>
              <li><Link href="/faqs" className="hover:text-[#4b29d6]">FAQs</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#141416]">
              Support &amp; Legal
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-[#4b4e57]">
              <li><Link href="/contact" className="hover:text-[#4b29d6]">Contact Us</Link></li>
              <li><Link href="/legal#privacy" className="hover:text-[#4b29d6]">Privacy Policy</Link></li>
              <li><Link href="/legal#terms" className="hover:text-[#4b29d6]">Terms of Service</Link></li>
              <li><Link href="/login" className="hover:text-[#4b29d6]">Sign In</Link></li>
              <li><Link href="/register" className="hover:text-[#4b29d6]">Get Started</Link></li>
            </ul>
            {(isSafeMediaUrl(social.linkedin) || isSafeMediaUrl(social.twitter) || isSafeMediaUrl(social.youtube)) && (
              <div className="mt-4 flex flex-wrap gap-2">
                {social.linkedin && isSafeMediaUrl(social.linkedin) && (
                  <a
                    href={social.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-full border border-[#d6c9ff] bg-white/80 px-2.5 py-1 text-[11px] font-medium text-[#4b29d6] hover:bg-white"
                  >
                    LinkedIn
                  </a>
                )}
                {social.twitter && isSafeMediaUrl(social.twitter) && (
                  <a
                    href={social.twitter}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-full border border-[#d6c9ff] bg-white/80 px-2.5 py-1 text-[11px] font-medium text-[#4b29d6] hover:bg-white"
                  >
                    X / Twitter
                  </a>
                )}
                {social.youtube && isSafeMediaUrl(social.youtube) && (
                  <a
                    href={social.youtube}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-full border border-[#d6c9ff] bg-white/80 px-2.5 py-1 text-[11px] font-medium text-[#4b29d6] hover:bg-white"
                  >
                    YouTube
                  </a>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="border-t border-[#d8cbf9] pt-6 text-center text-xs text-[#5e606b]">
          <p>{settings.footerDisclaimer || DEFAULT_SITE_SETTINGS.footerDisclaimer}</p>
          <p className="mt-2 font-medium text-[#4b4e57]">
            © {new Date().getFullYear()} {companyName}. All rights reserved.
          </p>
        </div>
      </div>

      <div
        aria-hidden="true"
        className="mt-8 select-none text-center text-[15vw] font-bold leading-[0.8] tracking-tighter text-white/65 sm:text-[132px]"
      >
        {companyName.toLowerCase()}
      </div>
    </footer>
  );
}
