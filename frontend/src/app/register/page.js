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
};

function RegisterFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshUser } = useAuth();

  const initialEmail = searchParams.get("email") || "";
  const roleParam = searchParams.get("role");
  const initialRole =
    roleParam === "borrower" || roleParam === "investor" ? roleParam : "investor";

  const [formData, setFormData] = useState({
    name: "",
    email: initialEmail,
    password: "",
    role: initialRole,
  });

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  function handleChange(e) {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    if (error) setError("");
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: "" }));
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setFieldErrors({});

    try {
      const data = await apiFetch("/auth/register", {
        method: "POST",
        body: JSON.stringify(formData),
      });

      const loggedInUser = await refreshUser();
      const targetRole = loggedInUser?.role || data.user?.role || "investor";
      router.push(DASHBOARD_BY_ROLE[targetRole] || "/marketplace");
    } catch (err) {
      setError(err.message || "Registration failed");
      if (err.errors) {
        setFieldErrors(err.errors);
      }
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
          <h1 className="text-3xl font-semibold text-[#1f1f1f]">Create Account</h1>
          <p className="mt-2 text-sm text-[#444746]">
            Register a demo Investor or Borrower account on Accrelith.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5" aria-label="Registration form">
          <div>
            <label
              htmlFor="register-name"
              className="mb-1.5 block text-sm font-medium text-[#444746]"
            >
              Full Name <span aria-hidden="true" className="text-[#c5221f]">*</span>
            </label>
            <input
              id="register-name"
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              required
              minLength={2}
              autoComplete="name"
              aria-invalid={Boolean(fieldErrors.name) || undefined}
              placeholder="Enter your full name"
              className="w-full rounded-xl border border-[#dadce0] bg-white px-4 py-3 text-base text-[#1f1f1f]"
            />
          </div>

          <div>
            <label
              htmlFor="register-email"
              className="mb-1.5 block text-sm font-medium text-[#444746]"
            >
              Email Address <span aria-hidden="true" className="text-[#c5221f]">*</span>
            </label>
            <input
              id="register-email"
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              required
              autoComplete="email"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-invalid={Boolean(fieldErrors.email) || undefined}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-[#dadce0] bg-white px-4 py-3 text-base text-[#1f1f1f]"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="register-password"
                className="block text-sm font-medium text-[#444746]"
              >
                Password <span aria-hidden="true" className="text-[#c5221f]">*</span>
              </label>
              <button
                type="button"
                aria-pressed={showPassword}
                onClick={() => setShowPassword((prev) => !prev)}
                className="text-xs font-medium text-[#0b57d0] hover:underline"
              >
                {showPassword ? "Hide password" : "Show password"}
              </button>
            </div>
            <p id="register-password-hint" className="mb-1.5 text-xs text-[#5f6368]">
              Minimum 8 characters.
            </p>
            <input
              id="register-password"
              type={showPassword ? "text" : "password"}
              name="password"
              value={formData.password}
              onChange={handleChange}
              required
              minLength={8}
              autoComplete="new-password"
              aria-describedby="register-password-hint"
              aria-invalid={Boolean(fieldErrors.password) || undefined}
              placeholder="At least 8 characters"
              className="w-full rounded-xl border border-[#dadce0] bg-white px-4 py-3 text-base text-[#1f1f1f]"
            />
          </div>

          <div>
            <label
              htmlFor="register-role"
              className="mb-1.5 block text-sm font-medium text-[#444746]"
            >
              Account Role
            </label>
            <select
              id="register-role"
              name="role"
              value={formData.role}
              onChange={handleChange}
              className="w-full rounded-xl border border-[#dadce0] bg-white px-4 py-3 text-base text-[#1f1f1f]"
            >
              <option value="investor">Investor</option>
              <option value="borrower">Borrower</option>
            </select>
            <p className="mt-1.5 text-xs text-[#5f6368]">
              An account role in this demo does not establish legal investor
              eligibility or KYC approval.
            </p>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-[#f6aea9] bg-[#fce8e6] p-3 text-sm text-[#c5221f]"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-[#141416] py-3 text-sm font-medium text-white transition hover:bg-[#2a2a30] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "Creating Account..." : "Create Account"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#444746]">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-[#5e3bee] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <main className="flex flex-1 items-center justify-center bg-[#f8f9fa] px-4 py-12 text-sm text-[#444746]">
          Loading registration...
        </main>
      }
    >
      <RegisterFormContent />
    </Suspense>
  );
}
