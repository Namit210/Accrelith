"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

const STORAGE_KEY = "color-scheme";
const CHANGE_EVENT = "credifi-color-scheme-change";

function getSystemScheme() {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function getStoredScheme() {
  if (typeof window === "undefined") return null;
  try {
    const val = window.localStorage.getItem(STORAGE_KEY);
    return val === "light" || val === "dark" ? val : null;
  } catch {
    return null;
  }
}

function applyMetaScheme(value) {
  if (typeof document === "undefined") return;
  let meta = document.querySelector('meta[name="color-scheme"]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "color-scheme";
    document.head.appendChild(meta);
  }
  meta.content = value === "light" || value === "dark" ? value : "light dark";
}

function subscribeTheme(callback) {
  if (typeof window === "undefined") return () => {};
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const onChange = () => callback();
  const onStorage = (e) => {
    if (e.key === STORAGE_KEY || e.key === null) {
      applyMetaScheme(getStoredScheme() ?? "light dark");
      callback();
    }
  };
  media.addEventListener("change", onChange);
  window.addEventListener("storage", onStorage);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    media.removeEventListener("change", onChange);
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function getThemeSnapshot() {
  return getStoredScheme() ?? getSystemScheme();
}

function getServerSnapshot() {
  return "server";
}

/**
 * Two-state theme toggle following the standard color-scheme meta model:
 * - Unset ("light dark") follows the OS preference automatically.
 * - Toggling stores an explicit literal override ONLY when it differs from OS;
 *   when returning to the OS preference, the stored entry is removed.
 */
export default function ThemeToggle({ className = "", showLabel = false }) {
  const snapshot = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerSnapshot
  );

  // Sync <meta name="color-scheme"> on mount without triggering setState
  useEffect(() => {
    applyMetaScheme(getStoredScheme() ?? "light dark");
  }, []);

  function handleToggle() {
    const system = getSystemScheme();
    const current = getStoredScheme() ?? system;
    const target = current === "dark" ? "light" : "dark";

    try {
      if (target === system) {
        window.localStorage.removeItem(STORAGE_KEY);
        applyMetaScheme("light dark");
      } else {
        window.localStorage.setItem(STORAGE_KEY, target);
        applyMetaScheme(target);
      }
    } catch {
      applyMetaScheme(target);
    }

    window.dispatchEvent(new Event(CHANGE_EVENT));
  }

  const mounted = snapshot !== "server";
  const isDark = snapshot === "dark";
  const label = isDark ? "Switch to light mode" : "Switch to dark mode";

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={mounted ? label : "Toggle color theme"}
      aria-pressed={mounted ? isDark : undefined}
      title={mounted ? label : "Toggle color theme"}
      className={`theme-toggle inline-flex items-center justify-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-hover)] ${
        showLabel ? "h-9 px-3.5 text-xs font-medium" : "h-9 w-9"
      } ${className}`}
    >
      {mounted ? (
        isDark ? (
          <Sun className="h-4 w-4 text-[var(--accent-lime)]" strokeWidth={1.9} aria-hidden="true" />
        ) : (
          <Moon className="h-4 w-4 text-[var(--ink-secondary)]" strokeWidth={1.9} aria-hidden="true" />
        )
      ) : (
        <Sun className="h-4 w-4 opacity-0" aria-hidden="true" />
      )}
      {showLabel && (
        <span>{mounted ? (isDark ? "Light mode" : "Dark mode") : "Theme"}</span>
      )}
    </button>
  );
}
