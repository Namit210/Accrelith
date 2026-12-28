"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Edit2,
  ExternalLink,
  Plus,
  Star,
  Trash2,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/context/ToastContext";
import { formatCmsDate, formatLabel, isSafeMediaUrl } from "@/lib/cms";
import {
  CMS_INPUT_CLASS,
  CmsDialog,
  CmsEmptyState,
  CmsField,
  arrayToCsv,
  arrayToLines,
  csvToArray,
  linesToArray,
} from "@/components/cms/CmsPrimitives";

function ActionCell({ onEdit, onDelete, confirmId, itemId, setConfirmId, canEdit, viewHref }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {viewHref && (
        <Link href={viewHref} target="_blank" rel="noopener noreferrer" className="btn-m3-outlined px-2.5 py-1 text-[11px]">
          View
        </Link>
      )}
      {canEdit && (
        <>
          <button type="button" onClick={onEdit} className="btn-m3-tonal inline-flex items-center gap-1 px-2.5 py-1 text-[11px]">
            <Edit2 className="h-3 w-3" aria-hidden="true" /> Edit
          </button>
          {confirmId === itemId ? (
            <>
              <button type="button" onClick={onDelete} className="rounded-full bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white">
                Confirm
              </button>
              <button type="button" onClick={() => setConfirmId(null)} className="btn-m3-outlined px-2.5 py-1 text-[11px]">
                Cancel
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setConfirmId(itemId)} className="rounded-full px-2 py-1 text-[11px] font-medium text-rose-600 hover:bg-rose-50">
              Delete
            </button>
          )}
        </>
      )}
    </div>
  );
}

// ========================= 1. SERVICES & PRICING =========================
export function ServicesManager({ canEdit, onUpdated }) {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmId, setConfirmId] = useState(null);
  const [saving, setSaving] = useState(false);

  const emptyForm = {
    name: "",
    category: "service",
    tagline: "",
    description: "",
    featuresText: "",
    pricingLabel: "Custom Pricing",
    priceAmount: "",
    billingPeriod: "",
    ctaText: "Learn More",
    ctaUrl: "/contact",
    mediaUrl: "",
    iconName: "Layers",
    isFeatured: false,
    isPublished: true,
    sortOrder: 0,
  };
  const [form, setForm] = useState(emptyForm);
  const [reloadTick, setReloadTick] = useState(0);
  const load = () => setReloadTick((t) => t + 1);

  useEffect(() => {
    let active = true;
    apiFetch("/admin/cms/services")
      .then((res) => { if (active) setItems(res.services || []); })
      .catch((err) => { if (active) toast.error(err.message || "Failed to load services"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reloadTick, toast]);

  function openNew() {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  }

  function openEdit(item) {
    setEditing(item);
    setForm({
      name: item.name || "",
      category: item.category || "service",
      tagline: item.tagline || "",
      description: item.description || "",
      featuresText: arrayToLines(item.features),
      pricingLabel: item.pricingLabel || "",
      priceAmount: item.priceAmount ?? "",
      billingPeriod: item.billingPeriod || "",
      ctaText: item.ctaText || "Learn More",
      ctaUrl: item.ctaUrl || "/contact",
      mediaUrl: item.mediaUrl || "",
      iconName: item.iconName || "Layers",
      isFeatured: Boolean(item.isFeatured),
      isPublished: item.isPublished !== false,
      sortOrder: item.sortOrder || 0,
    });
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    const payload = {
      name: form.name,
      category: form.category,
      tagline: form.tagline,
      description: form.description,
      features: linesToArray(form.featuresText),
      pricingLabel: form.pricingLabel,
      priceAmount: form.priceAmount === "" ? null : Number(form.priceAmount),
      billingPeriod: form.billingPeriod,
      ctaText: form.ctaText,
      ctaUrl: form.ctaUrl,
      mediaUrl: form.mediaUrl,
      iconName: form.iconName,
      isFeatured: form.isFeatured,
      isPublished: form.isPublished,
      sortOrder: Number(form.sortOrder) || 0,
    };
    try {
      if (editing) {
        await apiFetch(`/admin/cms/services/${editing._id}`, { method: "PATCH", body: JSON.stringify(payload) });
        toast.success("Service updated.");
      } else {
        await apiFetch("/admin/cms/services", { method: "POST", body: JSON.stringify(payload) });
        toast.success("Service created.");
      }
      setModalOpen(false);
      await load();
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Failed to save service");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    try {
      await apiFetch(`/admin/cms/services/${id}`, { method: "DELETE" });
      setConfirmId(null);
      toast.success("Service deleted.");
      await load();
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Failed to delete service");
    }
  }

  return (
    <div className="space-y-4">
      <div className="m3-card flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <h2 className="text-base font-semibold text-[#141416]">Services, Products &amp; Pricing ({items.length})</h2>
          <p className="text-xs text-[#6d6f78]">Changes reflect immediately on the Home &amp; Services pages.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/services" target="_blank" className="btn-m3-outlined px-3.5 py-2 text-xs">
            View Live <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          {canEdit && (
            <button type="button" onClick={openNew} className="btn-m3-primary px-4 py-2 text-xs font-semibold">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add Offering
            </button>
          )}
        </div>
      </div>

      {loading ? <p className="text-sm text-[#6d6f78]">Loading...</p> : items.length === 0 ? (
        <CmsEmptyState message="No services or products yet." actionLabel={canEdit ? "Add First Offering" : undefined} onAction={openNew} />
      ) : (
        <div className="m3-card p-5">
          <div className="dash-table-wrap">
            <table className="dash-table">
              <thead>
                <tr className="border-b border-[#ececf1] text-[11px] font-semibold uppercase tracking-wider text-[#6d6f78]">
                  <th className="py-2.5 pr-4">Offering</th>
                  <th className="py-2.5 pr-4">Category</th>
                  <th className="py-2.5 pr-4">Pricing</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item._id} className="border-b border-[#f2f2f6] last:border-b-0">
                    <th scope="row" className="py-3 pr-4 font-normal">
                      <p className="font-semibold text-[#141416]">{item.name}</p>
                      <p className="text-xs text-[#6d6f78]">{item.tagline}</p>
                    </th>
                    <td data-label="Category" className="py-3 pr-4 text-xs">{formatLabel(item.category)}</td>
                    <td data-label="Pricing" className="py-3 pr-4 text-xs font-semibold text-[#146c43]">{item.pricingLabel}</td>
                    <td data-label="Status" className="py-3 pr-4">
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${item.isPublished ? "bg-[#e6f4ea] text-[#137333]" : "bg-[#f3f4f6] text-[#4b5563]"}`}>
                        {item.isPublished ? "Published" : "Hidden"}
                      </span>
                    </td>
                    <td data-label="Actions" className="py-3">
                      <ActionCell onEdit={() => openEdit(item)} onDelete={() => handleDelete(item._id)} confirmId={confirmId} itemId={item._id} setConfirmId={setConfirmId} canEdit={canEdit} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <CmsDialog open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Edit Service / Product" : "New Service / Product"}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <CmsField label="Name" id="sv-name" required>
              <input id="sv-name" required value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} className={CMS_INPUT_CLASS} />
            </CmsField>
            <CmsField label="Category" id="sv-cat">
              <select id="sv-cat" value={form.category} onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))} className={CMS_INPUT_CLASS}>
                <option value="service">Service</option>
                <option value="product">Product</option>
                <option value="solution">Solution</option>
              </select>
            </CmsField>
          </div>
          <CmsField label="Tagline" id="sv-tag">
            <input id="sv-tag" value={form.tagline} onChange={(e) => setForm((p) => ({ ...p, tagline: e.target.value }))} className={CMS_INPUT_CLASS} />
          </CmsField>
          <CmsField label="Description" id="sv-desc" required>
            <textarea id="sv-desc" required rows={3} value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} className={CMS_INPUT_CLASS} />
          </CmsField>
          <CmsField label="Features (one per line)" id="sv-feat">
            <textarea id="sv-feat" rows={4} value={form.featuresText} onChange={(e) => setForm((p) => ({ ...p, featuresText: e.target.value }))} className={CMS_INPUT_CLASS} />
          </CmsField>
          <div className="grid gap-3 sm:grid-cols-3">
            <CmsField label="Pricing Label" id="sv-pl">
              <input id="sv-pl" value={form.pricingLabel} onChange={(e) => setForm((p) => ({ ...p, pricingLabel: e.target.value }))} className={CMS_INPUT_CLASS} />
            </CmsField>
            <CmsField label="Numeric Price (opt)" id="sv-pa">
              <input id="sv-pa" type="number" step="any" min="0" value={form.priceAmount} onChange={(e) => setForm((p) => ({ ...p, priceAmount: e.target.value }))} className={CMS_INPUT_CLASS} />
            </CmsField>
            <CmsField label="Sort Order" id="sv-so">
              <input id="sv-so" type="number" min="0" value={form.sortOrder} onChange={(e) => setForm((p) => ({ ...p, sortOrder: e.target.value }))} className={CMS_INPUT_CLASS} />
            </CmsField>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <CmsField label="CTA Button Text" id="sv-ctat">
              <input id="sv-ctat" value={form.ctaText} onChange={(e) => setForm((p) => ({ ...p, ctaText: e.target.value }))} className={CMS_INPUT_CLASS} />
            </CmsField>
            <CmsField label="CTA URL" id="sv-ctau">
              <input id="sv-ctau" value={form.ctaUrl} onChange={(e) => setForm((p) => ({ ...p, ctaUrl: e.target.value }))} className={CMS_INPUT_CLASS} />
            </CmsField>
            <CmsField label="Image URL (opt)" id="sv-img">
              <input id="sv-img" value={form.mediaUrl} onChange={(e) => setForm((p) => ({ ...p, mediaUrl: e.target.value }))} className={CMS_INPUT_CLASS} />
            </CmsField>
          </div>
          <div className="flex flex-wrap gap-5">
            <label className="inline-flex items-center gap-2 text-xs font-semibold">
              <input type="checkbox" checked={form.isPublished} onChange={(e) => setForm((p) => ({ ...p, isPublished: e.target.checked }))} className="h-4 w-4 accent-[#5e3bee]" />
              Published Live
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold">
              <input type="checkbox" checked={form.isFeatured} onChange={(e) => setForm((p) => ({ ...p, isFeatured: e.target.checked }))} className="h-4 w-4 accent-[#5e3bee]" />
              Featured on Home
            </label>
          </div>
          <div className="flex justify-end gap-2 border-t border-[#ececf1] pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-m3-outlined px-4 py-2 text-xs">Cancel</button>
            <button type="submit" disabled={saving} className="btn-m3-primary px-5 py-2 text-xs font-semibold">{saving ? "Saving..." : "Save Offering"}</button>
          </div>
        </form>
      </CmsDialog>
    </div>
  );
}

// ========================= 2. BLOG & ANNOUNCEMENTS =========================
export function BlogManager({ canEdit, onUpdated }) {
  const toast = useToast();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmId, setConfirmId] = useState(null);
  const [saving, setSaving] = useState(false);

  const emptyForm = {
    title: "",
    slug: "",
    excerpt: "",
    content: "",
    category: "article",
    authorName: "Accrelith Research Team",
    authorRole: "Editorial",
    coverImageUrl: "",
    videoUrl: "",
    tagsText: "",
    readTimeMinutes: 4,
    isFeatured: false,
    status: "published",
  };
  const [form, setForm] = useState(emptyForm);
  const [reloadTick, setReloadTick] = useState(0);
  const load = () => setReloadTick((t) => t + 1);

  useEffect(() => {
    let active = true;
    apiFetch("/admin/cms/blog")
      .then((res) => { if (active) setPosts(res.posts || []); })
      .catch((err) => { if (active) toast.error(err.message || "Failed to load articles"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reloadTick, toast]);

  function openNew() {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  }

  function openEdit(post) {
    setEditing(post);
    setForm({
      title: post.title || "",
      slug: post.slug || "",
      excerpt: post.excerpt || "",
      content: post.content || "",
      category: post.category || "article",
      authorName: post.authorName || "",
      authorRole: post.authorRole || "",
      coverImageUrl: post.coverImageUrl || "",
      videoUrl: post.videoUrl || "",
      tagsText: arrayToCsv(post.tags),
      readTimeMinutes: post.readTimeMinutes || 4,
      isFeatured: Boolean(post.isFeatured),
      status: post.status || "draft",
    });
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    const payload = {
      title: form.title,
      ...(form.slug.trim() ? { slug: form.slug.trim() } : {}),
      excerpt: form.excerpt,
      content: form.content,
      category: form.category,
      authorName: form.authorName,
      authorRole: form.authorRole,
      coverImageUrl: form.coverImageUrl,
      videoUrl: form.videoUrl,
      tags: csvToArray(form.tagsText),
      readTimeMinutes: Number(form.readTimeMinutes) || 4,
      isFeatured: form.isFeatured,
      status: form.status,
    };
    try {
      if (editing) {
        await apiFetch(`/admin/cms/blog/${editing._id}`, { method: "PATCH", body: JSON.stringify(payload) });
        toast.success("Article updated.");
      } else {
        await apiFetch("/admin/cms/blog", { method: "POST", body: JSON.stringify(payload) });
        toast.success("Article created.");
      }
      setModalOpen(false);
      await load();
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Failed to save article");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    try {
      await apiFetch(`/admin/cms/blog/${id}`, { method: "DELETE" });
      setConfirmId(null);
      toast.success("Article deleted.");
      await load();
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Failed to delete article");
    }
  }

  return (
    <div className="space-y-4">
      <div className="m3-card flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <h2 className="text-base font-semibold text-[#141416]">Blog Articles &amp; Announcements ({posts.length})</h2>
          <p className="text-xs text-[#6d6f78]">Publish insights, industry updates, guides, and company news.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/blog" target="_blank" className="btn-m3-outlined px-3.5 py-2 text-xs">
            View Live <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          {canEdit && (
            <button type="button" onClick={openNew} className="btn-m3-primary px-4 py-2 text-xs font-semibold">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" /> New Article
            </button>
          )}
        </div>
      </div>

      {loading ? <p className="text-sm text-[#6d6f78]">Loading...</p> : posts.length === 0 ? (
        <CmsEmptyState message="No articles published yet." actionLabel={canEdit ? "Write First Article" : undefined} onAction={openNew} />
      ) : (
        <div className="m3-card p-5">
          <div className="dash-table-wrap">
            <table className="dash-table">
              <thead>
                <tr className="border-b border-[#ececf1] text-[11px] font-semibold uppercase tracking-wider text-[#6d6f78]">
                  <th className="py-2.5 pr-4">Title</th>
                  <th className="py-2.5 pr-4">Category</th>
                  <th className="py-2.5 pr-4">Author</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody>
                {posts.map((post) => (
                  <tr key={post._id} className="border-b border-[#f2f2f6] last:border-b-0">
                    <th scope="row" className="py-3 pr-4 font-normal">
                      <p className="font-semibold text-[#141416]">{post.title}</p>
                      <p className="font-mono text-[10px] text-[#757882]">/blog/{post.slug}</p>
                    </th>
                    <td data-label="Category" className="py-3 pr-4 text-xs">{formatLabel(post.category)}</td>
                    <td data-label="Author" className="py-3 pr-4 text-xs">{post.authorName}</td>
                    <td data-label="Status" className="py-3 pr-4">
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                        post.status === "published" ? "bg-[#e6f4ea] text-[#137333]" : post.status === "draft" ? "bg-amber-50 text-amber-800" : "bg-gray-100 text-gray-600"
                      }`}>
                        {post.status}
                      </span>
                    </td>
                    <td data-label="Actions" className="py-3">
                      <ActionCell
                        viewHref={post.status === "published" ? `/blog/${post.slug}` : undefined}
                        onEdit={() => openEdit(post)}
                        onDelete={() => handleDelete(post._id)}
                        confirmId={confirmId}
                        itemId={post._id}
                        setConfirmId={setConfirmId}
                        canEdit={canEdit}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <CmsDialog open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Edit Article" : "New Article / Announcement"} width="780px">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <CmsField label="Title" id="bl-title" required>
                <input id="bl-title" required minLength={4} value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} className={CMS_INPUT_CLASS} />
              </CmsField>
            </div>
            <CmsField label="Status" id="bl-status">
              <select id="bl-status" value={form.status} onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))} className={CMS_INPUT_CLASS}>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </CmsField>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <CmsField label="Category" id="bl-cat">
              <select id="bl-cat" value={form.category} onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))} className={CMS_INPUT_CLASS}>
                <option value="article">Article</option>
                <option value="industry_update">Industry Update</option>
                <option value="announcement">Company Announcement</option>
                <option value="guide">Guide</option>
              </select>
            </CmsField>
            <CmsField label="Author Name" id="bl-an">
              <input id="bl-an" value={form.authorName} onChange={(e) => setForm((p) => ({ ...p, authorName: e.target.value }))} className={CMS_INPUT_CLASS} />
            </CmsField>
            <CmsField label="Read Time (min)" id="bl-rt">
              <input id="bl-rt" type="number" min="1" max="120" value={form.readTimeMinutes} onChange={(e) => setForm((p) => ({ ...p, readTimeMinutes: e.target.value }))} className={CMS_INPUT_CLASS} />
            </CmsField>
          </div>
          <CmsField label="Excerpt / Summary" id="bl-exc" required>
            <textarea id="bl-exc" required minLength={10} rows={2} value={form.excerpt} onChange={(e) => setForm((p) => ({ ...p, excerpt: e.target.value }))} className={CMS_INPUT_CLASS} />
          </CmsField>
          <CmsField label="Article Body" id="bl-body" required hint="Use '## Heading', '- bullet item', and '**bold**' (rendered safely without raw HTML).">
            <textarea id="bl-body" required minLength={20} rows={8} value={form.content} onChange={(e) => setForm((p) => ({ ...p, content: e.target.value }))} className={`${CMS_INPUT_CLASS} font-mono text-xs`} />
          </CmsField>
          <div className="grid gap-3 sm:grid-cols-3">
            <CmsField label="Cover Image URL" id="bl-img">
              <input id="bl-img" value={form.coverImageUrl} onChange={(e) => setForm((p) => ({ ...p, coverImageUrl: e.target.value }))} className={CMS_INPUT_CLASS} />
            </CmsField>
            <CmsField label="Video URL (.mp4/.webm)" id="bl-vid">
              <input id="bl-vid" value={form.videoUrl} onChange={(e) => setForm((p) => ({ ...p, videoUrl: e.target.value }))} className={CMS_INPUT_CLASS} />
            </CmsField>
            <CmsField label="Tags (comma-separated)" id="bl-tags">
              <input id="bl-tags" placeholder="CRE, Yield, Update" value={form.tagsText} onChange={(e) => setForm((p) => ({ ...p, tagsText: e.target.value }))} className={CMS_INPUT_CLASS} />
            </CmsField>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold">
            <input type="checkbox" checked={form.isFeatured} onChange={(e) => setForm((p) => ({ ...p, isFeatured: e.target.checked }))} className="h-4 w-4 accent-[#5e3bee]" />
            Featured Article
          </label>
          <div className="flex justify-end gap-2 border-t border-[#ececf1] pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-m3-outlined px-4 py-2 text-xs">Cancel</button>
            <button type="submit" disabled={saving} className="btn-m3-primary px-5 py-2 text-xs font-semibold">{saving ? "Saving..." : "Save Article"}</button>
          </div>
        </form>
      </CmsDialog>
    </div>
  );
}

// ========================= 3. CAREERS & JOB APPLICATIONS =========================
export function CareersManager({ canEditJobs, canManageApps, onUpdated }) {
  const toast = useToast();
  const [subView, setSubView] = useState("jobs");
  const [jobs, setJobs] = useState([]);
  const [apps, setApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmId, setConfirmId] = useState(null);
  const [selectedApp, setSelectedApp] = useState(null);
  const [saving, setSaving] = useState(false);

  const emptyJob = {
    title: "",
    department: "",
    location: "",
    workMode: "hybrid",
    employmentType: "full_time",
    experienceLevel: "Mid-Level",
    compensation: "",
    summary: "",
    responsibilitiesText: "",
    requirementsText: "",
    status: "open",
    isFeatured: false,
  };
  const [form, setForm] = useState(emptyJob);
  const [reloadTick, setReloadTick] = useState(0);
  const load = () => setReloadTick((t) => t + 1);

  useEffect(() => {
    let active = true;
    const promises = [apiFetch("/admin/cms/careers")];
    if (canManageApps || canEditJobs) {
      promises.push(apiFetch("/admin/cms/applications").catch(() => ({ applications: [] })));
    }
    Promise.all(promises)
      .then(([jobsRes, appsRes]) => {
        if (!active) return;
        setJobs(jobsRes.careers || []);
        setApps(appsRes?.applications || []);
      })
      .catch((err) => {
        if (active) toast.error(err.message || "Failed to load careers data");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [reloadTick, canManageApps, canEditJobs, toast]);

  function openNewJob() {
    setEditing(null);
    setForm(emptyJob);
    setModalOpen(true);
  }

  function openEditJob(job) {
    setEditing(job);
    setForm({
      title: job.title || "",
      department: job.department || "",
      location: job.location || "",
      workMode: job.workMode || "hybrid",
      employmentType: job.employmentType || "full_time",
      experienceLevel: job.experienceLevel || "",
      compensation: job.compensation || "",
      summary: job.summary || "",
      responsibilitiesText: arrayToLines(job.responsibilities),
      requirementsText: arrayToLines(job.requirements),
      status: job.status || "open",
      isFeatured: Boolean(job.isFeatured),
    });
    setModalOpen(true);
  }

  async function handleSaveJob(e) {
    e.preventDefault();
    setSaving(true);
    const payload = {
      title: form.title,
      department: form.department,
      location: form.location,
      workMode: form.workMode,
      employmentType: form.employmentType,
      experienceLevel: form.experienceLevel,
      compensation: form.compensation,
      summary: form.summary,
      responsibilities: linesToArray(form.responsibilitiesText),
      requirements: linesToArray(form.requirementsText),
      status: form.status,
      isFeatured: form.isFeatured,
    };
    try {
      if (editing) {
        await apiFetch(`/admin/cms/careers/${editing._id}`, { method: "PATCH", body: JSON.stringify(payload) });
        toast.success("Job opening updated.");
      } else {
        await apiFetch("/admin/cms/careers", { method: "POST", body: JSON.stringify(payload) });
        toast.success("Job opening created.");
      }
      setModalOpen(false);
      await load();
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Failed to save job opening");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteJob(id) {
    try {
      await apiFetch(`/admin/cms/careers/${id}`, { method: "DELETE" });
      setConfirmId(null);
      toast.success("Job opening deleted.");
      await load();
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Failed to delete job");
    }
  }

  async function handleAppUpdate(id, updates) {
    try {
      await apiFetch(`/admin/cms/applications/${id}`, {
        method: "PATCH",
        body: JSON.stringify(updates),
      });
      toast.success("Application updated.");
      await load();
      if (selectedApp?._id === id) {
        setSelectedApp((prev) => ({ ...prev, ...updates }));
      }
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Failed to update application");
    }
  }

  async function handleDeleteApp(id) {
    try {
      await apiFetch(`/admin/cms/applications/${id}`, { method: "DELETE" });
      toast.success("Application deleted.");
      setSelectedApp(null);
      await load();
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Failed to delete application");
    }
  }

  return (
    <div className="space-y-4">
      <div className="m3-card flex flex-wrap items-center justify-between gap-3 p-5">
        <div className="inline-flex rounded-full bg-[#f5f1ff] p-1">
          <button type="button" onClick={() => setSubView("jobs")} className={`rounded-full px-4 py-1.5 text-xs font-semibold ${subView === "jobs" ? "bg-[#5e3bee] text-white" : "text-[#4b4e57]"}`}>
            Job Openings ({jobs.length})
          </button>
          <button type="button" onClick={() => setSubView("apps")} className={`rounded-full px-4 py-1.5 text-xs font-semibold ${subView === "apps" ? "bg-[#5e3bee] text-white" : "text-[#4b4e57]"}`}>
            Applications ({apps.length})
          </button>
        </div>
        <div className="flex gap-2">
          <Link href="/careers" target="_blank" className="btn-m3-outlined px-3.5 py-2 text-xs">
            View Live <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          {subView === "jobs" && canEditJobs && (
            <button type="button" onClick={openNewJob} className="btn-m3-primary px-4 py-2 text-xs font-semibold">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" /> New Opening
            </button>
          )}
        </div>
      </div>

      {loading ? <p className="text-sm text-[#6d6f78]">Loading...</p> : subView === "jobs" ? (
        jobs.length === 0 ? (
          <CmsEmptyState message="No career openings yet." actionLabel={canEditJobs ? "Post First Role" : undefined} onAction={openNewJob} />
        ) : (
          <div className="m3-card p-5">
            <div className="dash-table-wrap">
              <table className="dash-table">
                <thead>
                  <tr className="border-b border-[#ececf1] text-[11px] font-semibold uppercase tracking-wider text-[#6d6f78]">
                    <th className="py-2.5 pr-4">Role</th>
                    <th className="py-2.5 pr-4">Type</th>
                    <th className="py-2.5 pr-4">Applicants</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {jobs.map((job) => (
                    <tr key={job._id} className="border-b border-[#f2f2f6] last:border-b-0">
                      <th scope="row" className="py-3 pr-4 font-normal">
                        <p className="font-semibold text-[#141416]">{job.title}</p>
                        <p className="text-xs text-[#6d6f78]">{job.department} · {job.location}</p>
                      </th>
                      <td data-label="Type" className="py-3 pr-4 text-xs">{formatLabel(job.employmentType)}</td>
                      <td data-label="Applicants" className="py-3 pr-4 text-xs font-semibold">{job.applicationCount || 0}</td>
                      <td data-label="Status" className="py-3 pr-4">
                        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${job.status === "open" ? "bg-[#e6f4ea] text-[#137333]" : "bg-gray-100 text-gray-600"}`}>
                          {job.status}
                        </span>
                      </td>
                      <td data-label="Actions" className="py-3">
                        <ActionCell onEdit={() => openEditJob(job)} onDelete={() => handleDeleteJob(job._id)} confirmId={confirmId} itemId={job._id} setConfirmId={setConfirmId} canEdit={canEditJobs} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : apps.length === 0 ? (
        <CmsEmptyState message="No job applications received yet. Applications submitted on the Careers page appear here." />
      ) : (
        <div className="m3-card p-5">
          <div className="dash-table-wrap">
            <table className="dash-table">
              <thead>
                <tr className="border-b border-[#ececf1] text-[11px] font-semibold uppercase tracking-wider text-[#6d6f78]">
                  <th className="py-2.5 pr-4">Applicant</th>
                  <th className="py-2.5 pr-4">Position</th>
                  <th className="py-2.5 pr-4">Submitted</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody>
                {apps.map((app) => (
                  <tr key={app._id} className="border-b border-[#f2f2f6] last:border-b-0">
                    <th scope="row" className="py-3 pr-4 font-normal">
                      <p className="font-semibold text-[#141416]">{app.applicantName}</p>
                      <p className="text-xs text-[#6d6f78]">{app.email}</p>
                    </th>
                    <td data-label="Position" className="py-3 pr-4 text-xs font-medium">{app.jobTitle}</td>
                    <td data-label="Submitted" className="py-3 pr-4 text-xs text-[#6d6f78]">{formatCmsDate(app.createdAt)}</td>
                    <td data-label="Status" className="py-3 pr-4">
                      {canManageApps ? (
                        <select
                          value={app.status}
                          aria-label={`Update status for ${app.applicantName}`}
                          onChange={(e) => handleAppUpdate(app._id, { status: e.target.value })}
                          className="rounded-full border border-[#d6d6e2] bg-white px-2.5 py-1 text-xs"
                        >
                          <option value="new">New</option>
                          <option value="reviewing">Reviewing</option>
                          <option value="shortlisted">Shortlisted</option>
                          <option value="interview">Interview</option>
                          <option value="offered">Offered</option>
                          <option value="rejected">Rejected</option>
                        </select>
                      ) : (
                        <span className="text-xs capitalize">{app.status}</span>
                      )}
                    </td>
                    <td data-label="Actions" className="py-3">
                      <button type="button" onClick={() => setSelectedApp(app)} className="btn-m3-tonal px-3 py-1 text-[11px] font-semibold">
                        View Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Job Create/Edit Dialog */}
      <CmsDialog open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Edit Career Opening" : "New Career Opening"}>
        <form onSubmit={handleSaveJob} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <CmsField label="Job Title" id="cr-title" required>
              <input id="cr-title" required value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} className={CMS_INPUT_CLASS} />
            </CmsField>
            <CmsField label="Department" id="cr-dept" required>
              <input id="cr-dept" required value={form.department} onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))} className={CMS_INPUT_CLASS} />
            </CmsField>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <CmsField label="Location" id="cr-loc" required>
              <input id="cr-loc" required value={form.location} onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))} className={CMS_INPUT_CLASS} />
            </CmsField>
            <CmsField label="Employment Type" id="cr-type">
              <select id="cr-type" value={form.employmentType} onChange={(e) => setForm((p) => ({ ...p, employmentType: e.target.value }))} className={CMS_INPUT_CLASS}>
                <option value="full_time">Full-Time</option>
                <option value="internship">Internship</option>
                <option value="part_time">Part-Time</option>
                <option value="contract">Contract</option>
              </select>
            </CmsField>
            <CmsField label="Work Mode" id="cr-wm">
              <select id="cr-wm" value={form.workMode} onChange={(e) => setForm((p) => ({ ...p, workMode: e.target.value }))} className={CMS_INPUT_CLASS}>
                <option value="hybrid">Hybrid</option>
                <option value="remote">Remote</option>
                <option value="onsite">Onsite</option>
              </select>
            </CmsField>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <CmsField label="Experience" id="cr-exp">
              <input id="cr-exp" value={form.experienceLevel} onChange={(e) => setForm((p) => ({ ...p, experienceLevel: e.target.value }))} className={CMS_INPUT_CLASS} />
            </CmsField>
            <CmsField label="Compensation" id="cr-comp">
              <input id="cr-comp" value={form.compensation} onChange={(e) => setForm((p) => ({ ...p, compensation: e.target.value }))} className={CMS_INPUT_CLASS} />
            </CmsField>
            <CmsField label="Status" id="cr-st">
              <select id="cr-st" value={form.status} onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))} className={CMS_INPUT_CLASS}>
                <option value="open">Open</option>
                <option value="paused">Paused</option>
                <option value="closed">Closed</option>
              </select>
            </CmsField>
          </div>
          <CmsField label="Role Summary" id="cr-sum" required>
            <textarea id="cr-sum" required rows={2} value={form.summary} onChange={(e) => setForm((p) => ({ ...p, summary: e.target.value }))} className={CMS_INPUT_CLASS} />
          </CmsField>
          <CmsField label="Responsibilities (one per line)" id="cr-resp">
            <textarea id="cr-resp" rows={3} value={form.responsibilitiesText} onChange={(e) => setForm((p) => ({ ...p, responsibilitiesText: e.target.value }))} className={CMS_INPUT_CLASS} />
          </CmsField>
          <CmsField label="Requirements (one per line)" id="cr-req">
            <textarea id="cr-req" rows={3} value={form.requirementsText} onChange={(e) => setForm((p) => ({ ...p, requirementsText: e.target.value }))} className={CMS_INPUT_CLASS} />
          </CmsField>
          <div className="flex justify-end gap-2 border-t border-[#ececf1] pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-m3-outlined px-4 py-2 text-xs">Cancel</button>
            <button type="submit" disabled={saving} className="btn-m3-primary px-5 py-2 text-xs font-semibold">{saving ? "Saving..." : "Save Opening"}</button>
          </div>
        </form>
      </CmsDialog>

      {/* Application Detail Dialog */}
      <CmsDialog open={Boolean(selectedApp)} onClose={() => setSelectedApp(null)} title={selectedApp?.applicantName || "Application"} subtitle={selectedApp?.jobTitle}>
        {selectedApp && (
          <div className="space-y-4 text-sm">
            <div className="grid gap-3 rounded-2xl bg-[#faf9fd] p-4 sm:grid-cols-2">
              <div><p className="text-[11px] text-[#6d6f78]">Email</p><p className="font-medium">{selectedApp.email}</p></div>
              <div><p className="text-[11px] text-[#6d6f78]">Phone</p><p className="font-medium">{selectedApp.phone || "—"}</p></div>
              <div><p className="text-[11px] text-[#6d6f78]">Location</p><p className="font-medium">{selectedApp.location || "—"}</p></div>
              <div><p className="text-[11px] text-[#6d6f78]">Experience</p><p className="font-medium">{selectedApp.yearsExperience || "—"}</p></div>
            </div>
            <div className="flex flex-wrap gap-2">
              {selectedApp.resumeUrl && isSafeMediaUrl(selectedApp.resumeUrl) && (
                <a href={selectedApp.resumeUrl} target="_blank" rel="noopener noreferrer" className="btn-m3-tonal px-3.5 py-1.5 text-xs font-semibold">Open Resume ↗</a>
              )}
              {selectedApp.linkedinUrl && isSafeMediaUrl(selectedApp.linkedinUrl) && (
                <a href={selectedApp.linkedinUrl} target="_blank" rel="noopener noreferrer" className="btn-m3-outlined px-3.5 py-1.5 text-xs">LinkedIn ↗</a>
              )}
              {selectedApp.portfolioUrl && isSafeMediaUrl(selectedApp.portfolioUrl) && (
                <a href={selectedApp.portfolioUrl} target="_blank" rel="noopener noreferrer" className="btn-m3-outlined px-3.5 py-1.5 text-xs">Portfolio ↗</a>
              )}
            </div>
            <div>
              <p className="text-xs font-semibold text-[#343740]">Cover Note</p>
              <p className="mt-1 whitespace-pre-line rounded-xl border border-[#ececf1] bg-white p-3.5 text-xs leading-relaxed text-[#4b4e57]">
                {selectedApp.coverLetter}
              </p>
            </div>
            {canManageApps && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#ececf1] pt-4">
                <button type="button" onClick={() => handleDeleteApp(selectedApp._id)} className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50">
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete Application
                </button>
                <button type="button" onClick={() => setSelectedApp(null)} className="btn-m3-primary px-5 py-2 text-xs font-semibold">Done</button>
              </div>
            )}
          </div>
        )}
      </CmsDialog>
    </div>
  );
}

// ========================= 4. CONTACT INQUIRIES =========================
export function InquiriesManager({ canManage, onUpdated }) {
  const toast = useToast();
  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);
  const load = () => setReloadTick((t) => t + 1);

  useEffect(() => {
    let active = true;
    apiFetch("/admin/cms/inquiries")
      .then((res) => { if (active) setInquiries(res.inquiries || []); })
      .catch((err) => { if (active) toast.error(err.message || "Failed to load enquiries"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reloadTick, toast]);

  async function handleUpdate(id, updates) {
    try {
      await apiFetch(`/admin/cms/inquiries/${id}`, { method: "PATCH", body: JSON.stringify(updates) });
      toast.success("Enquiry updated.");
      await load();
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Failed to update enquiry");
    }
  }

  async function handleDelete(id) {
    try {
      await apiFetch(`/admin/cms/inquiries/${id}`, { method: "DELETE" });
      setSelected(null);
      toast.success("Enquiry deleted.");
      await load();
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Failed to delete enquiry");
    }
  }

  return (
    <div className="space-y-4">
      <div className="m3-card flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <h2 className="text-base font-semibold text-[#141416]">Contact Enquiries ({inquiries.length})</h2>
          <p className="text-xs text-[#6d6f78]">Messages submitted from the public Contact Us page.</p>
        </div>
        <Link href="/contact" target="_blank" className="btn-m3-outlined px-3.5 py-2 text-xs">
          View Contact Page <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {loading ? <p className="text-sm text-[#6d6f78]">Loading...</p> : inquiries.length === 0 ? (
        <CmsEmptyState message="No contact enquiries received yet." />
      ) : (
        <div className="m3-card p-5">
          <div className="dash-table-wrap">
            <table className="dash-table">
              <thead>
                <tr className="border-b border-[#ececf1] text-[11px] font-semibold uppercase tracking-wider text-[#6d6f78]">
                  <th className="py-2.5 pr-4">Sender</th>
                  <th className="py-2.5 pr-4">Subject</th>
                  <th className="py-2.5 pr-4">Topic</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody>
                {inquiries.map((inq) => (
                  <tr key={inq._id} className="border-b border-[#f2f2f6] last:border-b-0">
                    <th scope="row" className="py-3 pr-4 font-normal">
                      <p className="font-semibold text-[#141416]">{inq.name}</p>
                      <p className="text-xs text-[#6d6f78]">{inq.email}</p>
                    </th>
                    <td data-label="Subject" className="py-3 pr-4 text-xs font-medium">{inq.subject}</td>
                    <td data-label="Topic" className="py-3 pr-4 text-xs">{formatLabel(inq.category)}</td>
                    <td data-label="Status" className="py-3 pr-4">
                      {canManage ? (
                        <select value={inq.status} aria-label={`Status for ${inq.name}`} onChange={(e) => handleUpdate(inq._id, { status: e.target.value })} className="rounded-full border border-[#d6d6e2] bg-white px-2.5 py-1 text-xs">
                          <option value="new">New</option>
                          <option value="in_progress">In Progress</option>
                          <option value="resolved">Resolved</option>
                          <option value="archived">Archived</option>
                        </select>
                      ) : (
                        <span className="text-xs capitalize">{formatLabel(inq.status)}</span>
                      )}
                    </td>
                    <td data-label="Actions" className="py-3">
                      <button type="button" onClick={() => setSelected(inq)} className="btn-m3-tonal px-3 py-1 text-[11px] font-semibold">Read</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <CmsDialog open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.subject || "Enquiry"} subtitle={selected ? `${selected.name} · ${selected.email}` : ""}>
        {selected && (
          <div className="space-y-4 text-sm">
            <p className="text-xs text-[#6d6f78]">
              Topic: <strong>{formatLabel(selected.category)}</strong> · Company: <strong>{selected.company || "—"}</strong> · Phone: <strong>{selected.phone || "—"}</strong>
            </p>
            <p className="whitespace-pre-line rounded-xl border border-[#ececf1] bg-[#faf9fd] p-4 text-sm leading-relaxed text-[#343740]">
              {selected.message}
            </p>
            {canManage && (
              <div className="flex justify-between border-t border-[#ececf1] pt-4">
                <button type="button" onClick={() => handleDelete(selected._id)} className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50">
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete
                </button>
                <button type="button" onClick={() => setSelected(null)} className="btn-m3-primary px-5 py-2 text-xs font-semibold">Close</button>
              </div>
            )}
          </div>
        )}
      </CmsDialog>
    </div>
  );
}

// ========================= 5. CLIENTS & PARTNERS =========================
export function PartnersManager({ canEdit, onUpdated }) {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmId, setConfirmId] = useState(null);
  const [saving, setSaving] = useState(false);

  const empty = { name: "", partnerType: "partner", industry: "", description: "", logoUrl: "", websiteUrl: "", isFeatured: false, isPublished: true, sortOrder: 0 };
  const [form, setForm] = useState(empty);
  const [reloadTick, setReloadTick] = useState(0);
  const load = () => setReloadTick((t) => t + 1);

  useEffect(() => {
    let active = true;
    apiFetch("/admin/cms/partners")
      .then((res) => { if (active) setItems(res.partners || []); })
      .catch((err) => { if (active) toast.error(err.message || "Failed to load partners"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reloadTick, toast]);

  function openNew() { setEditing(null); setForm(empty); setModalOpen(true); }
  function openEdit(item) {
    setEditing(item);
    setForm({
      name: item.name || "",
      partnerType: item.partnerType || "partner",
      industry: item.industry || "",
      description: item.description || "",
      logoUrl: item.logoUrl || "",
      websiteUrl: item.websiteUrl || "",
      isFeatured: Boolean(item.isFeatured),
      isPublished: item.isPublished !== false,
      sortOrder: item.sortOrder || 0,
    });
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, sortOrder: Number(form.sortOrder) || 0 };
      if (editing) await apiFetch(`/admin/cms/partners/${editing._id}`, { method: "PATCH", body: JSON.stringify(payload) });
      else await apiFetch("/admin/cms/partners", { method: "POST", body: JSON.stringify(payload) });
      toast.success(editing ? "Partner updated." : "Partner added.");
      setModalOpen(false);
      await load();
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Failed to save partner");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    try {
      await apiFetch(`/admin/cms/partners/${id}`, { method: "DELETE" });
      setConfirmId(null);
      toast.success("Partner deleted.");
      await load();
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Failed to delete partner");
    }
  }

  return (
    <div className="space-y-4">
      <div className="m3-card flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <h2 className="text-base font-semibold text-[#141416]">Clients, Partners &amp; Alliances ({items.length})</h2>
          <p className="text-xs text-[#6d6f78]">Manage partner logos, descriptions, and external links.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/partners" target="_blank" className="btn-m3-outlined px-3.5 py-2 text-xs">View Live <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /></Link>
          {canEdit && <button type="button" onClick={openNew} className="btn-m3-primary px-4 py-2 text-xs font-semibold"><Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add Partner</button>}
        </div>
      </div>

      {loading ? <p className="text-sm text-[#6d6f78]">Loading...</p> : items.length === 0 ? (
        <CmsEmptyState message="No clients or partners added yet." actionLabel={canEdit ? "Add First Partner" : undefined} onAction={openNew} />
      ) : (
        <div className="m3-card p-5">
          <div className="dash-table-wrap">
            <table className="dash-table">
              <thead>
                <tr className="border-b border-[#ececf1] text-[11px] font-semibold uppercase tracking-wider text-[#6d6f78]">
                  <th className="py-2.5 pr-4">Organization</th>
                  <th className="py-2.5 pr-4">Type</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((p) => (
                  <tr key={p._id} className="border-b border-[#f2f2f6] last:border-b-0">
                    <th scope="row" className="py-3 pr-4 font-normal">
                      <p className="font-semibold text-[#141416]">{p.name}</p>
                      <p className="text-xs text-[#6d6f78]">{p.industry}</p>
                    </th>
                    <td data-label="Type" className="py-3 pr-4 text-xs">{formatLabel(p.partnerType)}</td>
                    <td data-label="Status" className="py-3 pr-4">
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${p.isPublished ? "bg-[#e6f4ea] text-[#137333]" : "bg-gray-100 text-gray-600"}`}>{p.isPublished ? "Published" : "Hidden"}</span>
                    </td>
                    <td data-label="Actions" className="py-3">
                      <ActionCell onEdit={() => openEdit(p)} onDelete={() => handleDelete(p._id)} confirmId={confirmId} itemId={p._id} setConfirmId={setConfirmId} canEdit={canEdit} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <CmsDialog open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Edit Partner / Client" : "Add Partner / Client"}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <CmsField label="Organization Name" id="pt-name" required><input id="pt-name" required value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} className={CMS_INPUT_CLASS} /></CmsField>
            <CmsField label="Relationship Type" id="pt-type">
              <select id="pt-type" value={form.partnerType} onChange={(e) => setForm((p) => ({ ...p, partnerType: e.target.value }))} className={CMS_INPUT_CLASS}>
                <option value="client">Client</option>
                <option value="partner">Business Partner</option>
                <option value="strategic_alliance">Strategic Alliance</option>
                <option value="collaboration">Collaboration</option>
              </select>
            </CmsField>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <CmsField label="Industry" id="pt-ind"><input id="pt-ind" value={form.industry} onChange={(e) => setForm((p) => ({ ...p, industry: e.target.value }))} className={CMS_INPUT_CLASS} /></CmsField>
            <CmsField label="Website URL" id="pt-web"><input id="pt-web" placeholder="https://..." value={form.websiteUrl} onChange={(e) => setForm((p) => ({ ...p, websiteUrl: e.target.value }))} className={CMS_INPUT_CLASS} /></CmsField>
          </div>
          <CmsField label="Logo Image URL (from Media Library or HTTPS)" id="pt-logo"><input id="pt-logo" value={form.logoUrl} onChange={(e) => setForm((p) => ({ ...p, logoUrl: e.target.value }))} className={CMS_INPUT_CLASS} /></CmsField>
          <CmsField label="Description" id="pt-desc"><textarea id="pt-desc" rows={3} value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} className={CMS_INPUT_CLASS} /></CmsField>
          <label className="inline-flex items-center gap-2 text-xs font-semibold"><input type="checkbox" checked={form.isPublished} onChange={(e) => setForm((p) => ({ ...p, isPublished: e.target.checked }))} className="h-4 w-4 accent-[#5e3bee]" /> Published Live</label>
          <div className="flex justify-end gap-2 border-t border-[#ececf1] pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-m3-outlined px-4 py-2 text-xs">Cancel</button>
            <button type="submit" disabled={saving} className="btn-m3-primary px-5 py-2 text-xs font-semibold">{saving ? "Saving..." : "Save Partner"}</button>
          </div>
        </form>
      </CmsDialog>
    </div>
  );
}

// ========================= 6. TESTIMONIALS =========================
export function TestimonialsManager({ canEdit, onUpdated }) {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmId, setConfirmId] = useState(null);
  const [saving, setSaving] = useState(false);

  const empty = { authorName: "", authorRole: "", companyName: "", category: "investor", rating: 5, headline: "", quote: "", avatarUrl: "", isFeatured: false, isPublished: true, sortOrder: 0 };
  const [form, setForm] = useState(empty);
  const [reloadTick, setReloadTick] = useState(0);
  const load = () => setReloadTick((t) => t + 1);

  useEffect(() => {
    let active = true;
    apiFetch("/admin/cms/testimonials")
      .then((res) => { if (active) setItems(res.testimonials || []); })
      .catch((err) => { if (active) toast.error(err.message || "Failed to load testimonials"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reloadTick, toast]);

  function openNew() { setEditing(null); setForm(empty); setModalOpen(true); }
  function openEdit(t) {
    setEditing(t);
    setForm({ authorName: t.authorName || "", authorRole: t.authorRole || "", companyName: t.companyName || "", category: t.category || "investor", rating: t.rating || 5, headline: t.headline || "", quote: t.quote || "", avatarUrl: t.avatarUrl || "", isFeatured: Boolean(t.isFeatured), isPublished: t.isPublished !== false, sortOrder: t.sortOrder || 0 });
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, rating: Number(form.rating) || 5, sortOrder: Number(form.sortOrder) || 0 };
      if (editing) await apiFetch(`/admin/cms/testimonials/${editing._id}`, { method: "PATCH", body: JSON.stringify(payload) });
      else await apiFetch("/admin/cms/testimonials", { method: "POST", body: JSON.stringify(payload) });
      toast.success(editing ? "Testimonial updated." : "Testimonial added.");
      setModalOpen(false);
      await load();
      onUpdated?.();
    } catch (err) { toast.error(err.message || "Failed to save testimonial"); }
    finally { setSaving(false); }
  }

  async function handleDelete(id) {
    try {
      await apiFetch(`/admin/cms/testimonials/${id}`, { method: "DELETE" });
      setConfirmId(null);
      toast.success("Testimonial deleted.");
      await load();
      onUpdated?.();
    } catch (err) { toast.error(err.message || "Failed to delete testimonial"); }
  }

  return (
    <div className="space-y-4">
      <div className="m3-card flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <h2 className="text-base font-semibold text-[#141416]">Testimonials &amp; Reviews ({items.length})</h2>
          <p className="text-xs text-[#6d6f78]">Customer feedback, success stories, and star ratings.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/testimonials" target="_blank" className="btn-m3-outlined px-3.5 py-2 text-xs">View Live <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /></Link>
          {canEdit && <button type="button" onClick={openNew} className="btn-m3-primary px-4 py-2 text-xs font-semibold"><Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add Review</button>}
        </div>
      </div>

      {loading ? <p className="text-sm text-[#6d6f78]">Loading...</p> : items.length === 0 ? (
        <CmsEmptyState message="No testimonials yet." actionLabel={canEdit ? "Add First Testimonial" : undefined} onAction={openNew} />
      ) : (
        <div className="m3-card p-5">
          <div className="dash-table-wrap">
            <table className="dash-table">
              <thead>
                <tr className="border-b border-[#ececf1] text-[11px] font-semibold uppercase tracking-wider text-[#6d6f78]">
                  <th className="py-2.5 pr-4">Author</th>
                  <th className="py-2.5 pr-4">Rating</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((t) => (
                  <tr key={t._id} className="border-b border-[#f2f2f6] last:border-b-0">
                    <th scope="row" className="py-3 pr-4 font-normal">
                      <p className="font-semibold text-[#141416]">{t.authorName}</p>
                      <p className="text-xs text-[#6d6f78]">{[t.authorRole, t.companyName].filter(Boolean).join(" · ")}</p>
                    </th>
                    <td data-label="Rating" className="py-3 pr-4 text-xs font-semibold"><span className="inline-flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />{t.rating}/5</span></td>
                    <td data-label="Status" className="py-3 pr-4"><span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${t.isPublished ? "bg-[#e6f4ea] text-[#137333]" : "bg-gray-100 text-gray-600"}`}>{t.isPublished ? "Published" : "Hidden"}</span></td>
                    <td data-label="Actions" className="py-3"><ActionCell onEdit={() => openEdit(t)} onDelete={() => handleDelete(t._id)} confirmId={confirmId} itemId={t._id} setConfirmId={setConfirmId} canEdit={canEdit} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <CmsDialog open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Edit Testimonial" : "Add Testimonial"}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <CmsField label="Author Name" id="tm-name" required><input id="tm-name" required value={form.authorName} onChange={(e) => setForm((p) => ({ ...p, authorName: e.target.value }))} className={CMS_INPUT_CLASS} /></CmsField>
            <CmsField label="Role / Title" id="tm-role"><input id="tm-role" value={form.authorRole} onChange={(e) => setForm((p) => ({ ...p, authorRole: e.target.value }))} className={CMS_INPUT_CLASS} /></CmsField>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <CmsField label="Company" id="tm-comp"><input id="tm-comp" value={form.companyName} onChange={(e) => setForm((p) => ({ ...p, companyName: e.target.value }))} className={CMS_INPUT_CLASS} /></CmsField>
            <CmsField label="Category" id="tm-cat">
              <select id="tm-cat" value={form.category} onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))} className={CMS_INPUT_CLASS}>
                <option value="investor">Investor</option>
                <option value="borrower">Borrower</option>
                <option value="institutional">Institutional</option>
                <option value="partner">Partner</option>
              </select>
            </CmsField>
            <CmsField label="Rating (1–5)" id="tm-rate">
              <select id="tm-rate" value={form.rating} onChange={(e) => setForm((p) => ({ ...p, rating: Number(e.target.value) }))} className={CMS_INPUT_CLASS}>
                {[5, 4, 3, 2, 1].map((r) => <option key={r} value={r}>{r} Stars</option>)}
              </select>
            </CmsField>
          </div>
          <CmsField label="Headline (optional)" id="tm-head"><input id="tm-head" value={form.headline} onChange={(e) => setForm((p) => ({ ...p, headline: e.target.value }))} className={CMS_INPUT_CLASS} /></CmsField>
          <CmsField label="Quote / Feedback" id="tm-quote" required><textarea id="tm-quote" required rows={4} value={form.quote} onChange={(e) => setForm((p) => ({ ...p, quote: e.target.value }))} className={CMS_INPUT_CLASS} /></CmsField>
          <label className="inline-flex items-center gap-2 text-xs font-semibold"><input type="checkbox" checked={form.isPublished} onChange={(e) => setForm((p) => ({ ...p, isPublished: e.target.checked }))} className="h-4 w-4 accent-[#5e3bee]" /> Published Live</label>
          <div className="flex justify-end gap-2 border-t border-[#ececf1] pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-m3-outlined px-4 py-2 text-xs">Cancel</button>
            <button type="submit" disabled={saving} className="btn-m3-primary px-5 py-2 text-xs font-semibold">{saving ? "Saving..." : "Save Review"}</button>
          </div>
        </form>
      </CmsDialog>
    </div>
  );
}

// ========================= 7. FAQs =========================
export function FaqsManager({ canEdit, onUpdated }) {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmId, setConfirmId] = useState(null);
  const [saving, setSaving] = useState(false);

  const empty = { question: "", answer: "", category: "general", isFeatured: false, isPublished: true, sortOrder: 0 };
  const [form, setForm] = useState(empty);
  const [reloadTick, setReloadTick] = useState(0);
  const load = () => setReloadTick((t) => t + 1);

  useEffect(() => {
    let active = true;
    apiFetch("/admin/cms/faqs")
      .then((res) => { if (active) setItems(res.faqs || []); })
      .catch((err) => { if (active) toast.error(err.message || "Failed to load FAQs"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reloadTick, toast]);

  function openNew() { setEditing(null); setForm(empty); setModalOpen(true); }
  function openEdit(f) {
    setEditing(f);
    setForm({ question: f.question || "", answer: f.answer || "", category: f.category || "general", isFeatured: Boolean(f.isFeatured), isPublished: f.isPublished !== false, sortOrder: f.sortOrder || 0 });
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, sortOrder: Number(form.sortOrder) || 0 };
      if (editing) await apiFetch(`/admin/cms/faqs/${editing._id}`, { method: "PATCH", body: JSON.stringify(payload) });
      else await apiFetch("/admin/cms/faqs", { method: "POST", body: JSON.stringify(payload) });
      toast.success(editing ? "FAQ updated." : "FAQ added.");
      setModalOpen(false);
      await load();
      onUpdated?.();
    } catch (err) { toast.error(err.message || "Failed to save FAQ"); }
    finally { setSaving(false); }
  }

  async function handleDelete(id) {
    try {
      await apiFetch(`/admin/cms/faqs/${id}`, { method: "DELETE" });
      setConfirmId(null);
      toast.success("FAQ deleted.");
      await load();
      onUpdated?.();
    } catch (err) { toast.error(err.message || "Failed to delete FAQ"); }
  }

  return (
    <div className="space-y-4">
      <div className="m3-card flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <h2 className="text-base font-semibold text-[#141416]">Frequently Asked Questions ({items.length})</h2>
          <p className="text-xs text-[#6d6f78]">Manage accordion Q&amp;A items across categories.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/faqs" target="_blank" className="btn-m3-outlined px-3.5 py-2 text-xs">View Live <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /></Link>
          {canEdit && <button type="button" onClick={openNew} className="btn-m3-primary px-4 py-2 text-xs font-semibold"><Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add FAQ</button>}
        </div>
      </div>

      {loading ? <p className="text-sm text-[#6d6f78]">Loading...</p> : items.length === 0 ? (
        <CmsEmptyState message="No FAQs yet." actionLabel={canEdit ? "Add First FAQ" : undefined} onAction={openNew} />
      ) : (
        <div className="m3-card p-5">
          <div className="dash-table-wrap">
            <table className="dash-table">
              <thead>
                <tr className="border-b border-[#ececf1] text-[11px] font-semibold uppercase tracking-wider text-[#6d6f78]">
                  <th className="py-2.5 pr-4">Question</th>
                  <th className="py-2.5 pr-4">Category</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((f) => (
                  <tr key={f._id} className="border-b border-[#f2f2f6] last:border-b-0">
                    <th scope="row" className="py-3 pr-4 font-medium text-[#141416]">{f.question}</th>
                    <td data-label="Category" className="py-3 pr-4 text-xs">{formatLabel(f.category)}</td>
                    <td data-label="Status" className="py-3 pr-4"><span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${f.isPublished ? "bg-[#e6f4ea] text-[#137333]" : "bg-gray-100 text-gray-600"}`}>{f.isPublished ? "Published" : "Hidden"}</span></td>
                    <td data-label="Actions" className="py-3"><ActionCell onEdit={() => openEdit(f)} onDelete={() => handleDelete(f._id)} confirmId={confirmId} itemId={f._id} setConfirmId={setConfirmId} canEdit={canEdit} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <CmsDialog open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Edit FAQ" : "Add FAQ"}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <CmsField label="Question" id="fq-q" required><input id="fq-q" required value={form.question} onChange={(e) => setForm((p) => ({ ...p, question: e.target.value }))} className={CMS_INPUT_CLASS} /></CmsField>
          <CmsField label="Answer" id="fq-a" required><textarea id="fq-a" required rows={4} value={form.answer} onChange={(e) => setForm((p) => ({ ...p, answer: e.target.value }))} className={CMS_INPUT_CLASS} /></CmsField>
          <div className="grid gap-3 sm:grid-cols-2">
            <CmsField label="Category" id="fq-cat">
              <select id="fq-cat" value={form.category} onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))} className={CMS_INPUT_CLASS}>
                <option value="general">General</option>
                <option value="investing">Investing</option>
                <option value="borrowing">Borrowing</option>
                <option value="security">Security &amp; VDR</option>
                <option value="payments">Payments</option>
                <option value="careers">Careers</option>
              </select>
            </CmsField>
            <CmsField label="Sort Order" id="fq-so"><input id="fq-so" type="number" min="0" value={form.sortOrder} onChange={(e) => setForm((p) => ({ ...p, sortOrder: e.target.value }))} className={CMS_INPUT_CLASS} /></CmsField>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold"><input type="checkbox" checked={form.isPublished} onChange={(e) => setForm((p) => ({ ...p, isPublished: e.target.checked }))} className="h-4 w-4 accent-[#5e3bee]" /> Published Live</label>
          <div className="flex justify-end gap-2 border-t border-[#ececf1] pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-m3-outlined px-4 py-2 text-xs">Cancel</button>
            <button type="submit" disabled={saving} className="btn-m3-primary px-5 py-2 text-xs font-semibold">{saving ? "Saving..." : "Save FAQ"}</button>
          </div>
        </form>
      </CmsDialog>
    </div>
  );
}
