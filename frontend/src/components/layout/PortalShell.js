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
import ThemeToggle from "@/components/ThemeToggle";
import { useAuth } from "@/context/AuthContext";

/**
 * Clean sidebar shell shared across Investor, Borrower, and Admin workspaces.
 * - Light mode: crisp white sidebar (Aurex) + lime active nav pill (Finvera).
 * - Dark mode:  deep obsidian #0E0F0F sidebar + crisp white active nav pill (Portify).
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
      ? "border-[var(--border-subtle)] bg-[var(--accent-amber-bg)] text-[var(--accent-amber-text)]"
      : roleTone === "navy"
        ? "border-[var(--border-subtle)] bg-[var(--accent-blue-bg)] text-[var(--accent-blue-text)]"
        : "border-[var(--border-subtle)] bg-[var(--accent-positive-bg)] text-[var(--accent-positive-text)]";

  const initials = (user?.name || roleLabel || "A")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  function renderNavContent({ isMobile = false }) {
    const isNarrow = !isMobile && collapsed;

    return (
      <div className="flex h-full flex-col text-[var(--ink-primary)]">
        {/* Brand Header */}
        <div
          className={`flex h-16 shrink-0 items-center border-b border-[var(--border-subtle)] ${
            isNarrow ? "justify-center px-2" : "justify-between px-4"
          }`}
        >
          <Link
            href="/"
            className="flex min-w-0 items-center gap-2 rounded-xl focus-visible:outline-offset-4"
            title="Accrelith Home"
          >
            {isNarrow ? (
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--nav-active-bg)] text-[var(--nav-active-ink)] font-display text-sm font-extrabold">
                A
              </span>
            ) : (
              <AccrelithLogo variant="lockup" tone="auto" size="sm" />
            )}
          </Link>

          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-inset)] hover:text-[var(--ink-primary)]"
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
                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-inset)] hover:text-[var(--ink-primary)]"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )
          )}
        </div>

        {/* User Profile Snapshot + Role Chip + Primary Action */}
        <div className={`shrink-0 px-3 pt-4 ${isNarrow ? "flex flex-col items-center" : ""}`}>
          {!isNarrow && (
            <div className="mb-3 flex items-center justify-between px-1">
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${badgeToneClass}`}
              >
                {roleLabel} Workspace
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
              className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-inset)] hover:text-[var(--ink-primary)]"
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
                <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-widest text-[var(--ink-muted)]">
                  {section.label}
                </p>
              )}
              <ul role="tablist" aria-orientation="vertical" className="space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const selected =
                    item.active !== undefined
                      ? item.active
                      : item.id !== undefined &&
                        activeTab !== undefined &&
                        activeTab === item.id;
                  const classes = `group relative flex w-full items-center rounded-2xl transition-colors duration-150 ${
                    isNarrow
                      ? "h-10 justify-center px-0"
                      : "justify-between gap-2.5 px-3.5 py-2.5 text-left text-[13.5px]"
                  } ${
                    selected
                      ? "nav-active-pill bg-[var(--nav-active-bg)] font-semibold text-[var(--nav-active-ink)]"
                      : "font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-inset)] hover:text-[var(--ink-primary)]"
                  }`;

                  const inner = (
                    <>
                      <span className="flex min-w-0 items-center gap-3">
                        {Icon && (
                          <Icon
                            className={`h-[18px] w-[18px] shrink-0 ${
                              selected
                                ? "text-[var(--nav-active-ink)]"
                                : "text-[var(--ink-muted)] group-hover:text-[var(--ink-primary)]"
                            }`}
                            strokeWidth={selected ? 2.1 : 1.75}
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
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                              selected
                                ? "bg-black/12 text-[var(--nav-active-ink)]"
                                : "bg-[var(--surface-inset)] text-[var(--ink-secondary)]"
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

          {/* Quick Platform Routes */}
          {quickLinks.length > 0 && (
            <div className="border-t border-[var(--border-subtle)] pt-4">
              {!isNarrow && (
                <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-widest text-[var(--ink-muted)]">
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
                        className={`group flex items-center rounded-2xl transition-colors duration-150 ${
                          isNarrow
                            ? "h-10 justify-center px-0"
                            : "gap-3 px-3.5 py-2 text-[13.5px]"
                        } ${
                          linkActive
                            ? "nav-active-pill bg-[var(--nav-active-bg)] font-semibold text-[var(--nav-active-ink)]"
                            : "font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-inset)] hover:text-[var(--ink-primary)]"
                        }`}
                      >
                        {Icon && (
                          <Icon
                            className={`h-[18px] w-[18px] shrink-0 ${
                              linkActive
                                ? "text-[var(--nav-active-ink)]"
                                : "text-[var(--ink-muted)] group-hover:text-[var(--ink-primary)]"
                            }`}
                            strokeWidth={linkActive ? 2.1 : 1.75}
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
        <div className="shrink-0 border-t border-[var(--border-subtle)] p-3">
          <div
            className={`flex items-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-2 ${
              isNarrow ? "justify-center" : "gap-2.5"
            }`}
          >
            <div
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--btn-primary-bg)] text-xs font-bold text-[var(--btn-primary-ink)]"
            >
              {initials || "AC"}
            </div>
            {!isNarrow && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-[var(--ink-primary)]">
                  {user?.name || "Account"}
                </p>
                <p className="truncate text-[11px] text-[var(--ink-muted)]">
                  {user?.email || ""}
                </p>
              </div>
            )}
            {!isNarrow && (
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Sign out"
                title="Sign out"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--ink-muted)] transition-colors hover:bg-[var(--accent-negative-bg)] hover:text-[var(--accent-negative-text)]"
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
    <div className="flex min-h-screen w-full flex-1 overflow-x-clip bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      {/* Desktop Clean Persistent Sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-[var(--border-subtle)] bg-[var(--surface-sidebar)] transition-[width] duration-200 md:sticky md:top-0 md:flex md:h-screen md:flex-col ${
          collapsed ? "w-[74px]" : "w-64"
        }`}
      >
        {renderNavContent({ isMobile: false })}
      </aside>

      {/* Mobile Slide-Out Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={`${roleLabel} navigation drawer`}
        >
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-[var(--border-subtle)] bg-[var(--surface-sidebar)] shadow-2xl">
            {renderNavContent({ isMobile: true })}
          </aside>
        </div>
      )}

      {/* Main Content Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean Minimal Sticky Top Bar */}
        <header
          className={`sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 backdrop-blur-md`}
        >
          <div className="flex min-h-16 items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              {/* Mobile brand pill */}
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label={`Open ${roleLabel} menu`}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--btn-primary-bg)] py-1.5 pl-2 pr-3 text-[11px] font-semibold text-[var(--btn-primary-ink)] md:hidden"
              >
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[var(--accent-lime)] text-[9px] font-extrabold text-[#0f1111]">
                  A
                </span>
                <span className="capitalize">{roleLabel}</span>
              </button>

              {(title || subtitle) && (
                <div className="min-w-0">
                  {title && (
                    <h1 className="truncate text-lg font-bold tracking-tight text-[var(--ink-primary)] sm:text-[22px]">
                      {title}
                    </h1>
                  )}
                  {subtitle && (
                    <p className="hidden truncate text-xs text-[var(--ink-muted)] sm:block">
                      {subtitle}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {headerActions}
              <ThemeToggle />
              <div
                title={user?.name || roleLabel}
                aria-hidden="true"
                className="hidden h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface)] text-xs font-bold text-[var(--ink-primary)] sm:flex"
              >
                {initials || "AC"}
              </div>
            </div>
          </div>
        </header>

        {/* Workspace Content */}
        {contentAs === "div" ? (
          <div
            className={
              fullBleed
                ? "flex-1 flex flex-col"
                : "mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-7"
            }
          >
            {children}
          </div>
        ) : (
          <main
            className={
              fullBleed
                ? "flex-1"
                : "mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-7"
            }
          >
            {children}
          </main>
        )}
      </div>
    </div>
  );
}
