"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
} from "lucide-react";

const ToastContext = createContext(null);

const TOAST_STYLES = {
  success: {
    card: "border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--ink-primary)] shadow-[0_16px_40px_-12px_rgba(0,0,0,0.3)]",
    iconWrap: "bg-[var(--accent-positive-bg)] text-[var(--accent-positive-text)]",
    bar: "bg-[var(--accent-lime)]",
    Icon: CheckCircle2,
    role: "status",
  },
  error: {
    card: "border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--ink-primary)] shadow-[0_16px_40px_-12px_rgba(0,0,0,0.3)]",
    iconWrap: "bg-[var(--accent-negative-bg)] text-[var(--accent-negative-text)]",
    bar: "bg-[#f87171]",
    Icon: AlertCircle,
    role: "alert",
  },
  warning: {
    card: "border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--ink-primary)] shadow-[0_16px_40px_-12px_rgba(0,0,0,0.3)]",
    iconWrap: "bg-[var(--accent-amber-bg)] text-[var(--accent-amber-text)]",
    bar: "bg-[#f59e0b]",
    Icon: AlertTriangle,
    role: "status",
  },
  info: {
    card: "border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--ink-primary)] shadow-[0_16px_40px_-12px_rgba(0,0,0,0.3)]",
    iconWrap: "bg-[var(--accent-blue-bg)] text-[var(--accent-blue-text)]",
    bar: "bg-[#60a5fa]",
    Icon: Info,
    role: "status",
  },
  payout: {
    card: "border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--ink-primary)] shadow-[0_16px_40px_-12px_rgba(0,0,0,0.3)]",
    iconWrap: "bg-[var(--accent-positive-bg)] text-[var(--accent-positive-text)]",
    bar: "bg-[var(--accent-lime)]",
    Icon: CheckCircle2,
    role: "status",
  },
};

function ToastItem({ toast, onDismiss }) {
  const [paused, setPaused] = useState(false);
  const timerRef = useRef(null);
  const remainingRef = useRef(toast.duration);
  const startedAtRef = useRef(0);

  const style = TOAST_STYLES[toast.type] || TOAST_STYLES.info;
  const Icon = style.Icon;

  useEffect(() => {
    if (paused) {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (startedAtRef.current) {
        remainingRef.current = Math.max(
          400,
          remainingRef.current - (Date.now() - startedAtRef.current)
        );
      }
      return undefined;
    }

    startedAtRef.current = Date.now();
    timerRef.current = setTimeout(() => {
      onDismiss(toast.id);
    }, remainingRef.current);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [paused, toast.id, onDismiss]);

  return (
    <div
      role={style.role}
      aria-live={toast.type === "error" ? "assertive" : "polite"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={`toast-float pointer-events-auto relative w-full overflow-hidden rounded-2xl border backdrop-blur-md ${style.card}`}
    >
      <div className="flex items-start gap-3 px-4 py-3.5">
        <span
          aria-hidden="true"
          className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${style.iconWrap}`}
        >
          <Icon className="h-4 w-4" strokeWidth={2.2} />
        </span>

        <div className="min-w-0 flex-1 pt-0.5">
          {toast.title && (
            <p className="text-xs font-semibold leading-snug text-[var(--ink-primary)]">{toast.title}</p>
          )}
          <p className={`text-xs leading-relaxed text-[var(--ink-secondary)] ${toast.title ? "mt-0.5" : "font-medium"}`}>
            {toast.message}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onDismiss(toast.id)}
          aria-label="Dismiss notification"
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[var(--ink-muted)] transition hover:bg-[var(--surface-inset)] hover:text-[var(--ink-primary)]"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Auto-dismiss countdown bar */}
      <div
        aria-hidden="true"
        className={`toast-progress h-0.5 origin-left ${style.bar}`}
        style={{
          animationDuration: `${toast.duration}ms`,
          animationPlayState: paused ? "paused" : "running",
        }}
      />
    </div>
  );
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const counterRef = useRef(0);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((message, { type = "info", title = "", duration = 4500 } = {}) => {
    if (!message) return;
    const id = `toast-${Date.now()}-${++counterRef.current}`;
    setToasts((prev) => [...prev.slice(-3), { id, message: String(message), type, title, duration }]);
  }, []);

  const api = useMemo(
    () => ({
      showToast,
      dismissToast,
      success: (message, opts) => showToast(message, { ...opts, type: "success" }),
      error: (message, opts) => showToast(message, { ...opts, type: "error", duration: opts?.duration ?? 5500 }),
      warning: (message, opts) => showToast(message, { ...opts, type: "warning" }),
      info: (message, opts) => showToast(message, { ...opts, type: "info" }),
      payout: (message, opts) => showToast(message, { ...opts, type: "payout" }),
    }),
    [showToast, dismissToast]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-label="Notifications"
        className="pointer-events-none fixed inset-x-4 bottom-4 z-[100] flex flex-col gap-2.5 sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-full sm:max-w-sm"
      >
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={dismissToast} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      showToast: () => {},
      dismissToast: () => {},
      success: () => {},
      error: () => {},
      warning: () => {},
      info: () => {},
      payout: () => {},
    };
  }
  return ctx;
}
