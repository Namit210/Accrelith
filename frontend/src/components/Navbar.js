"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, LogOut, Menu, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import AccrelithLogo from "@/components/AccrelithLogo";
import ThemeToggle from "@/components/ThemeToggle";
import { fetchPublicCms, isSafeMediaUrl } from "@/lib/cms";

const DASHBOARD_PATHS = [
  "/investor/dashboard",
  "/borrower/dashboard",
  "/admin/dashboard",
];

const AUTH_PATHS = ["/login", "/register"];

const COMPANY_MENU = [
  { href: "/about", label: "About Us", desc: "Mission, values & platform overview" },
  { href: "/partners", label: "Clients & Partners", desc: "Strategic alliances & collaborations" },
  { href: "/careers", label: "Careers", desc: "Open roles & internship opportunities" },
];

const RESOURCES_MENU = [
  { href: "/blog", label: "Blog & Insights", desc: "Articles, industry updates & news" },
  { href: "/faqs", label: "FAQs", desc: "Quick answers to common questions" },
  { href: "/legal", label: "Privacy & Terms", desc: "Privacy policy, terms & compliance" },
];

export default function Navbar() {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState(null);
  const [announcement, setAnnouncement] = useState({ text: "", url: "/blog" });
  const navContainerRef = useRef(null);

  const isDashboard = DASHBOARD_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  );
  const isAuthPage = AUTH_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchPublicCms("/pages/site_settings", { signal: controller.signal }).then((data) => {
      const content = data?.page?.content;
      if (content?.announcementBar) {
        setAnnouncement({
          text: String(content.announcementBar),
          url: isSafeMediaUrl(content.announcementUrl) ? content.announcementUrl : "/blog",
        });
      }
    });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!openDropdown) return undefined;
    function onKeyDown(e) {
      if (e.key === "Escape") setOpenDropdown(null);
    }
    function onPointerDown(e) {
      if (navContainerRef.current && !navContainerRef.current.contains(e.target)) {
        setOpenDropdown(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [openDropdown]);

  if (isDashboard || (user && !isAuthPage)) {
    return null;
  }

  async function handleLogout() {
    try {
      await logout();
      router.replace("/login");
    } catch (error) {
      console.error("Logout failed:", error);
    }
  }

  const isCurrent = (href) =>
    href === "/"
      ? pathname === "/" || pathname === "/landing"
      : pathname === href || pathname.startsWith(`${href}/`);

  const companyActive = COMPANY_MENU.some((item) => isCurrent(item.href));
  const resourcesActive = RESOURCES_MENU.some((item) => isCurrent(item.href));

  return (
    <header className="sticky top-0 z-50 border-b border-[var(--border-subtle)] bg-[var(--surface)]/92 backdrop-blur-md">
      {announcement.text && !isAuthPage && (
        <div className="bg-[var(--btn-primary-bg)] px-4 py-1.5 text-center text-xs font-medium text-[var(--btn-primary-ink)]">
          <Link href={announcement.url} className="hover:underline">
            {announcement.text} <span aria-hidden="true">→</span>
          </Link>
        </div>
      )}

      <nav
        ref={navContainerRef}
        aria-label="Primary"
        className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6"
      >
        <Link
          href="/"
          className="flex shrink-0 items-center rounded-lg focus-visible:outline-offset-4"
        >
          <AccrelithLogo variant="lockup" tone="auto" size="md" />
        </Link>

        {/* Centered Finvera-style pill navigation */}
        <ul className="hidden items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-1 lg:flex">
          <li>
            <Link
              href="/"
              aria-current={isCurrent("/") ? "page" : undefined}
              className="site-nav-link whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-medium text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
            >
              Home
            </Link>
          </li>

          <li className="relative">
            <button
              type="button"
              aria-expanded={openDropdown === "company"}
              aria-controls="nav-company-menu"
              onClick={() => setOpenDropdown((p) => (p === "company" ? null : "company"))}
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
                companyActive
                  ? "bg-[var(--nav-active-bg)] font-semibold text-[var(--nav-active-ink)]"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <span>Company</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${
                  openDropdown === "company" ? "rotate-180" : ""
                }`}
                aria-hidden="true"
              />
            </button>
            {openDropdown === "company" && (
              <ul
                id="nav-company-menu"
                className="absolute left-0 top-full z-50 mt-2.5 w-72 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-2 shadow-xl"
              >
                {COMPANY_MENU.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={isCurrent(item.href) ? "page" : undefined}
                      onClick={() => setOpenDropdown(null)}
                      className={`block rounded-xl px-3 py-2.5 transition-colors hover:bg-[var(--surface-hover)] ${
                        isCurrent(item.href) ? "bg-[var(--surface-inset)]" : ""
                      }`}
                    >
                      <span className="block text-sm font-semibold text-[var(--ink-primary)]">
                        {item.label}
                      </span>
                      <span className="block text-xs text-[var(--ink-muted)]">{item.desc}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </li>

          <li>
            <Link
              href="/services"
              aria-current={isCurrent("/services") ? "page" : undefined}
              className="site-nav-link whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-medium text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
            >
              Services
            </Link>
          </li>

          <li>
            <Link
              href="/marketplace"
              aria-current={isCurrent("/marketplace") ? "page" : undefined}
              className="site-nav-link whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-medium text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
            >
              Marketplace
            </Link>
          </li>

          <li className="relative">
            <button
              type="button"
              aria-expanded={openDropdown === "resources"}
              aria-controls="nav-resources-menu"
              onClick={() => setOpenDropdown((p) => (p === "resources" ? null : "resources"))}
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
                resourcesActive
                  ? "bg-[var(--nav-active-bg)] font-semibold text-[var(--nav-active-ink)]"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <span>Insights</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${
                  openDropdown === "resources" ? "rotate-180" : ""
                }`}
                aria-hidden="true"
              />
            </button>
            {openDropdown === "resources" && (
              <ul
                id="nav-resources-menu"
                className="absolute left-0 top-full z-50 mt-2.5 w-72 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-2 shadow-xl"
              >
                {RESOURCES_MENU.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={isCurrent(item.href) ? "page" : undefined}
                      onClick={() => setOpenDropdown(null)}
                      className={`block rounded-xl px-3 py-2.5 transition-colors hover:bg-[var(--surface-hover)] ${
                        isCurrent(item.href) ? "bg-[var(--surface-inset)]" : ""
                      }`}
                    >
                      <span className="block text-sm font-semibold text-[var(--ink-primary)]">
                        {item.label}
                      </span>
                      <span className="block text-xs text-[var(--ink-muted)]">{item.desc}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </li>

          <li>
            <Link
              href="/contact"
              aria-current={isCurrent("/contact") ? "page" : undefined}
              className="site-nav-link whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-medium text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
            >
              Contact
            </Link>
          </li>
        </ul>

        {/* Right Action Controls */}
        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggle />

          {loading ? (
            <span className="text-xs text-[var(--ink-muted)]" aria-live="polite">
              ...
            </span>
          ) : user ? (
            <button
              type="button"
              onClick={handleLogout}
              className="btn-m3-outlined px-3.5 py-1.5 text-xs sm:text-sm"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Logout
            </button>
          ) : (
            <>
              <Link
                href="/login"
                className="hidden whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-inset)] hover:text-[var(--ink-primary)] sm:inline-flex sm:px-4 sm:py-2 sm:text-sm"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="btn-m3-primary whitespace-nowrap px-4 py-2 text-xs sm:px-5 sm:text-sm"
              >
                Get started
              </Link>
            </>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-site-menu"
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--ink-primary)] lg:hidden"
          >
            {mobileOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </nav>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div
          id="mobile-site-menu"
          className="border-t border-[var(--border-subtle)] bg-[var(--surface)] px-4 pb-5 pt-3 shadow-lg lg:hidden"
        >
          <div className="grid grid-cols-2 gap-1.5 text-sm font-medium text-[var(--ink-secondary)]">
            {[
              { href: "/", label: "Home" },
              { href: "/about", label: "About Us" },
              { href: "/services", label: "Services" },
              { href: "/marketplace", label: "Marketplace" },
              { href: "/blog", label: "Blog & Insights" },
              { href: "/careers", label: "Careers" },
              { href: "/partners", label: "Clients & Partners" },
              { href: "/faqs", label: "FAQs" },
              { href: "/contact", label: "Contact Us" },
              { href: "/legal", label: "Privacy & Terms" },
              { href: "/data-room", label: "Data Rooms" },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isCurrent(item.href) ? "page" : undefined}
                onClick={() => setMobileOpen(false)}
                className={`rounded-xl px-3 py-2.5 transition-colors ${
                  isCurrent(item.href)
                    ? "bg-[var(--nav-active-bg)] font-semibold text-[var(--nav-active-ink)]"
                    : "hover:bg-[var(--surface-inset)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </div>
          {!user && (
            <div className="mt-4 flex gap-2 border-t border-[var(--border-subtle)] pt-4 sm:hidden">
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="btn-m3-outlined flex-1 py-2 text-xs"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                onClick={() => setMobileOpen(false)}
                className="btn-m3-primary flex-1 py-2 text-xs"
              >
                Get started
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
