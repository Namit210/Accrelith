"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, Plus, Save, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/context/ToastContext";
import {
  CMS_INPUT_CLASS,
  CMS_LABEL_CLASS,
  CmsField,
  arrayToLines,
  linesToArray,
} from "@/components/cms/CmsPrimitives";

const PAGE_DEFS = [
  { key: "site_settings", label: "Site Settings & Footer", liveUrl: "/" },
  { key: "page_home", label: "1. Home Page", liveUrl: "/" },
  { key: "page_about", label: "2. About Us", liveUrl: "/about" },
  { key: "page_services", label: "3. Services / Products", liveUrl: "/services" },
  { key: "page_blog", label: "4. Blog / Insights", liveUrl: "/blog" },
  { key: "page_careers", label: "5. Careers", liveUrl: "/careers" },
  { key: "page_contact", label: "6. Contact Us", liveUrl: "/contact" },
  { key: "page_partners", label: "7. Clients / Partners", liveUrl: "/partners" },
  { key: "page_testimonials", label: "8. Testimonials", liveUrl: "/testimonials" },
  { key: "page_faqs", label: "9. FAQs", liveUrl: "/faqs" },
  { key: "page_legal", label: "10. Privacy & Terms", liveUrl: "/legal" },
];

function ListItemEditor({ title, items = [], fields, emptyItem, onChange, canEdit }) {
  function updateAt(index, fieldKey, value) {
    const next = items.map((item, idx) => (idx === index ? { ...item, [fieldKey]: value } : item));
    onChange(next);
  }
  function addItem() {
    onChange([...items, { ...emptyItem }]);
  }
  function removeAt(index) {
    onChange(items.filter((_, idx) => idx !== index));
  }

  return (
    <div className="rounded-2xl border border-[#e8e6f0] bg-[#faf9fd] p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#4b29d6]">
          {title} ({items.length})
        </h3>
        {canEdit && (
          <button
            type="button"
            onClick={addItem}
            className="btn-m3-tonal px-3 py-1 text-[11px] font-semibold"
          >
            <Plus className="h-3 w-3" aria-hidden="true" />
            Add Item
          </button>
        )}
      </div>

      <div className="mt-3 space-y-3">
        {items.map((item, idx) => (
          <div key={idx} className="rounded-xl border border-[#ececf1] bg-white p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-mono text-[10px] font-semibold text-[#6d6f78]">
                Item #{idx + 1}
              </span>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => removeAt(idx)}
                  aria-label={`Remove item ${idx + 1}`}
                  className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                  Remove
                </button>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {fields.map((field) => (
                <div key={field.key} className={field.full ? "sm:col-span-2" : ""}>
                  <label className="block text-[11px] font-medium text-[#52555f]">
                    {field.label}
                  </label>
                  {field.multiline ? (
                    <textarea
                      rows={2}
                      disabled={!canEdit}
                      value={item?.[field.key] ?? ""}
                      onChange={(e) => updateAt(idx, field.key, e.target.value)}
                      className={CMS_INPUT_CLASS}
                    />
                  ) : (
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={item?.[field.key] ?? ""}
                      onChange={(e) => updateAt(idx, field.key, e.target.value)}
                      className={CMS_INPUT_CLASS}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
        {items.length === 0 && (
          <p className="text-xs text-[#6d6f78]">No items added yet.</p>
        )}
      </div>
    </div>
  );
}

export default function CmsPagesEditor({ canEdit, onSaved }) {
  const toast = useToast();
  const [pages, setPages] = useState([]);
  const [selectedKey, setSelectedKey] = useState("page_home");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState({});
  const [isPublished, setIsPublished] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  function applyPageState(list, key) {
    const existing = list.find((p) => p.key === key);
    const def = PAGE_DEFS.find((d) => d.key === key);
    setTitle(existing?.title || def?.label || key);
    setContent(existing?.content ? { ...existing.content } : {});
    setIsPublished(existing?.isPublished !== false);
  }

  function selectPage(key) {
    setSelectedKey(key);
    applyPageState(pages, key);
  }

  useEffect(() => {
    let active = true;
    apiFetch("/admin/cms/pages")
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res.pages) ? res.pages : [];
        setPages(list);
        const existing = list.find((p) => p.key === "page_home");
        const def = PAGE_DEFS.find((d) => d.key === "page_home");
        setTitle(existing?.title || def?.label || "page_home");
        setContent(existing?.content ? { ...existing.content } : {});
        setIsPublished(existing?.isPublished !== false);
      })
      .catch((err) => {
        if (active) toast.error(err.message || "Failed to load CMS pages");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [toast]);

  function setField(field, value) {
    setContent((prev) => ({ ...prev, [field]: value }));
  }

  function setNestedField(group, field, value) {
    setContent((prev) => ({
      ...prev,
      [group]: { ...(prev[group] || {}), [field]: value },
    }));
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!canEdit) return;
    setSaving(true);
    try {
      const res = await apiFetch(`/admin/cms/pages/${selectedKey}`, {
        method: "PUT",
        body: JSON.stringify({ title, content, isPublished }),
      });
      setPages((prev) => {
        const idx = prev.findIndex((p) => p.key === selectedKey);
        if (idx === -1) return [...prev, res.page];
        return prev.map((p) => (p.key === selectedKey ? res.page : p));
      });
      toast.success(`Saved "${title}" — live site updated immediately.`, { title: "CMS Published" });
      onSaved?.();
    } catch (err) {
      toast.error(err.message || "Unable to save page content");
    } finally {
      setSaving(false);
    }
  }

  const activeDef = PAGE_DEFS.find((d) => d.key === selectedKey) || PAGE_DEFS[0];

  if (loading) {
    return <p className="text-sm text-[#6d6f78]">Loading page content...</p>;
  }

  return (
    <div className="grid gap-5 lg:grid-cols-4">
      {/* Page Selector Sidebar */}
      <div className="m3-card h-fit p-3 lg:col-span-1">
        <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-wider text-[#6d6f78]">
          Select Page to Edit
        </p>
        <ul className="space-y-1">
          {PAGE_DEFS.map((def) => {
            const active = selectedKey === def.key;
            return (
              <li key={def.key}>
                <button
                  type="button"
                  onClick={() => selectPage(def.key)}
                  className={`w-full rounded-xl px-3 py-2 text-left text-xs font-medium transition ${
                    active
                      ? "bg-[#5e3bee] font-semibold text-white shadow-sm"
                      : "text-[#4b4e57] hover:bg-[#f5f1ff] hover:text-[#141416]"
                  }`}
                >
                  {def.label}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Dynamic Editor Form */}
      <form onSubmit={handleSave} className="m3-card space-y-5 p-6 lg:col-span-3">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ececf1] pb-4">
          <div>
            <h2 className="text-lg font-semibold text-[#141416]">{activeDef.label}</h2>
            <p className="text-xs text-[#6d6f78]">
              Changes publish immediately to the live website upon saving.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href={activeDef.liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-m3-outlined px-3.5 py-1.5 text-xs"
            >
              View Live <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            {canEdit && (
              <button
                type="submit"
                disabled={saving}
                className="btn-m3-primary px-4 py-1.5 text-xs font-semibold"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                {saving ? "Saving..." : "Save & Publish"}
              </button>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <CmsField label="Admin Reference Title" id="cms-page-title" required>
              <input
                id="cms-page-title"
                type="text"
                required
                disabled={!canEdit}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className={CMS_INPUT_CLASS}
              />
            </CmsField>
          </div>
          <div className="flex items-end pb-2">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#343740]">
              <input
                type="checkbox"
                disabled={!canEdit}
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="h-4 w-4 accent-[#5e3bee]"
              />
              Published Live
            </label>
          </div>
        </div>

        {/* SITE SETTINGS */}
        {selectedKey === "site_settings" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <CmsField label="Company Name" id="ss-name">
              <input id="ss-name" disabled={!canEdit} value={content.companyName || ""} onChange={(e) => setField("companyName", e.target.value)} className={CMS_INPUT_CLASS} />
            </CmsField>
            <CmsField label="Brand Tagline" id="ss-tagline">
              <input id="ss-tagline" disabled={!canEdit} value={content.tagline || ""} onChange={(e) => setField("tagline", e.target.value)} className={CMS_INPUT_CLASS} />
            </CmsField>
            <CmsField label="Support Email" id="ss-email">
              <input id="ss-email" type="email" disabled={!canEdit} value={content.supportEmail || ""} onChange={(e) => setField("supportEmail", e.target.value)} className={CMS_INPUT_CLASS} />
            </CmsField>
            <CmsField label="Phone Number" id="ss-phone">
              <input id="ss-phone" disabled={!canEdit} value={content.phone || ""} onChange={(e) => setField("phone", e.target.value)} className={CMS_INPUT_CLASS} />
            </CmsField>
            <CmsField label="Address Line 1" id="ss-addr1">
              <input id="ss-addr1" disabled={!canEdit} value={content.addressLine1 || ""} onChange={(e) => setField("addressLine1", e.target.value)} className={CMS_INPUT_CLASS} />
            </CmsField>
            <CmsField label="Address Line 2" id="ss-addr2">
              <input id="ss-addr2" disabled={!canEdit} value={content.addressLine2 || ""} onChange={(e) => setField("addressLine2", e.target.value)} className={CMS_INPUT_CLASS} />
            </CmsField>
            <CmsField label="Top Announcement Banner Text" id="ss-ann" hint="Leave empty to hide banner bar">
              <input id="ss-ann" disabled={!canEdit} value={content.announcementBar || ""} onChange={(e) => setField("announcementBar", e.target.value)} className={CMS_INPUT_CLASS} />
            </CmsField>
            <CmsField label="Announcement Link URL" id="ss-ann-url">
              <input id="ss-ann-url" disabled={!canEdit} value={content.announcementUrl || ""} onChange={(e) => setField("announcementUrl", e.target.value)} className={CMS_INPUT_CLASS} />
            </CmsField>
            <CmsField label="LinkedIn URL" id="ss-li">
              <input id="ss-li" disabled={!canEdit} value={content.socialLinks?.linkedin || ""} onChange={(e) => setNestedField("socialLinks", "linkedin", e.target.value)} className={CMS_INPUT_CLASS} />
            </CmsField>
            <CmsField label="X / Twitter URL" id="ss-tw">
              <input id="ss-tw" disabled={!canEdit} value={content.socialLinks?.twitter || ""} onChange={(e) => setNestedField("socialLinks", "twitter", e.target.value)} className={CMS_INPUT_CLASS} />
            </CmsField>
            <div className="sm:col-span-2">
              <CmsField label="Footer Disclaimer" id="ss-disc">
                <textarea id="ss-disc" rows={3} disabled={!canEdit} value={content.footerDisclaimer || ""} onChange={(e) => setField("footerDisclaimer", e.target.value)} className={CMS_INPUT_CLASS} />
              </CmsField>
            </div>
          </div>
        )}

        {/* HOME PAGE */}
        {selectedKey === "page_home" && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <CmsField label="Hero Badge Text" id="h-badge">
                <input id="h-badge" disabled={!canEdit} value={content.heroBadge || ""} onChange={(e) => setField("heroBadge", e.target.value)} className={CMS_INPUT_CLASS} />
              </CmsField>
              <CmsField label="Hero Primary CTA Label" id="h-cta1">
                <input id="h-cta1" disabled={!canEdit} value={content.heroPrimaryCtaLabel || ""} onChange={(e) => setField("heroPrimaryCtaLabel", e.target.value)} className={CMS_INPUT_CLASS} />
              </CmsField>
              <div className="sm:col-span-2">
                <CmsField label="Hero Headline" id="h-head">
                  <input id="h-head" disabled={!canEdit} value={content.heroHeadline || ""} onChange={(e) => setField("heroHeadline", e.target.value)} className={CMS_INPUT_CLASS} />
                </CmsField>
              </div>
              <div className="sm:col-span-2">
                <CmsField label="Hero Subheadline" id="h-sub">
                  <textarea id="h-sub" rows={2} disabled={!canEdit} value={content.heroSubheadline || ""} onChange={(e) => setField("heroSubheadline", e.target.value)} className={CMS_INPUT_CLASS} />
                </CmsField>
              </div>
              <CmsField label="Hero Banner Image URL" id="h-banner" hint="Copy from Media Library or paste https:// URL">
                <input id="h-banner" disabled={!canEdit} value={content.heroBannerUrl || ""} onChange={(e) => setField("heroBannerUrl", e.target.value)} className={CMS_INPUT_CLASS} />
              </CmsField>
              <CmsField label="Hero Background Video URL (.mp4/.webm)" id="h-video">
                <input id="h-video" disabled={!canEdit} value={content.heroVideoUrl || ""} onChange={(e) => setField("heroVideoUrl", e.target.value)} className={CMS_INPUT_CLASS} />
              </CmsField>
              <CmsField label="Vision Section Headline" id="h-vis-h">
                <input id="h-vis-h" disabled={!canEdit} value={content.visionHeadline || ""} onChange={(e) => setField("visionHeadline", e.target.value)} className={CMS_INPUT_CLASS} />
              </CmsField>
              <CmsField label="Bottom CTA Headline" id="h-cta-h">
                <input id="h-cta-h" disabled={!canEdit} value={content.ctaHeadline || ""} onChange={(e) => setField("ctaHeadline", e.target.value)} className={CMS_INPUT_CLASS} />
              </CmsField>
              <div className="sm:col-span-2">
                <CmsField label="Vision Description" id="h-vis-d">
                  <textarea id="h-vis-d" rows={2} disabled={!canEdit} value={content.visionDescription || ""} onChange={(e) => setField("visionDescription", e.target.value)} className={CMS_INPUT_CLASS} />
                </CmsField>
              </div>
            </div>

            <ListItemEditor
              title="Unique Selling Points (USPs)"
              items={Array.isArray(content.usps) ? content.usps : []}
              emptyItem={{ highlight: "", title: "", description: "" }}
              onChange={(next) => setField("usps", next)}
              canEdit={canEdit}
              fields={[
                { key: "highlight", label: "Badge / Highlight" },
                { key: "title", label: "USP Title" },
                { key: "description", label: "Description", multiline: true, full: true },
              ]}
            />

            <ListItemEditor
              title="Key Homepage Metrics"
              items={Array.isArray(content.metrics) ? content.metrics : []}
              emptyItem={{ value: "", label: "", note: "" }}
              onChange={(next) => setField("metrics", next)}
              canEdit={canEdit}
              fields={[
                { key: "value", label: "Metric Value" },
                { key: "label", label: "Metric Label" },
                { key: "note", label: "Supporting Note", full: true },
              ]}
            />
          </div>
        )}

        {/* ABOUT US */}
        {selectedKey === "page_about" && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <CmsField label="Eyebrow Badge" id="ab-eye">
                <input id="ab-eye" disabled={!canEdit} value={content.eyebrow || ""} onChange={(e) => setField("eyebrow", e.target.value)} className={CMS_INPUT_CLASS} />
              </CmsField>
              <CmsField label="Hero Banner URL" id="ab-banner">
                <input id="ab-banner" disabled={!canEdit} value={content.heroBannerUrl || ""} onChange={(e) => setField("heroBannerUrl", e.target.value)} className={CMS_INPUT_CLASS} />
              </CmsField>
              <div className="sm:col-span-2">
                <CmsField label="Headline" id="ab-head">
                  <input id="ab-head" disabled={!canEdit} value={content.headline || ""} onChange={(e) => setField("headline", e.target.value)} className={CMS_INPUT_CLASS} />
                </CmsField>
              </div>
              <div className="sm:col-span-2">
                <CmsField label="Subheadline" id="ab-sub">
                  <textarea id="ab-sub" rows={2} disabled={!canEdit} value={content.subheadline || ""} onChange={(e) => setField("subheadline", e.target.value)} className={CMS_INPUT_CLASS} />
                </CmsField>
              </div>
              <div className="sm:col-span-2">
                <CmsField label="Company Background Story" id="ab-bg">
                  <textarea id="ab-bg" rows={5} disabled={!canEdit} value={content.backgroundBody || ""} onChange={(e) => setField("backgroundBody", e.target.value)} className={CMS_INPUT_CLASS} />
                </CmsField>
              </div>
              <CmsField label="Mission Statement" id="ab-miss">
                <textarea id="ab-miss" rows={3} disabled={!canEdit} value={content.missionText || ""} onChange={(e) => setField("missionText", e.target.value)} className={CMS_INPUT_CLASS} />
              </CmsField>
              <CmsField label="Vision Statement" id="ab-vis">
                <textarea id="ab-vis" rows={3} disabled={!canEdit} value={content.visionText || ""} onChange={(e) => setField("visionText", e.target.value)} className={CMS_INPUT_CLASS} />
              </CmsField>
            </div>

            <ListItemEditor
              title="Core Values"
              items={Array.isArray(content.values) ? content.values : []}
              emptyItem={{ title: "", description: "" }}
              onChange={(next) => setField("values", next)}
              canEdit={canEdit}
              fields={[
                { key: "title", label: "Value Title", full: true },
                { key: "description", label: "Description", multiline: true, full: true },
              ]}
            />
            <ListItemEditor
              title="Achievements & Highlights"
              items={Array.isArray(content.achievements) ? content.achievements : []}
              emptyItem={{ metric: "", label: "", detail: "" }}
              onChange={(next) => setField("achievements", next)}
              canEdit={canEdit}
              fields={[
                { key: "metric", label: "Metric" },
                { key: "label", label: "Label" },
                { key: "detail", label: "Detail", full: true },
              ]}
            />
            <ListItemEditor
              title="Leadership Team"
              items={Array.isArray(content.leadership) ? content.leadership : []}
              emptyItem={{ name: "", role: "", initials: "", bio: "" }}
              onChange={(next) => setField("leadership", next)}
              canEdit={canEdit}
              fields={[
                { key: "name", label: "Full Name" },
                { key: "role", label: "Role / Title" },
                { key: "initials", label: "Initials (e.g. AM)" },
                { key: "bio", label: "Short Bio", multiline: true, full: true },
              ]}
            />
            <ListItemEditor
              title="Company Journey Timeline"
              items={Array.isArray(content.journey) ? content.journey : []}
              emptyItem={{ year: "", title: "", description: "" }}
              onChange={(next) => setField("journey", next)}
              canEdit={canEdit}
              fields={[
                { key: "year", label: "Year" },
                { key: "title", label: "Milestone Title" },
                { key: "description", label: "Description", multiline: true, full: true },
              ]}
            />
          </div>
        )}

        {/* CONTACT US */}
        {selectedKey === "page_contact" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <CmsField label="Eyebrow Badge" id="ct-eye">
              <input id="ct-eye" disabled={!canEdit} value={content.eyebrow || ""} onChange={(e) => setField("eyebrow", e.target.value)} className={CMS_INPUT_CLASS} />
            </CmsField>
            <CmsField label="Hero Banner URL" id="ct-banner">
              <input id="ct-banner" disabled={!canEdit} value={content.heroBannerUrl || ""} onChange={(e) => setField("heroBannerUrl", e.target.value)} className={CMS_INPUT_CLASS} />
            </CmsField>
            <div className="sm:col-span-2">
              <CmsField label="Headline" id="ct-head">
                <input id="ct-head" disabled={!canEdit} value={content.headline || ""} onChange={(e) => setField("headline", e.target.value)} className={CMS_INPUT_CLASS} />
              </CmsField>
            </div>
            <div className="sm:col-span-2">
              <CmsField label="Subheadline" id="ct-sub">
                <textarea id="ct-sub" rows={2} disabled={!canEdit} value={content.subheadline || ""} onChange={(e) => setField("subheadline", e.target.value)} className={CMS_INPUT_CLASS} />
              </CmsField>
            </div>
            <CmsField label="Support Email" id="ct-email">
              <input id="ct-email" disabled={!canEdit} value={content.email || ""} onChange={(e) => setField("email", e.target.value)} className={CMS_INPUT_CLASS} />
            </CmsField>
            <CmsField label="Partnerships Email" id="ct-pemail">
              <input id="ct-pemail" disabled={!canEdit} value={content.partnershipsEmail || ""} onChange={(e) => setField("partnershipsEmail", e.target.value)} className={CMS_INPUT_CLASS} />
            </CmsField>
            <CmsField label="Phone" id="ct-phone">
              <input id="ct-phone" disabled={!canEdit} value={content.phone || ""} onChange={(e) => setField("phone", e.target.value)} className={CMS_INPUT_CLASS} />
            </CmsField>
            <CmsField label="Support Hours" id="ct-hours">
              <input id="ct-hours" disabled={!canEdit} value={content.supportHours || ""} onChange={(e) => setField("supportHours", e.target.value)} className={CMS_INPUT_CLASS} />
            </CmsField>
            <div className="sm:col-span-2">
              <CmsField label="Business Address (one line per row)" id="ct-addr">
                <textarea
                  id="ct-addr"
                  rows={3}
                  disabled={!canEdit}
                  value={arrayToLines(content.addressLines)}
                  onChange={(e) => setField("addressLines", linesToArray(e.target.value))}
                  className={CMS_INPUT_CLASS}
                />
              </CmsField>
            </div>
            <div className="sm:col-span-2">
              <CmsField label="Priority Support Note" id="ct-note">
                <input id="ct-note" disabled={!canEdit} value={content.emergencySupport || ""} onChange={(e) => setField("emergencySupport", e.target.value)} className={CMS_INPUT_CLASS} />
              </CmsField>
            </div>
          </div>
        )}

        {/* LEGAL PAGE */}
        {selectedKey === "page_legal" && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <CmsField label="Headline" id="lg-head">
                <input id="lg-head" disabled={!canEdit} value={content.headline || ""} onChange={(e) => setField("headline", e.target.value)} className={CMS_INPUT_CLASS} />
              </CmsField>
              <CmsField label="Last Updated Date" id="lg-upd">
                <input id="lg-upd" disabled={!canEdit} value={content.lastUpdated || ""} onChange={(e) => setField("lastUpdated", e.target.value)} className={CMS_INPUT_CLASS} />
              </CmsField>
            </div>
            <CmsField
              label="Privacy Policy Content"
              id="lg-priv"
              hint="Use '## Heading' for section titles and '- ' for bullet lists (safely rendered without raw HTML)."
            >
              <textarea id="lg-priv" rows={10} disabled={!canEdit} value={content.privacyPolicy || ""} onChange={(e) => setField("privacyPolicy", e.target.value)} className={`${CMS_INPUT_CLASS} font-mono text-xs`} />
            </CmsField>
            <CmsField
              label="Terms of Service Content"
              id="lg-terms"
              hint="Use '## Heading' for section titles and '- ' for bullet lists."
            >
              <textarea id="lg-terms" rows={10} disabled={!canEdit} value={content.termsOfService || ""} onChange={(e) => setField("termsOfService", e.target.value)} className={`${CMS_INPUT_CLASS} font-mono text-xs`} />
            </CmsField>
          </div>
        )}

        {/* HEADER-ONLY PAGES (Services, Blog, Careers, Partners, Testimonials, FAQs) */}
        {["page_services", "page_blog", "page_careers", "page_partners", "page_testimonials", "page_faqs"].includes(
          selectedKey
        ) && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <CmsField label="Eyebrow Badge" id="gen-eye">
                <input id="gen-eye" disabled={!canEdit} value={content.eyebrow || ""} onChange={(e) => setField("eyebrow", e.target.value)} className={CMS_INPUT_CLASS} />
              </CmsField>
              <CmsField label="Hero Banner Image URL" id="gen-banner">
                <input id="gen-banner" disabled={!canEdit} value={content.heroBannerUrl || ""} onChange={(e) => setField("heroBannerUrl", e.target.value)} className={CMS_INPUT_CLASS} />
              </CmsField>
              <div className="sm:col-span-2">
                <CmsField label="Page Headline" id="gen-head">
                  <input id="gen-head" disabled={!canEdit} value={content.headline || ""} onChange={(e) => setField("headline", e.target.value)} className={CMS_INPUT_CLASS} />
                </CmsField>
              </div>
              <div className="sm:col-span-2">
                <CmsField label="Page Subheadline" id="gen-sub">
                  <textarea id="gen-sub" rows={2} disabled={!canEdit} value={content.subheadline || ""} onChange={(e) => setField("subheadline", e.target.value)} className={CMS_INPUT_CLASS} />
                </CmsField>
              </div>
            </div>

            {selectedKey === "page_services" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <CmsField label="Bottom CTA Title" id="svc-ctat">
                  <input id="svc-ctat" disabled={!canEdit} value={content.ctaTitle || ""} onChange={(e) => setField("ctaTitle", e.target.value)} className={CMS_INPUT_CLASS} />
                </CmsField>
                <CmsField label="Bottom CTA Description" id="svc-ctad">
                  <input id="svc-ctad" disabled={!canEdit} value={content.ctaDescription || ""} onChange={(e) => setField("ctaDescription", e.target.value)} className={CMS_INPUT_CLASS} />
                </CmsField>
              </div>
            )}

            {selectedKey === "page_partners" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <CmsField label="Partner CTA Headline" id="pt-ctah">
                  <input id="pt-ctah" disabled={!canEdit} value={content.ctaHeadline || ""} onChange={(e) => setField("ctaHeadline", e.target.value)} className={CMS_INPUT_CLASS} />
                </CmsField>
                <CmsField label="Partner CTA Description" id="pt-ctad">
                  <input id="pt-ctad" disabled={!canEdit} value={content.ctaDescription || ""} onChange={(e) => setField("ctaDescription", e.target.value)} className={CMS_INPUT_CLASS} />
                </CmsField>
              </div>
            )}

            {selectedKey === "page_careers" && (
              <ListItemEditor
                title="Perks & Benefits Cards"
                items={Array.isArray(content.benefits) ? content.benefits : []}
                emptyItem={{ title: "", description: "" }}
                onChange={(next) => setField("benefits", next)}
                canEdit={canEdit}
                fields={[
                  { key: "title", label: "Benefit Title", full: true },
                  { key: "description", label: "Description", multiline: true, full: true },
                ]}
              />
            )}

            <p className="rounded-xl bg-[#f5f1ff] px-4 py-2.5 text-xs text-[#4b29d6]">
              Manage individual items (articles, jobs, services, partners, testimonials, or FAQs) from their dedicated tabs in the CMS bar above.
            </p>
          </div>
        )}

        {!canEdit && (
          <p className="rounded-xl bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800">
            You have read-only access to website pages. Contact a Super Admin to request the <code>cms:pages</code> permission.
          </p>
        )}

        <div className="flex items-center justify-between border-t border-[#ececf1] pt-4">
          <span className={CMS_LABEL_CLASS}>Key: {selectedKey}</span>
          {canEdit && (
            <button type="submit" disabled={saving} className="btn-m3-primary px-6 py-2 text-xs font-semibold">
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              {saving ? "Publishing..." : "Save & Publish Changes"}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
