"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import AccrelithLogo from "@/components/AccrelithLogo";

const DASHBOARD_PATHS = [
  "/investor/dashboard",
  "/borrower/dashboard",
  "/admin/dashboard",
];

const AUTH_PATHS = ["/login", "/register"];

export default function Navbar() {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const isDashboard = DASHBOARD_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  );
  const isAuthPage = AUTH_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  );

  // Every logged-in page (dashboards, Marketplace, Data Room, Features) uses the colorful Sidebar shell.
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

  return (
    <header className="sticky top-0 z-50 border-b border-[#ececf1]/80 bg-white/85 backdrop-blur-md">
      <nav
        aria-label="Primary"
        className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6"
      >
        <Link
          href="/"
          className="flex shrink-0 items-center rounded-lg transition-transform duration-150 hover:scale-[1.02] focus-visible:outline-offset-4"
        >
          <AccrelithLogo variant="lockup" size="md" />
        </Link>

        {/* Ultra-minimal right action bar (logo + Sign in / Get started) */}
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
                className="whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium text-[#5c5f66] transition-colors hover:bg-[#f7f4ff] hover:text-[#141416] sm:px-4 sm:py-2 sm:text-sm"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="btn-m3-primary whitespace-nowrap px-4 py-1.5 text-xs sm:px-5 sm:py-2 sm:text-sm"
              >
                Get started
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
