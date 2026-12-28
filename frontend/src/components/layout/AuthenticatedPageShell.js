"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Bell,
  Briefcase,
  CalendarClock,
  Compass,
  FileBarChart2,
  FilePlus2,
  FolderOpen,
  Globe,
  Layers,
  LayoutDashboard,
  Plus,
  Receipt,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
  Wallet,
} from "lucide-react";
import PortalShell from "@/components/layout/PortalShell";
import { useAuth } from "@/context/AuthContext";

function isSharedPlatformPath(pathname) {
  return (
    pathname === "/" ||
    pathname === "/landing" ||
    pathname === "/about" ||
    pathname === "/services" ||
    pathname === "/blog" ||
    pathname.startsWith("/blog/") ||
    pathname === "/careers" ||
    pathname === "/contact" ||
    pathname === "/partners" ||
    pathname === "/testimonials" ||
    pathname === "/faqs" ||
    pathname === "/legal" ||
    pathname === "/marketplace" ||
    pathname.startsWith("/marketplace/") ||
    pathname === "/data-room" ||
    pathname.startsWith("/data-room/")
  );
}

function getRoleConfig(role, pathname) {
  const isFeatures = pathname === "/" || pathname === "/landing";
  const isDataRoom = pathname === "/data-room" || pathname.endsWith("/data-room");
  const isMarketplace =
    pathname === "/marketplace" ||
    (pathname.startsWith("/marketplace/") && !pathname.endsWith("/data-room"));
  const isPublicSite = [
    "/about",
    "/services",
    "/blog",
    "/careers",
    "/contact",
    "/partners",
    "/testimonials",
    "/faqs",
    "/legal",
  ].some((p) => pathname === p || pathname.startsWith(`${p}/`));

  const sharedQuickLinks = [
    { href: "/landing", label: "Home & Guide", icon: Sparkles, active: isFeatures },
    { href: "/services", label: "Public Website", icon: Globe, active: isPublicSite },
    { href: "/marketplace", label: "Marketplace", icon: Compass, active: isMarketplace },
    { href: "/data-room", label: "Data Rooms", icon: FolderOpen, active: isDataRoom },
  ];

  if (role === "admin") {
    return {
      roleLabel: "Admin",
      roleTone: "navy",
      sections: [
        {
          label: "Operations",
          items: [
            { href: "/admin/dashboard?tab=overview", label: "Overview", icon: LayoutDashboard },
            { href: "/admin/dashboard?tab=verification", label: "Verification", icon: ShieldCheck },
            { href: "/admin/dashboard?tab=deals", label: "Deals Pipeline", icon: Briefcase },
            { href: "/admin/dashboard?tab=servicing", label: "Loan Servicing", icon: Activity },
          ],
        },
        {
          label: "Finance & Recovery",
          items: [
            { href: "/admin/dashboard?tab=distributions", label: "Distributions", icon: Sparkles },
            { href: "/admin/dashboard?tab=transactions", label: "Transactions", icon: Receipt },
            { href: "/admin/dashboard?tab=repayments", label: "Repayments", icon: CalendarClock },
            { href: "/admin/dashboard?tab=recovery", label: "Default & Recovery", icon: ShieldAlert },
          ],
        },
        {
          label: "Governance & CMS",
          items: [
            { href: "/admin/dashboard?tab=cms", label: "Website CMS", icon: Globe },
            { href: "/admin/dashboard?tab=investors", label: "Investors", icon: UserCheck },
            { href: "/admin/dashboard?tab=users", label: "Users", icon: Users },
            { href: "/admin/dashboard?tab=reports", label: "Reports & Audit", icon: FileBarChart2 },
          ],
        },
      ],
      quickLinks: sharedQuickLinks,
      ctaHref: "/admin/dashboard?tab=create",
      ctaLabel: "Create Deal",
      ctaIcon: FilePlus2,
      dashboardHref: "/admin/dashboard",
    };
  }

  if (role === "borrower") {
    return {
      roleLabel: "Borrower",
      roleTone: "bronze",
      sections: [
        {
          label: "Origination",
          items: [
            { href: "/borrower/dashboard?tab=overview", label: "Overview", icon: LayoutDashboard },
            { href: "/borrower/dashboard?tab=deals", label: "My Deals", icon: FilePlus2 },
          ],
        },
        {
          label: "Payments & Servicing",
          items: [
            { href: "/borrower/dashboard?tab=repayments", label: "Repayments", icon: CalendarClock },
            { href: "/borrower/dashboard?tab=transactions", label: "Transactions", icon: Receipt },
            { href: "/borrower/dashboard?tab=servicing", label: "Covenants", icon: ShieldCheck },
          ],
        },
      ],
      quickLinks: sharedQuickLinks,
      ctaHref: "/borrower/dashboard?tab=deals",
      ctaLabel: "My Deals",
      ctaIcon: Plus,
      dashboardHref: "/borrower/dashboard",
    };
  }

  // Default: investor
  return {
    roleLabel: "Investor",
    roleTone: "teal",
    sections: [
      {
        label: "Portfolio",
        items: [
          { href: "/investor/dashboard?tab=overview", label: "Overview", icon: LayoutDashboard },
          { href: "/investor/dashboard?tab=allocations", label: "Allocations", icon: Wallet },
          { href: "/investor/dashboard?tab=transactions", label: "Transactions", icon: Receipt },
          { href: "/investor/dashboard?tab=tokens", label: "Token Series", icon: Layers },
          { href: "/investor/dashboard?tab=updates", label: "Loan Updates", icon: Bell },
        ],
      },
    ],
    quickLinks: sharedQuickLinks,
    ctaHref: "/investor/dashboard?tab=overview",
    ctaLabel: "My Portfolio",
    ctaIcon: Wallet,
    dashboardHref: "/investor/dashboard",
  };
}

/**
 * Keeps the persistent role-specific Material sidebar visible while logged-in
 * users browse Marketplace or Deal Data Room pages. Guests (not logged in)
 * continue to see the public top Navbar without a sidebar.
 */
export default function AuthenticatedPageShell({ children }) {
  const { user, loading } = useAuth();
  const pathname = usePathname();

  if (loading || !user || !isSharedPlatformPath(pathname)) {
    return children;
  }

  const config = getRoleConfig(user.role, pathname);
  const CtaIcon = config.ctaIcon;

  return (
    <PortalShell
      roleLabel={config.roleLabel}
      roleTone={config.roleTone}
      sections={config.sections}
      quickLinks={config.quickLinks}
      fullBleed
      contentAs="div"
      sidebarAction={({ collapsed }) => (
        <Link
          href={config.ctaHref}
          title={collapsed ? config.ctaLabel : undefined}
          className={`btn-m3-primary w-full text-xs font-semibold ${
            collapsed ? "h-10 w-10 p-0" : "py-2.5 px-4"
          }`}
        >
          <CtaIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
          {!collapsed && <span>{config.ctaLabel}</span>}
        </Link>
      )}
    >
      {children}
    </PortalShell>
  );
}
