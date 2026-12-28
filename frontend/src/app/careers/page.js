"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Briefcase, CheckCircle2, MapPin, X } from "lucide-react";
import CmsPageHero from "@/components/CmsPageHero";
import SiteFooter from "@/components/SiteFooter";
import { apiFetch } from "@/lib/api";
import { fetchPublicCms, formatLabel } from "@/lib/cms";

const TYPES = [
  { id: "all", label: "All Opportunities" },
  { id: "full_time", label: "Full-Time" },
  { id: "internship", label: "Internships" },
  { id: "part_time", label: "Part-Time" },
  { id: "contract", label: "Contract" },
];

const INITIAL_APP_FORM = {
  applicantName: "",
  email: "",
  phone: "",
  location: "",
  yearsExperience: "",
  linkedinUrl: "",
  portfolioUrl: "",
  resumeUrl: "",
  coverLetter: "",
  website: "",
};

export default function CareersPage() {
  const [pageMeta, setPageMeta] = useState({
    eyebrow: "Careers",
    headline: "Build the future of transparent private credit",
    subheadline:
      "We are looking for builders, credit analysts, compliance specialists, and interns who care deeply about clarity, security, and financial craft.",
    benefits: [],
  });
  const [jobs, setJobs] = useState([]);
  const [typeFilter, setTypeFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  const [selectedJob, setSelectedJob] = useState(null);
  const [appForm, setAppForm] = useState(INITIAL_APP_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState("");
  const dialogRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      fetchPublicCms("/pages/page_careers", { signal: controller.signal }),
      fetchPublicCms("/careers", { signal: controller.signal }),
    ])
      .then(([pageRes, jobsRes]) => {
        if (pageRes?.page?.content) {
          setPageMeta((prev) => ({ ...prev, ...pageRes.page.content }));
        }
        if (Array.isArray(jobsRes?.careers)) {
          setJobs(jobsRes.careers);
        }
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (selectedJob && !dialog.open) {
      dialog.showModal();
    } else if (!selectedJob && dialog.open) {
      dialog.close();
    }
  }, [selectedJob]);

  const filteredJobs = useMemo(() => {
    if (typeFilter === "all") return jobs;
    return jobs.filter((job) => job.employmentType === typeFilter);
  }, [jobs, typeFilter]);

  function openApplyModal(job) {
    setSubmitError("");
    setSubmitSuccess("");
    setAppForm(INITIAL_APP_FORM);
    setSelectedJob(job);
  }

  function closeModal() {
    setSelectedJob(null);
  }

  async function handleApplySubmit(e) {
    e.preventDefault();
    if (!selectedJob) return;
    setSubmitting(true);
    setSubmitError("");
    setSubmitSuccess("");
    try {
      const res = await apiFetch("/cms/careers/apply", {
        method: "POST",
        body: JSON.stringify({ ...appForm, jobId: selectedJob._id }),
      });
      setSubmitSuccess(res.message || "Application submitted successfully!");
      setAppForm(INITIAL_APP_FORM);
    } catch (err) {
      setSubmitError(err.message || "Unable to submit application. Please check your details.");
    } finally {
      setSubmitting(false);
    }
  }

  const benefits = Array.isArray(pageMeta.benefits) ? pageMeta.benefits : [];

  return (
    <main className="flex-1 bg-[#faf9fd] text-[#141416]">
      <CmsPageHero
        eyebrow={pageMeta.eyebrow}
        headline={pageMeta.headline}
        subheadline={pageMeta.subheadline}
        bannerUrl={pageMeta.heroBannerUrl}
      />

      {benefits.length > 0 && (
        <section className="mx-auto max-w-6xl px-5 pt-14 sm:px-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {benefits.map((b, i) => (
              <div key={i} className="m3-card p-5">
                <h2 className="text-sm font-semibold text-[#141416]">{b.title}</h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#5c5f66]">{b.description}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="mx-auto max-w-5xl px-5 py-14 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-2xl font-semibold text-[#141416]">
            Open Positions ({filteredJobs.length})
          </h2>
          <div role="tablist" aria-label="Filter jobs by type" className="flex flex-wrap gap-2">
            {TYPES.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={typeFilter === t.id}
                onClick={() => setTypeFilter(t.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  typeFilter === t.id
                    ? "bg-[#5e3bee] text-white"
                    : "border border-[#e2e2ea] bg-white text-[#4b4e57] hover:border-[#6d4aff]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="mt-6 space-y-4">
            {[1, 2].map((i) => (
              <div key={i} className="m3-card h-40 animate-pulse bg-white" />
            ))}
          </div>
        ) : filteredJobs.length === 0 ? (
          <div className="m3-card mt-6 p-10 text-center text-sm text-[#5c5f66]">
            No open positions match this filter right now. Check back soon!
          </div>
        ) : (
          <div className="mt-6 space-y-5">
            {filteredJobs.map((job) => (
              <article key={job._id} className="m3-card m3-card-interactive p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                      <span className="rounded-full bg-[#f2ecff] px-2.5 py-0.5 text-[#5e3bee]">
                        {job.department}
                      </span>
                      <span className="rounded-full bg-[#e6f4ea] px-2.5 py-0.5 text-[#137333]">
                        {formatLabel(job.employmentType)}
                      </span>
                      <span className="rounded-full bg-[#f5f5f8] px-2.5 py-0.5 text-[#4b4e57]">
                        {formatLabel(job.workMode)}
                      </span>
                    </div>
                    <h3 className="mt-3 text-xl font-semibold text-[#141416]">{job.title}</h3>
                    <div className="mt-1.5 flex flex-wrap items-center gap-4 text-xs text-[#6d6f78]">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                        {job.location}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />
                        {job.experienceLevel}
                      </span>
                      {job.compensation && (
                        <span className="font-semibold text-[#141416]">{job.compensation}</span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openApplyModal(job)}
                    className="btn-m3-primary px-5 py-2 text-xs font-semibold"
                  >
                    Apply Now
                  </button>
                </div>

                <p className="mt-4 text-sm leading-relaxed text-[#52555f]">{job.summary}</p>

                <div className="mt-5 grid gap-5 border-t border-[#efedf7] pt-5 md:grid-cols-2">
                  {Array.isArray(job.responsibilities) && job.responsibilities.length > 0 && (
                    <div>
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-[#141416]">
                        Key Responsibilities
                      </h4>
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-[#52555f]">
                        {job.responsibilities.map((r, idx) => (
                          <li key={idx}>{r}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {Array.isArray(job.requirements) && job.requirements.length > 0 && (
                    <div>
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-[#141416]">
                        Requirements
                      </h4>
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-[#52555f]">
                        {job.requirements.map((r, idx) => (
                          <li key={idx}>{r}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Native Accessible Modal Dialog for Online Job Applications */}
      <dialog
        ref={dialogRef}
        onClose={() => setSelectedJob(null)}
        aria-labelledby="apply-dialog-title"
        className="dash-dialog m-auto w-[min(94vw,640px)] max-h-[90vh] rounded-3xl border border-[#e6e2f5] bg-white p-0 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#ececf1] px-6 py-4">
          <div>
            <h1 id="apply-dialog-title" className="text-lg font-semibold text-[#141416]">
              Apply for {selectedJob?.title}
            </h1>
            <p className="text-xs text-[#6d6f78]">
              {selectedJob?.department} · {selectedJob?.location}
            </p>
          </div>
          <button
            type="button"
            onClick={closeModal}
            aria-label="Close application form"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#5c5f66] hover:bg-[#f2ecff] hover:text-[#141416]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-5">
          {submitSuccess ? (
            <div role="status" className="rounded-2xl bg-[#e6f4ea] p-6 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-[#137333]" aria-hidden="true" />
              <p className="mt-3 text-base font-semibold text-[#137333]">{submitSuccess}</p>
              <p className="mt-1 text-xs text-[#1f5132]">
                Our hiring team will review your application inside the Admin HR portal.
              </p>
              <button
                type="button"
                onClick={closeModal}
                className="btn-m3-primary mt-5 px-6 py-2 text-xs font-semibold"
              >
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={handleApplySubmit} className="cms-form space-y-4">
              {submitError && (
                <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
                  {submitError}
                </div>
              )}

              {/* Honeypot */}
              <div className="visually-hidden" aria-hidden="true">
                <label htmlFor="apply-website">Website</label>
                <input
                  id="apply-website"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  value={appForm.website}
                  onChange={(e) => setAppForm((p) => ({ ...p, website: e.target.value }))}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="apply-name" className="block text-xs font-semibold text-[#343740]">
                    Full Name <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="apply-name"
                    name="applicantName"
                    type="text"
                    required
                    autoComplete="name"
                    value={appForm.applicantName}
                    onChange={(e) => setAppForm((p) => ({ ...p, applicantName: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-[#d6d6e2] bg-white px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="apply-email" className="block text-xs font-semibold text-[#343740]">
                    Email Address <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="apply-email"
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    autoCorrect="off"
                    autoCapitalize="none"
                    value={appForm.email}
                    onChange={(e) => setAppForm((p) => ({ ...p, email: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-[#d6d6e2] bg-white px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="apply-phone" className="block text-xs font-semibold text-[#343740]">
                    Phone Number
                  </label>
                  <input
                    id="apply-phone"
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    value={appForm.phone}
                    onChange={(e) => setAppForm((p) => ({ ...p, phone: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-[#d6d6e2] bg-white px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="apply-exp" className="block text-xs font-semibold text-[#343740]">
                    Years of Experience
                  </label>
                  <input
                    id="apply-exp"
                    name="yearsExperience"
                    type="text"
                    placeholder="e.g. 3 years"
                    value={appForm.yearsExperience}
                    onChange={(e) => setAppForm((p) => ({ ...p, yearsExperience: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-[#d6d6e2] bg-white px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="apply-location" className="block text-xs font-semibold text-[#343740]">
                    Current Location
                  </label>
                  <input
                    id="apply-location"
                    name="location"
                    type="text"
                    placeholder="City, Country"
                    value={appForm.location}
                    onChange={(e) => setAppForm((p) => ({ ...p, location: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-[#d6d6e2] bg-white px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="apply-resume" className="block text-xs font-semibold text-[#343740]">
                    Resume / CV Link (HTTPS)
                  </label>
                  <input
                    id="apply-resume"
                    name="resumeUrl"
                    type="url"
                    placeholder="https://drive.google.com/..."
                    autoCorrect="off"
                    value={appForm.resumeUrl}
                    onChange={(e) => setAppForm((p) => ({ ...p, resumeUrl: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-[#d6d6e2] bg-white px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="apply-linkedin" className="block text-xs font-semibold text-[#343740]">
                    LinkedIn URL
                  </label>
                  <input
                    id="apply-linkedin"
                    name="linkedinUrl"
                    type="url"
                    placeholder="https://linkedin.com/in/..."
                    autoCorrect="off"
                    value={appForm.linkedinUrl}
                    onChange={(e) => setAppForm((p) => ({ ...p, linkedinUrl: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-[#d6d6e2] bg-white px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="apply-portfolio" className="block text-xs font-semibold text-[#343740]">
                    Portfolio / GitHub URL
                  </label>
                  <input
                    id="apply-portfolio"
                    name="portfolioUrl"
                    type="url"
                    placeholder="https://..."
                    autoCorrect="off"
                    value={appForm.portfolioUrl}
                    onChange={(e) => setAppForm((p) => ({ ...p, portfolioUrl: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-[#d6d6e2] bg-white px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="apply-cover" className="block text-xs font-semibold text-[#343740]">
                  Why are you interested in this role? <span className="text-rose-600">*</span>
                </label>
                <textarea
                  id="apply-cover"
                  name="coverLetter"
                  required
                  minLength={15}
                  rows={4}
                  value={appForm.coverLetter}
                  onChange={(e) => setAppForm((p) => ({ ...p, coverLetter: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#d6d6e2] bg-white px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="btn-m3-outlined px-5 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-m3-primary px-6 py-2 text-xs font-semibold"
                >
                  {submitting ? "Submitting..." : "Submit Application"}
                </button>
              </div>
            </form>
          )}
        </div>
      </dialog>

      <SiteFooter />
    </main>
  );
}
