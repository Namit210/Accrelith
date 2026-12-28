"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, LogOut, Menu, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import AccrelithLogo from "@/components/AccrelithLogo";
import { fetchPublicCms, isSafeMediaUrl } from "@/lib/cms";

const DASHBOARD_PATHS = [
  "/investor/dashboard",
  "/borrower/dashboard",
  "/admin/dashboard",
];

const AUTH_PATHS = ["/login", "/register"];

const COMPANY_MENU = [
  { href: "/about", label: "About Us", desc: "Mission, team, achievements & journey" },
  { href: "/partners", label: "Clients & Partners", desc: "Strategic alliances & collaborations" },
  { href: "/testimonials", label: "Testimonials & Reviews", desc: "Customer stories & verified ratings" },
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

  // Logged-in users on portal pages & public shared routes use the sidebar shell.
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
    <header className="sticky top-0 z-50 border-b border-[#ececf1]/90 bg-white/92 backdrop-blur-md">
      {announcement.text && !isAuthPage && (
        <div className="bg-[linear-gradient(90deg,_#151226_0%,_#381e78_55%,_#5e3bee_100%)] px-4 py-1.5 text-center text-xs font-medium text-white">
          <Link href={announcement.url} className="hover:underline">
            {announcement.text} <span aria-hidden="true">→</span>
          </Link>
        </div>
      )}

      <nav
        ref={navContainerRef}
        aria-label="Primary"
        className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6"
      >
        <Link
          href="/"
          className="flex shrink-0 items-center rounded-lg transition-transform duration-150 hover:scale-[1.02] focus-visible:outline-offset-4"
        >
          <AccrelithLogo variant="lockup" size="md" />
        </Link>

        {/* Desktop Primary Links */}
        <ul className="hidden items-center gap-1 lg:flex">
          <li>
            <Link
              href="/"
              aria-current={isCurrent("/") ? "page" : undefined}
              className="site-nav-link whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-medium text-[#4b4e57] transition-colors hover:bg-[#f7f4ff] hover:text-[#141416]"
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
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors hover:bg-[#f7f4ff] hover:text-[#141416] ${
                companyActive ? "bg-[#f2ecff] text-[#4b29d6]" : "text-[#4b4e57]"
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
                className="absolute left-0 top-full z-50 mt-2 w-72 rounded-2xl border border-[#e6e2f5] bg-white p-2 shadow-[0_20px_50px_-14px_rgba(36,25,74,0.22)]"
              >
                {COMPANY_MENU.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={isCurrent(item.href) ? "page" : undefined}
                      onClick={() => setOpenDropdown(null)}
                      className={`block rounded-xl px-3 py-2.5 transition-colors hover:bg-[#f5f1ff] ${
                        isCurrent(item.href) ? "bg-[#f2ecff]" : ""
                      }`}
                    >
                      <span className="block text-sm font-semibold text-[#141416]">
                        {item.label}
                      </span>
                      <span className="block text-xs text-[#6d6f78]">{item.desc}</span>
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
              className="site-nav-link whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-medium text-[#4b4e57] transition-colors hover:bg-[#f7f4ff] hover:text-[#141416]"
            >
              Services
            </Link>
          </li>

          <li>
            <Link
              href="/marketplace"
              aria-current={isCurrent("/marketplace") ? "page" : undefined}
              className="site-nav-link whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-medium text-[#4b4e57] transition-colors hover:bg-[#f7f4ff] hover:text-[#141416]"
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
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors hover:bg-[#f7f4ff] hover:text-[#141416] ${
                resourcesActive ? "bg-[#f2ecff] text-[#4b29d6]" : "text-[#4b4e57]"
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
                className="absolute left-0 top-full z-50 mt-2 w-72 rounded-2xl border border-[#e6e2f5] bg-white p-2 shadow-[0_20px_50px_-14px_rgba(36,25,74,0.22)]"
              >
                {RESOURCES_MENU.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={isCurrent(item.href) ? "page" : undefined}
                      onClick={() => setOpenDropdown(null)}
                      className={`block rounded-xl px-3 py-2.5 transition-colors hover:bg-[#f5f1ff] ${
                        isCurrent(item.href) ? "bg-[#f2ecff]" : ""
                      }`}
                    >
                      <span className="block text-sm font-semibold text-[#141416]">
                        {item.label}
                      </span>
                      <span className="block text-xs text-[#6d6f78]">{item.desc}</span>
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
              className="site-nav-link whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-medium text-[#4b4e57] transition-colors hover:bg-[#f7f4ff] hover:text-[#141416]"
            >
              Contact
            </Link>
          </li>
        </ul>

        {/* Right Action Controls */}
        <div className="flex shrink-0 items-center gap-2">
          {loading ? (
            <span className="text-xs text-[#757882]" aria-live="polite">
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
                className="hidden whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium text-[#5c5f66] transition-colors hover:bg-[#f7f4ff] hover:text-[#141416] sm:inline-flex sm:px-4 sm:py-2 sm:text-sm"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="btn-m3-primary whitespace-nowrap px-3.5 py-1.5 text-xs sm:px-5 sm:py-2 sm:text-sm"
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
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#e2e2ea] bg-white text-[#141416] lg:hidden"
          >
            {mobileOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </nav>

      {/* Mobile Interconnected Navigation Drawer */}
      {mobileOpen && (
        <div
          id="mobile-site-menu"
          className="border-t border-[#ececf1] bg-white px-4 pb-5 pt-3 shadow-lg lg:hidden"
        >
          <div className="grid grid-cols-2 gap-1.5 text-sm font-medium text-[#343740]">
            {[
              { href: "/", label: "Home" },
              { href: "/about", label: "About Us" },
              { href: "/services", label: "Services" },
              { href: "/marketplace", label: "Marketplace" },
              { href: "/blog", label: "Blog & Insights" },
              { href: "/careers", label: "Careers" },
              { href: "/partners", label: "Clients & Partners" },
              { href: "/testimonials", label: "Testimonials" },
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
                    ? "bg-[#f2ecff] font-semibold text-[#4b29d6]"
                    : "hover:bg-[#f7f4ff]"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </div>
          {!user && (
            <div className="mt-4 flex gap-2 border-t border-[#ececf1] pt-4 sm:hidden">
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
