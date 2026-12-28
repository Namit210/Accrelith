"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  LogOut,
  X,
} from "lucide-react";
import AccrelithLogo from "@/components/AccrelithLogo";
import { useAuth } from "@/context/AuthContext";

/**
 * Minimalistic Material UI 3 inspired sidebar shell shared across
 * Investor, Borrower, and Admin workspaces. Matches Accrelith's
 * teal (#1A8C86), navy (#111D28), and bronze (#C78C63) theme.
 */
export default function PortalShell({
  roleLabel = "Workspace",
  roleTone = "teal",
  sections = [],
  quickLinks = [],
  activeTab,
  onTabChange,
  title,
  subtitle,
  headerActions,
  sidebarAction,
  fullBleed = false,
  contentAs = "main",
  children,
}) {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    function onKeyDown(e) {
      if (e.key === "Escape") setMobileOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  async function handleLogout() {
    try {
      await logout();
      setMobileOpen(false);
      router.replace("/login");
    } catch (error) {
      console.error("Logout failed:", error);
    }
  }

  const badgeToneClass =
    roleTone === "bronze"
      ? "bg-amber-400/20 text-amber-100 border-amber-300/40"
      : roleTone === "navy"
        ? "bg-sky-400/20 text-sky-100 border-sky-300/40"
        : "bg-[#8b6dff]/25 text-[#ede7ff] border-[#b7a2ff]/45";

  const activeGradient =
    roleTone === "bronze"
      ? "nav-active-pill bg-[linear-gradient(135deg,_#f59e0b_0%,_#d97706_100%)] text-white shadow-[0_8px_20px_-4px_rgba(245,158,11,0.55)]"
      : roleTone === "navy"
        ? "nav-active-pill bg-[linear-gradient(135deg,_#6d4aff_0%,_#0284c7_100%)] text-white shadow-[0_8px_20px_-4px_rgba(109,74,255,0.55)]"
        : "nav-active-pill bg-[linear-gradient(135deg,_#7c5cff_0%,_#5e3bee_60%,_#4b29d6_100%)] text-white shadow-[0_8px_20px_-4px_rgba(109,74,255,0.6)]";

  const initials = (user?.name || roleLabel || "A")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  function renderNavContent({ isMobile = false }) {
    const isNarrow = !isMobile && collapsed;

    return (
      <div className="flex h-full flex-col text-white">
        {/* Brand Header */}
        <div
          className={`flex h-16 shrink-0 items-center border-b border-white/10 ${
            isNarrow ? "justify-center px-2" : "justify-between px-4"
          }`}
        >
          <Link
            href="/"
            className="flex min-w-0 items-center gap-2 rounded-xl focus-visible:outline-offset-4"
            title="Accrelith Home"
          >
            {isNarrow ? (
              <AccrelithLogo variant="app-icon" size="sm" className="h-8 w-8 shadow-md" />
            ) : (
              <AccrelithLogo variant="lockup" tone="dark" size="sm" />
            )}
          </Link>

          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-white/75 transition-colors hover:bg-white/15 hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            !isNarrow && (
              <button
                type="button"
                onClick={() => setCollapsed(true)}
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-white/65 transition-colors hover:bg-white/15 hover:text-white"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
            )
          )}
        </div>

        {/* Role Chip + Optional Primary Sidebar Action */}
        <div className={`shrink-0 px-3 pt-4 ${isNarrow ? "flex flex-col items-center" : ""}`}>
          {!isNarrow && (
            <div className="mb-3 flex items-center justify-between px-1.5">
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${badgeToneClass}`}
              >
                {roleLabel}
              </span>
            </div>
          )}

          {sidebarAction && (
            <div className={isNarrow ? "mb-2" : "mb-3"}>
              {typeof sidebarAction === "function"
                ? sidebarAction({ collapsed: isNarrow, closeMobile: () => setMobileOpen(false) })
                : sidebarAction}
            </div>
          )}

          {isNarrow && (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 text-white/80 transition-colors hover:bg-white/15 hover:text-white"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Grouped Navigation Tabs */}
        <nav
          aria-label={`${roleLabel} navigation`}
          className="flex-1 space-y-5 overflow-y-auto px-3 py-2"
        >
          {sections.map((section, sectionIdx) => (
            <div key={section.label || sectionIdx}>
              {section.label && !isNarrow && (
                <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-widest text-[#b8a7ff]">
                  {section.label}
                </p>
              )}
              <ul role="tablist" aria-orientation="vertical" className="space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const selected = item.active !== undefined ? item.active : activeTab === item.id;
                  const classes = `group relative flex w-full items-center rounded-full transition-all duration-200 hover:translate-x-0.5 active:scale-[0.98] ${
                    isNarrow
                      ? "h-10 justify-center px-0"
                      : "justify-between gap-2.5 px-3.5 py-2.5 text-left text-[13.5px]"
                  } ${
                    selected
                      ? `${activeGradient} font-semibold`
                      : "font-medium text-white/80 hover:bg-white/12 hover:text-white"
                  }`;

                  const inner = (
                    <>
                      <span className="flex min-w-0 items-center gap-3">
                        {Icon && (
                          <Icon
                            className={`h-[18px] w-[18px] shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                              selected
                                ? "text-white"
                                : "text-[#c4b5fd] group-hover:text-white"
                            }`}
                            strokeWidth={selected ? 2.15 : 1.8}
                            aria-hidden="true"
                          />
                        )}
                        {!isNarrow && <span className="truncate">{item.label}</span>}
                      </span>

                      {!isNarrow &&
                        item.badge !== undefined &&
                        item.badge !== null &&
                        item.badge !== 0 && (
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums transition-transform group-hover:scale-105 ${
                              selected
                                ? "bg-white/25 text-white"
                                : "bg-white/14 text-[#ede7ff]"
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                    </>
                  );

                  return (
                    <li key={item.id || item.href} role="presentation">
                      {item.href ? (
                        <Link
                          href={item.href}
                          title={isNarrow ? item.label : undefined}
                          aria-current={selected ? "page" : undefined}
                          onClick={() => setMobileOpen(false)}
                          className={classes}
                        >
                          {inner}
                        </Link>
                      ) : (
                        <button
                          type="button"
                          role="tab"
                          id={`portal-tab-${item.id}`}
                          aria-selected={selected}
                          title={isNarrow ? item.label : undefined}
                          onClick={() => {
                            if (onTabChange) onTabChange(item.id);
                            setMobileOpen(false);
                          }}
                          className={classes}
                        >
                          {inner}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}

          {/* Quick external routes (e.g., Marketplace, Data Room) */}
          {quickLinks.length > 0 && (
            <div className="border-t border-white/10 pt-4">
              {!isNarrow && (
                <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-widest text-amber-300">
                  Platform
                </p>
              )}
              <ul className="space-y-1">
                {quickLinks.map((link) => {
                  const Icon = link.icon;
                  const linkActive = Boolean(link.active);
                  return (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        title={isNarrow ? link.label : undefined}
                        aria-current={linkActive ? "page" : undefined}
                        onClick={() => setMobileOpen(false)}
                        className={`group flex items-center rounded-full transition-all duration-200 hover:translate-x-0.5 active:scale-[0.98] ${
                          isNarrow
                            ? "h-10 justify-center px-0"
                            : "gap-3 px-3.5 py-2 text-[13.5px]"
                        } ${
                          linkActive
                            ? "nav-active-pill bg-[linear-gradient(135deg,_#f59e0b_0%,_#d97706_100%)] font-semibold text-white shadow-[0_6px_18px_-4px_rgba(245,158,11,0.55)]"
                            : "font-medium text-white/80 hover:bg-white/12 hover:text-white"
                        }`}
                      >
                        {Icon && (
                          <Icon
                            className={`h-[18px] w-[18px] shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                              linkActive
                                ? "text-white"
                                : "text-amber-300 group-hover:text-white"
                            }`}
                            strokeWidth={linkActive ? 2.15 : 1.8}
                            aria-hidden="true"
                          />
                        )}
                        {!isNarrow && <span className="truncate">{link.label}</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </nav>

        {/* User Footer */}
        <div className="shrink-0 border-t border-white/10 p-3">
          <div
            className={`flex items-center rounded-2xl border border-white/10 bg-white/10 p-2 backdrop-blur-sm ${
              isNarrow ? "justify-center" : "gap-2.5"
            }`}
          >
            <div
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,_#8b6dff_0%,_#f59e0b_100%)] text-xs font-semibold text-white shadow-sm"
            >
              {initials || "AC"}
            </div>
            {!isNarrow && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-white">
                  {user?.name || "Account"}
                </p>
                <p className="truncate text-[11px] text-white/65">{user?.email || ""}</p>
              </div>
            )}
            {!isNarrow && (
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Sign out"
                title="Sign out"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white/70 transition-colors hover:bg-rose-500/25 hover:text-rose-200"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen w-full flex-1 overflow-x-clip bg-[radial-gradient(ellipse_at_top_left,_#e7dcff_0%,_#f5f1ff_35%,_#faf9fd_75%,_#fff7ed_100%)] text-[#141416]">
      {/* Desktop Colorful Persistent Sidebar (Matches Features Violet/Obsidian Theme) */}
      <aside
        className={`hidden shrink-0 border-r border-white/10 bg-[linear-gradient(180deg,_#151226_0%,_#24194a_52%,_#381e78_100%)] shadow-[6px_0_32px_-14px_rgba(36,25,74,0.58)] transition-[width] duration-250 md:sticky md:top-0 md:flex md:h-screen md:flex-col ${
          collapsed ? "w-[74px]" : "w-64"
        }`}
      >
        {renderNavContent({ isMobile: false })}
      </aside>

      {/* Mobile Colorful Slide-Out Drawer (optional full menu from logo/role chip) */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={`${roleLabel} navigation drawer`}
        >
          <div
            className="fixed inset-0 bg-[#141028]/55 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col bg-[linear-gradient(180deg,_#151226_0%,_#24194a_52%,_#381e78_100%)] shadow-2xl">
            {renderNavContent({ isMobile: true })}
          </aside>
        </div>
      )}

      {/* Main Content Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact Sticky Material Top Bar — hidden on desktop when there's no title/actions to avoid empty chrome */}
        <header
          className={`sticky top-0 z-30 bg-white/90 backdrop-blur-md ${
            !title && !subtitle && !headerActions ? "md:hidden" : ""
          }`}
        >
          <div className="flex min-h-14 items-center justify-between gap-2.5 px-3.5 py-2 sm:gap-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-2.5">
              {/* Mobile brand chip (opens full drawer if user wants grouped view, no hamburger icon) */}
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label={`Open ${roleLabel} menu`}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[linear-gradient(135deg,_#151226_0%,_#381e78_100%)] py-1 pl-1.5 pr-2.5 text-[11px] font-semibold text-white shadow-sm md:hidden"
              >
                <AccrelithLogo variant="app-icon" size="sm" className="h-5 w-5" decorative />
                <span className="capitalize">{roleLabel}</span>
              </button>

              {(title || subtitle) && (
                <div className="min-w-0">
                  {title && (
                    <h1 className="truncate text-base font-semibold tracking-tight text-[#141416] sm:text-xl">
                      {title}
                    </h1>
                  )}
                  {subtitle && (
                    <p className="hidden truncate text-xs text-[#5c5f66] sm:block">
                      {subtitle}
                    </p>
                  )}
                </div>
              )}
            </div>

            {headerActions && (
              <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5 sm:gap-2">
                {headerActions}
              </div>
            )}
          </div>

          <div
            aria-hidden="true"
            className="h-[2.5px] w-full bg-[linear-gradient(90deg,_#5e3bee_0%,_#6d4aff_30%,_#a855f7_55%,_#06b6d4_80%,_#f59e0b_100%)]"
          />
        </header>

        {/* Scrollable Workspace Content */}
        {contentAs === "div" ? (
          <div className={fullBleed ? "flex-1 flex flex-col" : "mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-7"}>
            {children}
          </div>
        ) : (
          <main className={fullBleed ? "flex-1" : "mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-7"}>
            {children}
          </main>
        )}
      </div>
    </div>
  );
}
