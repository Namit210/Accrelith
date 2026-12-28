import { API_URL } from "@/lib/api";

export const CMS_PERMISSIONS = [
  { key: "cms:pages", label: "Pages & Site Content", description: "Edit headings, copy, legal policies, and contact details" },
  { key: "cms:media", label: "Media Library", description: "Upload and manage images, banners, videos, and logos" },
  { key: "cms:services", label: "Services & Pricing", description: "Manage services, products, features, and pricing" },
  { key: "cms:blog", label: "Blog & Announcements", description: "Create, edit, publish, and archive articles" },
  { key: "cms:careers", label: "Career Openings", description: "Manage jobs, internships, and role status" },
  { key: "cms:applications", label: "Applications & Inquiries", description: "Review job applications and contact enquiries" },
  { key: "cms:partners", label: "Clients & Partners", description: "Manage client logos, alliances, and collaborations" },
  { key: "cms:testimonials", label: "Testimonials & Reviews", description: "Manage customer feedback, ratings, and stories" },
  { key: "cms:faqs", label: "FAQs", description: "Manage frequently asked questions and categories" },
  { key: "cms:users", label: "Roles & Access Control", description: "Manage Admin Department staff roles and permissions" },
];

export const ACCESS_LEVEL_LABELS = {
  super_admin: "Super Admin",
  content_editor: "Content Editor",
  hr_manager: "HR Manager",
  marketing_manager: "Marketing Manager",
  compliance_editor: "Compliance Editor",
  viewer: "Viewer (Read-only)",
};

export function hasAdminPermission(user, permission) {
  if (!user || user.role !== "admin") return false;
  const level = user.adminAccessLevel || "super_admin";
  if (level === "super_admin" && !Array.isArray(user.adminPermissions)) return true;
  if (Array.isArray(user.adminPermissions)) {
    return user.adminPermissions.includes(permission);
  }
  return level === "super_admin";
}

export function isSafeMediaUrl(url) {
  if (!url || typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Resolves a CMS media URL so backend-served uploads (/api/cms/uploads/...)
 * work even when NEXT_PUBLIC_API_URL points to a different origin/port.
 */
export function resolveMediaUrl(url) {
  if (!isSafeMediaUrl(url)) return "";
  const trimmed = url.trim();
  if (trimmed.startsWith("/api/cms/uploads/")) {
    const apiBase = API_URL.replace(/\/api\/?$/, "");
    return `${apiBase}${trimmed}`;
  }
  return trimmed;
}

export function isDirectVideoUrl(url) {
  if (!url || typeof url !== "string") return false;
  return /\.(mp4|webm|ogg)(\?.*)?$/i.test(url.trim());
}

export async function fetchPublicCms(endpoint, { signal } = {}) {
  try {
    const res = await fetch(`${API_URL}/cms${endpoint}`, {
      method: "GET",
      cache: "no-store",
      signal,
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export function formatLabel(value) {
  return String(value || "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function formatCmsDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export const DEFAULT_SITE_SETTINGS = {
  companyName: "Accrelith",
  tagline: "From Property Potential to Investment Possibility",
  supportEmail: "support@accrelith.com",
  salesEmail: "partnerships@accrelith.com",
  careersEmail: "careers@accrelith.com",
  phone: "+1 (512) 555-0194",
  addressLine1: "400 Congress Ave, Suite 1800",
  addressLine2: "Austin, TX 78701, United States",
  officeHours: "Mon – Fri · 9:00 AM – 6:00 PM CST",
  footerDisclaimer:
    "Accrelith combines institutional private-credit infrastructure with transparent role-based governance. Demo figures and simulated allocations are illustrative.",
  socialLinks: {
    linkedin: "https://linkedin.com",
    twitter: "https://x.com",
    youtube: "https://youtube.com",
  },
  announcementBar: "",
  announcementUrl: "/blog",
};

export const PUBLIC_PAGE_LINKS = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About Us" },
  { href: "/services", label: "Services" },
  { href: "/blog", label: "Blog & Insights" },
  { href: "/careers", label: "Careers" },
  { href: "/contact", label: "Contact Us" },
  { href: "/partners", label: "Clients & Partners" },
  { href: "/testimonials", label: "Testimonials" },
  { href: "/faqs", label: "FAQs" },
  { href: "/legal", label: "Privacy & Terms" },
];
