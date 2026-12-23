"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import AccrelithLogo from "@/components/AccrelithLogo";

const DASHBOARD_BY_ROLE = {
  investor: "/investor/dashboard",
  borrower: "/borrower/dashboard",
  admin: "/admin/dashboard",
};

const DEMO_ACCOUNTS = [
  {
    id: "investor",
    label: "Demo Investor",
    email: "investor@credifi.demo",
    password: "DemoPassword123!",
  },
  {
    id: "borrower",
    label: "Demo Borrower",
    email: "borrower@credifi.demo",
    password: "DemoPassword123!",
  },
  {
    id: "admin",
    label: "Demo Admin",
    email: "admin@credifi.demo",
    password: "DemoPassword123!",
  },
];

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshUser } = useAuth();

  const demoParam = searchParams.get("demo");
  const matchedDemo = DEMO_ACCOUNTS.find((a) => a.id === demoParam);

  const [formData, setFormData] = useState({
    email: matchedDemo?.email || "",
    password: matchedDemo?.password || "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function handleChange(e) {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    if (error) setError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      await apiFetch("/auth/login", {
        method: "POST",
        body: JSON.stringify(formData),
      });

      const loggedInUser = await refreshUser();
      if (!loggedInUser) {
        throw new Error("Login succeeded but session verification failed.");
      }

      router.push(DASHBOARD_BY_ROLE[loggedInUser.role] || "/marketplace");
    } catch (err) {
      setError(err.message || "Invalid email or password");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex flex-1 items-center justify-center bg-[radial-gradient(ellipse_at_top,_#e7dcff_0%,_#f5f1ff_45%,_#faf9fd_100%)] px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-[#ececf1] bg-white p-8 shadow-[0_20px_50px_rgba(20,20,22,0.06)]">
        <div className="mb-6 flex justify-center border-b border-[#f0f1f5] pb-5">
          <AccrelithLogo variant="full" size="sm" />
        </div>
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-semibold text-[#141416]">Sign in</h1>
          <p className="mt-2 text-sm text-[#5c5f66]">
            Access your Accrelith account.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5" aria-label="Sign in form">
          <div>
            <label
              htmlFor="login-email"
              className="mb-1.5 block text-sm font-medium text-[#5c5f66]"
            >
              Email Address <span aria-hidden="true" className="text-[#c5221f]">*</span>
            </label>
            <input
              id="login-email"
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              required
              autoComplete="email"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-invalid={Boolean(error) || undefined}
              placeholder="you@example.com"
              className="w-full rounded-2xl border border-[#e2e2ea] bg-[#faf9fd] px-4 py-3 text-base text-[#141416]"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="login-password"
                className="block text-sm font-medium text-[#5c5f66]"
              >
                Password <span aria-hidden="true" className="text-[#c5221f]">*</span>
              </label>
              <button
                type="button"
                aria-pressed={showPassword}
                onClick={() => setShowPassword((prev) => !prev)}
                className="text-xs font-medium text-[#5e3bee] hover:underline"
              >
                {showPassword ? "Hide password" : "Show password"}
              </button>
            </div>

            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              name="password"
              value={formData.password}
              onChange={handleChange}
              required
              autoComplete="current-password"
              aria-invalid={Boolean(error) || undefined}
              placeholder="Enter your password"
              className="w-full rounded-2xl border border-[#e2e2ea] bg-[#faf9fd] px-4 py-3 text-base text-[#141416]"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-2xl border border-[#f6aea9] bg-[#fce8e6] p-3 text-sm text-[#c5221f]"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-[#141416] py-3 text-sm font-medium text-white transition hover:bg-[#2a2a30] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>

        {/* Quick-fill demo helper */}
        <section
          aria-label="Prototype demo accounts"
          className="mt-6 rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-4"
        >
          <p className="text-xs font-medium uppercase tracking-wide text-[#5c5f66]">
            Quick-Fill Demo Accounts (Seeded)
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {DEMO_ACCOUNTS.map((acct) => (
              <button
                key={acct.email}
                type="button"
                onClick={() => {
                  setFormData({ email: acct.email, password: acct.password });
                  setError("");
                }}
                className="rounded-full border border-[#e2e2ea] bg-white px-3.5 py-1.5 text-xs font-medium text-[#141416] transition hover:border-[#623cea] hover:bg-[#f2ecff] hover:text-[#4b29d6]"
              >
                {acct.label}
              </button>
            ))}
          </div>
        </section>

        <p className="mt-6 text-center text-sm text-[#5c5f66]">
          Don&apos;t have an account?{" "}
          <Link href="/register" className="font-medium text-[#5e3bee] hover:underline">
            Register
          </Link>
        </p>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <main className="flex flex-1 items-center justify-center bg-[#f8f9fa] px-4 py-12 text-sm text-[#444746]">
          Loading sign in...
        </main>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}
