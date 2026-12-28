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
    card: "border-emerald-300/40 bg-[linear-gradient(135deg,_#059669_0%,_#0d9488_100%)] text-white shadow-[0_16px_36px_-10px_rgba(5,150,105,0.55)]",
    iconWrap: "bg-white/20 text-white",
    bar: "bg-emerald-200",
    Icon: CheckCircle2,
    role: "status",
  },
  error: {
    card: "border-rose-300/40 bg-[linear-gradient(135deg,_#e11d48_0%,_#b91c1c_100%)] text-white shadow-[0_16px_36px_-10px_rgba(225,29,72,0.55)]",
    iconWrap: "bg-white/20 text-white",
    bar: "bg-rose-200",
    Icon: AlertCircle,
    role: "alert",
  },
  warning: {
    card: "border-amber-200/50 bg-[linear-gradient(135deg,_#f59e0b_0%,_#c2640c_100%)] text-white shadow-[0_16px_36px_-10px_rgba(217,119,6,0.52)]",
    iconWrap: "bg-white/20 text-white",
    bar: "bg-amber-100",
    Icon: AlertTriangle,
    role: "status",
  },
  info: {
    card: "border-violet-200/45 bg-[linear-gradient(135deg,_#6d4aff_0%,_#0284c7_100%)] text-white shadow-[0_16px_36px_-10px_rgba(109,74,255,0.52)]",
    iconWrap: "bg-white/20 text-white",
    bar: "bg-violet-200",
    Icon: Info,
    role: "status",
  },
  payout: {
    card: "border-indigo-200/45 bg-[linear-gradient(135deg,_#6366f1_0%,_#4338ca_100%)] text-white shadow-[0_16px_36px_-10px_rgba(99,102,241,0.55)]",
    iconWrap: "bg-white/20 text-white",
    bar: "bg-indigo-200",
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
            <p className="text-xs font-semibold leading-snug">{toast.title}</p>
          )}
          <p className={`text-xs leading-relaxed ${toast.title ? "mt-0.5 opacity-90" : "font-medium"}`}>
            {toast.message}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onDismiss(toast.id)}
          aria-label="Dismiss notification"
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white/75 transition hover:bg-white/20 hover:text-white"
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
