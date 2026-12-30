"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Mail, Send } from "lucide-react";
import CmsPageHero from "@/components/CmsPageHero";
import SiteFooter from "@/components/SiteFooter";
import { apiFetch } from "@/lib/api";
import { fetchPublicCms } from "@/lib/cms";

const CONTACT_EMAIL = "care@accrelith.cv";

const INITIAL_FORM = {
  name: "",
  email: "",
  phone: "",
  company: "",
  category: "general",
  subject: "",
  message: "",
  website: "",
};

export default function ContactPage() {
  const [pageMeta, setPageMeta] = useState({
    eyebrow: "Contact Us",
    headline: "Get in touch with Accrelith",
    subheadline:
      "Have questions about the platform, investing, or submitting a commercial financing deal? Reach out via email or the form below.",
  });

  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetchPublicCms("/pages/page_contact", { signal: controller.signal }).then((data) => {
      if (data?.page?.content) {
        setPageMeta((prev) => ({ ...prev, ...data.page.content }));
      }
    });
    return () => controller.abort();
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    setSuccess("");
    try {
      const res = await apiFetch("/cms/contact", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setSuccess(res.message || "Thank you! Your enquiry has been submitted.");
      setForm(INITIAL_FORM);
    } catch (err) {
      setError(err.message || "Failed to send enquiry. Please review the form fields.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex-1 bg-[#faf9fd] text-[#141416]">
      <CmsPageHero
        eyebrow={pageMeta.eyebrow}
        headline={pageMeta.headline}
        subheadline={pageMeta.subheadline}
        bannerUrl={pageMeta.heroBannerUrl}
      />

      <section className="mx-auto max-w-6xl px-5 py-14 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-5">
          {/* Contact Details */}
          <div className="space-y-5 lg:col-span-2">
            <article className="dash-card p-6">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-positive-bg)] text-[var(--accent-positive-text)]">
                  <Mail className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
                    Contact Email
                  </h2>
                  <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">
                    <a
                      href={`mailto:${CONTACT_EMAIL}`}
                      className="font-semibold text-[var(--accent-positive-text)] hover:underline"
                    >
                      {CONTACT_EMAIL}
                    </a>
                  </p>
                </div>
              </div>
            </article>
          </div>

          {/* Enquiry Form */}
          <div className="lg:col-span-3">
            <div className="m3-card p-6 sm:p-8">
              <h2 className="text-xl font-semibold text-[#141416]">Send us an enquiry</h2>
              <p className="mt-1 text-sm text-[#5c5f66]">
                All enquiries are routed securely to our Admin Operations inbox for prompt follow-up.
              </p>

              {success ? (
                <div role="status" className="mt-6 rounded-2xl bg-[#e6f4ea] p-6 text-center">
                  <CheckCircle2 className="mx-auto h-10 w-10 text-[#137333]" aria-hidden="true" />
                  <p className="mt-3 text-base font-semibold text-[#137333]">{success}</p>
                  <button
                    type="button"
                    onClick={() => setSuccess("")}
                    className="btn-m3-outlined mt-5 px-5 py-2 text-xs font-semibold"
                  >
                    Send another message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="cms-form mt-6 space-y-4">
                  {error && (
                    <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
                      {error}
                    </div>
                  )}

                  {/* Honeypot */}
                  <div className="visually-hidden" aria-hidden="true">
                    <label htmlFor="contact-website">Website</label>
                    <input
                      id="contact-website"
                      name="website"
                      tabIndex={-1}
                      autoComplete="off"
                      value={form.website}
                      onChange={(e) => setForm((p) => ({ ...p, website: e.target.value }))}
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="contact-name" className="block text-xs font-semibold text-[#343740]">
                        Full Name <span className="text-rose-600">*</span>
                      </label>
                      <input
                        id="contact-name"
                        name="name"
                        type="text"
                        required
                        autoComplete="name"
                        value={form.name}
                        onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-[#d6d6e2] bg-white px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="contact-email" className="block text-xs font-semibold text-[#343740]">
                        Email Address <span className="text-rose-600">*</span>
                      </label>
                      <input
                        id="contact-email"
                        name="email"
                        type="email"
                        required
                        autoComplete="email"
                        autoCorrect="off"
                        autoCapitalize="none"
                        value={form.email}
                        onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-[#d6d6e2] bg-white px-3.5 py-2.5 text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="contact-phone" className="block text-xs font-semibold text-[#343740]">
                        Phone Number
                      </label>
                      <input
                        id="contact-phone"
                        name="phone"
                        type="tel"
                        autoComplete="tel"
                        value={form.phone}
                        onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-[#d6d6e2] bg-white px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="contact-company" className="block text-xs font-semibold text-[#343740]">
                        Company / Organization
                      </label>
                      <input
                        id="contact-company"
                        name="company"
                        type="text"
                        autoComplete="organization"
                        value={form.company}
                        onChange={(e) => setForm((p) => ({ ...p, company: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-[#d6d6e2] bg-white px-3.5 py-2.5 text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="contact-category" className="block text-xs font-semibold text-[#343740]">
                        Enquiry Topic
                      </label>
                      <select
                        id="contact-category"
                        name="category"
                        value={form.category}
                        onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-[#d6d6e2] bg-white px-3.5 py-2.5 text-sm"
                      >
                        <option value="general">General Enquiry</option>
                        <option value="investor">Investor Relations</option>
                        <option value="borrower">Borrower Origination</option>
                        <option value="partnership">Strategic Partnerships</option>
                        <option value="support">Technical Support</option>
                        <option value="press">Press &amp; Media</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="contact-subject" className="block text-xs font-semibold text-[#343740]">
                        Subject <span className="text-rose-600">*</span>
                      </label>
                      <input
                        id="contact-subject"
                        name="subject"
                        type="text"
                        required
                        minLength={3}
                        value={form.subject}
                        onChange={(e) => setForm((p) => ({ ...p, subject: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-[#d6d6e2] bg-white px-3.5 py-2.5 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="contact-message" className="block text-xs font-semibold text-[#343740]">
                      Message <span className="text-rose-600">*</span>
                    </label>
                    <textarea
                      id="contact-message"
                      name="message"
                      required
                      minLength={10}
                      rows={5}
                      value={form.message}
                      onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))}
                      className="mt-1 w-full rounded-xl border border-[#d6d6e2] bg-white px-3.5 py-2.5 text-sm"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-m3-primary w-full py-3 text-sm font-semibold sm:w-auto sm:px-8"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    {submitting ? "Sending..." : "Send Enquiry"}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
