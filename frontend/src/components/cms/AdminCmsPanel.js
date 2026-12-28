"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Briefcase,
  ExternalLink,
  FileText,
  Globe,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Mail,
  MessageSquareQuote,
  Shield,
  Users,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import {
  ACCESS_LEVEL_LABELS,
  PUBLIC_PAGE_LINKS,
  formatCmsDate,
  hasAdminPermission,
} from "@/lib/cms";
import CmsPagesEditor from "@/components/cms/CmsPagesEditor";
import CmsMediaLibrary from "@/components/cms/CmsMediaLibrary";
import {
  BlogManager,
  CareersManager,
  FaqsManager,
  InquiriesManager,
  PartnersManager,
  ServicesManager,
  TestimonialsManager,
} from "@/components/cms/CmsCollectionsTabs";
import CmsRolesAccessTab from "@/components/cms/CmsRolesAccessTab";

const CMS_TABS = [
  { id: "overview", label: "Overview", icon: LayoutGrid },
  { id: "pages", label: "Pages & Copy", icon: Globe },
  { id: "media", label: "Media", icon: ImageIcon },
  { id: "services", label: "Services", icon: Layers },
  { id: "blog", label: "Blog", icon: FileText },
  { id: "careers", label: "Careers & Apps", icon: Briefcase },
  { id: "inquiries", label: "Enquiries", icon: Mail },
  { id: "partners", label: "Partners", icon: Users },
  { id: "testimonials", label: "Reviews", icon: MessageSquareQuote },
  { id: "faqs", label: "FAQs", icon: HelpCircle },
  { id: "access", label: "Roles & Audit", icon: Shield },
];

export default function AdminCmsPanel() {
  const { user } = useAuth();
  const [activeSubTab, setActiveSubTab] = useState("overview");
  const [overview, setOverview] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    apiFetch("/admin/cms/overview")
      .then((res) => {
        if (active) setOverview(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const effectivePerms = overview?.myPermissions;
  const effectiveLevel = overview?.myAccessLevel || user?.adminAccessLevel || "super_admin";
  const can = (perm) => {
    if (Array.isArray(effectivePerms)) return effectivePerms.includes(perm);
    return hasAdminPermission(user, perm);
  };

  const c = overview?.counts || {};
  const bump = () => setReloadKey((k) => k + 1);

  return (
    <div className="space-y-5">
      {/* Sub-navigation bar */}
      <div className="m3-card p-3">
        <div className="dash-tablist gap-1.5" role="tablist" aria-label="CMS sections">
          {CMS_TABS.map((tab) => {
            const Icon = tab.icon;
            const selected = activeSubTab === tab.id;
            const badge =
              tab.id === "careers"
                ? c.newApplications || 0
                : tab.id === "inquiries"
                  ? c.newInquiries || 0
                  : 0;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveSubTab(tab.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition ${
                  selected
                    ? "bg-[#5e3bee] text-white shadow-sm"
                    : "text-[#4b4e57] hover:bg-[#f5f1ff] hover:text-[#141416]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tab.label}</span>
                {badge > 0 && (
                  <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${selected ? "bg-white/25 text-white" : "bg-rose-100 text-rose-700"}`}>
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Overview Dashboard */}
      {activeSubTab === "overview" && (
        <div className="space-y-5">
          <div className="m3-card flex flex-wrap items-center justify-between gap-3 bg-[linear-gradient(135deg,_#151226_0%,_#381e78_100%)] p-6 text-white">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-semibold text-amber-200">
                <Shield className="h-3 w-3" aria-hidden="true" />
                {ACCESS_LEVEL_LABELS[effectiveLevel] || effectiveLevel}
              </span>
              <h2 className="mt-2 font-display text-2xl font-semibold">
                Dynamic Website Content Management System
              </h2>
              <p className="mt-1 max-w-2xl text-xs text-white/80">
                Manage all 10 public website pages, media assets, pricing, blog articles, jobs, applications, partners, reviews, FAQs, and legal policies—changes publish instantly without developer support.
              </p>
            </div>
            <Link
              href="/"
              target="_blank"
              className="rounded-full bg-white px-5 py-2 text-xs font-semibold text-[#141416] shadow-sm hover:bg-[#f2ecff]"
            >
              Open Live Website ↗
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "CMS Pages", value: c.pages ?? "—", sub: "All 10 pages + settings", tab: "pages" },
              { label: "Services & Products", value: c.services ?? "—", sub: "Offerings & pricing", tab: "services" },
              { label: "Blog Articles", value: c.publishedPosts ?? "—", sub: `${c.draftPosts ?? 0} drafts`, tab: "blog" },
              { label: "Open Jobs", value: c.openCareers ?? "—", sub: `${c.newApplications ?? 0} new apps`, tab: "careers" },
              { label: "Contact Enquiries", value: c.totalInquiries ?? "—", sub: `${c.newInquiries ?? 0} unread`, tab: "inquiries" },
              { label: "Clients & Partners", value: c.partners ?? "—", sub: "Logos & alliances", tab: "partners" },
              { label: "Testimonials", value: c.testimonials ?? "—", sub: "Ratings & stories", tab: "testimonials" },
              { label: "FAQs & Media", value: `${c.faqs ?? 0} / ${c.media ?? 0}`, sub: "FAQs / Media assets", tab: "faqs" },
            ].map((card) => (
              <button
                key={card.label}
                type="button"
                onClick={() => setActiveSubTab(card.tab)}
                className="m3-card m3-card-interactive p-5 text-left"
              >
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6d6f78]">
                  {card.label}
                </p>
                <p className="mt-2 font-display text-2xl font-bold text-[#4b29d6]">
                  {card.value}
                </p>
                <p className="mt-1 text-xs text-[#6d6f78]">{card.sub}</p>
              </button>
            ))}
          </div>

          {/* All 10 Live Pages Directory */}
          <div className="m3-card p-5">
            <h3 className="text-sm font-semibold text-[#141416]">All 10 Connected Website Pages</h3>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {PUBLIC_PAGE_LINKS.map((p, idx) => (
                <Link
                  key={p.href}
                  href={p.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded-xl border border-[#ececf1] bg-[#faf9fd] px-3 py-2.5 text-xs font-medium text-[#141416] transition hover:border-[#6d4aff] hover:bg-[#f2ecff]"
                >
                  <span>
                    <span className="mr-1.5 font-mono text-[10px] text-[#5e3bee]">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    {p.label}
                  </span>
                  <ExternalLink className="h-3 w-3 text-[#6d6f78]" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </div>

          {/* Recent Activity */}
          {Array.isArray(overview?.recentAudit) && overview.recentAudit.length > 0 && (
            <div className="m3-card p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#141416]">Recent CMS Updates</h3>
                <button
                  type="button"
                  onClick={() => setActiveSubTab("access")}
                  className="text-xs font-semibold text-[#5e3bee] hover:underline"
                >
                  Full audit log →
                </button>
              </div>
              <ul className="mt-3 divide-y divide-[#f2f2f6]">
                {overview.recentAudit.slice(0, 6).map((item) => (
                  <li key={item._id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
                    <span className="text-[#141416]">
                      <span className="mr-2 rounded-full bg-[#f5f1ff] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#4b29d6]">
                        {item.action}
                      </span>
                      {item.summary}
                    </span>
                    <span className="text-[#6d6f78]">
                      {item.actorName} · {formatCmsDate(item.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {activeSubTab === "pages" && <CmsPagesEditor canEdit={can("cms:pages")} onSaved={bump} />}
      {activeSubTab === "media" && <CmsMediaLibrary canEdit={can("cms:media")} onUpdated={bump} />}
      {activeSubTab === "services" && <ServicesManager canEdit={can("cms:services")} onUpdated={bump} />}
      {activeSubTab === "blog" && <BlogManager canEdit={can("cms:blog")} onUpdated={bump} />}
      {activeSubTab === "careers" && (
        <CareersManager
          canEditJobs={can("cms:careers")}
          canManageApps={can("cms:applications")}
          onUpdated={bump}
        />
      )}
      {activeSubTab === "inquiries" && (
        <InquiriesManager canManage={can("cms:applications")} onUpdated={bump} />
      )}
      {activeSubTab === "partners" && <PartnersManager canEdit={can("cms:partners")} onUpdated={bump} />}
      {activeSubTab === "testimonials" && <TestimonialsManager canEdit={can("cms:testimonials")} onUpdated={bump} />}
      {activeSubTab === "faqs" && <FaqsManager canEdit={can("cms:faqs")} onUpdated={bump} />}
      {activeSubTab === "access" && (
        <CmsRolesAccessTab canManageUsers={can("cms:users")} onUpdated={bump} />
      )}
    </div>
  );
}
