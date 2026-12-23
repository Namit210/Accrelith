"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import AccrelithLogo from "@/components/AccrelithLogo";

const DASHBOARD_BY_ROLE = {
  investor: "/investor/dashboard",
  borrower: "/borrower/dashboard",
  admin: "/admin/dashboard",
};

export default function Navbar() {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  async function handleLogout() {
    try {
      await logout();
      setMenuOpen(false);
      router.replace("/login");
    } catch (error) {
      console.error("Logout failed:", error);
    }
  }

  const navItems = [
    { href: "/landing", label: "Features" },
    { href: "/marketplace", label: "Marketplace" },
    { href: "/data-room", label: "Data Room" },
    { href: "/investor/dashboard", label: "Portfolio" },
    { href: "/borrower/dashboard", label: "Borrow" },
  ];

  if (user?.role === "admin") {
    navItems.push({ href: "/admin/dashboard", label: "Admin" });
  }

  function isActive(href) {
    if (href === "/landing") {
      return pathname === "/" || pathname === "/landing";
    }
    if (href === "/marketplace") {
      return (
        pathname === "/marketplace" ||
        (pathname.startsWith("/marketplace/") && !pathname.endsWith("/data-room"))
      );
    }
    if (href === "/data-room") {
      return pathname === "/data-room" || pathname.endsWith("/data-room");
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const dashboardHref = user ? DASHBOARD_BY_ROLE[user.role] || "/marketplace" : null;

  return (
    <header className="sticky top-0 z-50 border-b border-[#ececf1] bg-white/90 backdrop-blur">
      <nav
        aria-label="Primary"
        className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-3.5 sm:px-6"
      >
        <div className="flex items-center gap-2.5">
          <Link
            href="/"
            className="flex items-center rounded-lg focus-visible:outline-offset-4"
          >
            <AccrelithLogo variant="lockup" size="md" />
          </Link>
          <span className="hidden rounded-full bg-[#f2ecff] px-2.5 py-0.5 text-[11px] font-medium text-[#5e3bee] sm:inline-block">
            Demo
          </span>
        </div>

        {/* Desktop navigation */}
        <ul className="hidden items-center gap-1 md:flex">
          {navItems.map((item) => {
            const active = isActive(item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex items-center rounded-full px-4 py-2 text-sm font-medium transition ${
                    active
                      ? "bg-[#f2ecff] text-[#4b29d6]"
                      : "text-[#5c5f66] hover:bg-[#f7f5fc] hover:text-[#141416]"
                  }`}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>

        {/* Desktop Auth Controls + Mobile Menu Button */}
        <div className="flex items-center gap-2.5">
          {loading ? (
            <span className="text-xs text-[#5c5f66]" aria-live="polite">
              Checking session...
            </span>
          ) : user ? (
            <div className="hidden items-center gap-2.5 md:flex">
              <div className="flex items-center gap-2 rounded-full border border-[#ececf1] bg-[#faf9fd] py-1 pl-3 pr-2">
                <span className="text-xs font-medium text-[#141416]">{user.name}</span>
                <span className="rounded-full bg-[#f2ecff] px-2 py-0.5 text-[11px] font-medium capitalize text-[#5e3bee]">
                  {user.role}
                </span>
              </div>

              {dashboardHref && (
                <Link
                  href={dashboardHref}
                  className="rounded-full bg-[#141416] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#2a2a30]"
                >
                  Console
                </Link>
              )}

              <button
                type="button"
                onClick={handleLogout}
                className="rounded-full border border-[#e2e2ea] bg-white px-4 py-2 text-sm font-medium text-[#5c5f66] transition hover:bg-[#f7f5fc] hover:text-[#141416]"
              >
                Logout
              </button>
            </div>
          ) : (
            <div className="hidden items-center gap-2 md:flex">
              <Link
                href="/login"
                className="rounded-full px-4 py-2 text-sm font-medium text-[#5c5f66] transition hover:bg-[#f7f5fc] hover:text-[#141416]"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="rounded-full bg-[#141416] px-5 py-2 text-sm font-medium text-white transition hover:bg-[#2a2a30]"
              >
                Get started
              </Link>
            </div>
          )}

          <button
            type="button"
            aria-expanded={menuOpen}
            aria-controls="primary-mobile-menu"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="inline-flex min-h-[40px] items-center rounded-full border border-[#e2e2ea] px-4 py-1.5 text-sm font-medium text-[#5c5f66] hover:bg-[#f7f5fc] md:hidden"
          >
            {menuOpen ? "Close" : "Menu"}
          </button>
        </div>
      </nav>

      {/* Mobile Navigation Drawer */}
      {menuOpen && (
        <div
          id="primary-mobile-menu"
          className="border-t border-[#ececf1] bg-white px-5 py-4 md:hidden"
        >
          <ul className="space-y-1">
            {navItems.map((item) => {
              const active = isActive(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setMenuOpen(false)}
                    className={`block rounded-full px-4 py-2.5 text-sm font-medium ${
                      active
                        ? "bg-[#f2ecff] text-[#4b29d6]"
                        : "text-[#5c5f66] hover:bg-[#f7f5fc]"
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="mt-4 border-t border-[#ececf1] pt-4">
            {loading ? (
              <p className="text-sm text-[#5c5f66]">Checking session...</p>
            ) : user ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-[#141416]">{user.name}</p>
                    <p className="text-xs capitalize text-[#5c5f66]">{user.role} account</p>
                  </div>
                  {dashboardHref && (
                    <Link
                      href={dashboardHref}
                      onClick={() => setMenuOpen(false)}
                      className="rounded-full bg-[#141416] px-4 py-2 text-sm font-medium text-white"
                    >
                      Console
                    </Link>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full rounded-full border border-[#e2e2ea] px-4 py-2.5 text-sm font-medium text-[#5c5f66] hover:bg-[#f7f5fc]"
                >
                  Logout
                </button>
              </div>
            ) : (
              <div className="flex gap-2.5">
                <Link
                  href="/login"
                  onClick={() => setMenuOpen(false)}
                  className="flex-1 rounded-full border border-[#e2e2ea] px-4 py-2.5 text-center text-sm font-medium text-[#141416]"
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMenuOpen(false)}
                  className="flex-1 rounded-full bg-[#141416] px-4 py-2.5 text-center text-sm font-medium text-white"
                >
                  Get started
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
