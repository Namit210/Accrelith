"use client";

import { useEffect, useState } from "react";
import { FileText, ShieldCheck } from "lucide-react";
import CmsPageHero from "@/components/CmsPageHero";
import SafeRichText from "@/components/SafeRichText";
import SiteFooter from "@/components/SiteFooter";
import { fetchPublicCms } from "@/lib/cms";

const FALLBACK_LEGAL = {
  eyebrow: "Legal & Compliance",
  headline: "Privacy Policy & Terms of Service",
  subheadline:
    "Clear, accessible documentation covering how Accrelith collects, protects, and governs data and platform usage.",
  lastUpdated: "December 2026",
  privacyPolicy:
    "## 1. Information We Collect\nWe collect information you provide directly when creating an account, submitting an enquiry, or applying for a role.",
  termsOfService:
    "## 1. Acceptance of Terms\nBy accessing or using Accrelith, you agree to comply with these Terms of Service and applicable laws.",
};

export default function LegalPage() {
  const [content, setContent] = useState(FALLBACK_LEGAL);
  const [activeTab, setActiveTab] = useState("privacy");

  useEffect(() => {
    const syncHash = () => {
      if (window.location.hash === "#terms") setActiveTab("terms");
      else if (window.location.hash === "#privacy") setActiveTab("privacy");
    };
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchPublicCms("/pages/page_legal", { signal: controller.signal }).then((data) => {
      if (data?.page?.content) {
        setContent({ ...FALLBACK_LEGAL, ...data.page.content });
      }
    });
    return () => controller.abort();
  }, []);

  function switchTab(tab) {
    setActiveTab(tab);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `#${tab}`);
    }
  }

  return (
    <main className="flex-1 bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <CmsPageHero
        eyebrow={content.eyebrow}
        headline={content.headline}
        subheadline={content.subheadline}
      />

      <section className="mx-auto max-w-4xl px-5 py-14 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div role="tablist" aria-label="Legal documents" className="inline-flex rounded-full border border-[#e2e2ea] bg-white p-1">
            <button
              type="button"
              id="tab-privacy"
              role="tab"
              aria-selected={activeTab === "privacy"}
              onClick={() => switchTab("privacy")}
              className={`inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold transition ${
                activeTab === "privacy"
                  ? "bg-[#5e3bee] text-white shadow-sm"
                  : "text-[#4b4e57] hover:text-[#141416]"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Privacy Policy
            </button>
            <button
              type="button"
              id="tab-terms"
              role="tab"
              aria-selected={activeTab === "terms"}
              onClick={() => switchTab("terms")}
              className={`inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold transition ${
                activeTab === "terms"
                  ? "bg-[#5e3bee] text-white shadow-sm"
                  : "text-[#4b4e57] hover:text-[#141416]"
              }`}
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              Terms of Service
            </button>
          </div>

          {content.lastUpdated && (
            <span className="text-xs font-medium text-[#6d6f78]">
              Last updated: {content.lastUpdated}
            </span>
          )}
        </div>

        <article
          id={activeTab}
          role="tabpanel"
          aria-labelledby={`tab-${activeTab}`}
          className="m3-card p-8 sm:p-10"
        >
          <SafeRichText
            content={
              activeTab === "privacy" ? content.privacyPolicy : content.termsOfService
            }
          />
        </article>
      </section>

      <SiteFooter />
    </main>
  );
}
