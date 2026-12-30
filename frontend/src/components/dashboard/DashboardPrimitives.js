"use client";

import { useEffect, useId, useRef } from "react";
import { ArrowDownRight, ArrowUpRight, X } from "lucide-react";
import { DotSparkline } from "@/components/dashboard/DashboardCharts";

const TONE_STYLES = {
  neutral: {
    wrap: "border-[var(--border-subtle)] bg-[var(--surface-inset)] text-[var(--ink-secondary)]",
    dot: "bg-[var(--ink-muted)]",
  },
  teal: {
    wrap: "border-transparent bg-[var(--accent-positive-bg)] text-[var(--accent-positive-text)]",
    dot: "bg-[var(--accent-lime)]",
  },
  bronze: {
    wrap: "border-transparent bg-[var(--accent-amber-bg)] text-[var(--accent-amber-text)]",
    dot: "bg-[#f59e0b]",
  },
  green: {
    wrap: "border-transparent bg-[var(--accent-positive-bg)] text-[var(--accent-positive-text)]",
    dot: "bg-[var(--accent-lime)]",
  },
  amber: {
    wrap: "border-transparent bg-[var(--accent-amber-bg)] text-[var(--accent-amber-text)]",
    dot: "bg-[#f59e0b]",
  },
  red: {
    wrap: "border-transparent bg-[var(--accent-negative-bg)] text-[var(--accent-negative-text)]",
    dot: "bg-[#f87171]",
  },
  violet: {
    wrap: "border-transparent bg-[var(--accent-blue-bg)] text-[var(--accent-blue-text)]",
    dot: "bg-[#60a5fa]",
  },
  blue: {
    wrap: "border-transparent bg-[var(--accent-blue-bg)] text-[var(--accent-blue-text)]",
    dot: "bg-[#60a5fa]",
  },
};

export function StatusPill({ tone = "neutral", children, className = "" }) {
  const style = TONE_STYLES[tone] || TONE_STYLES.neutral;
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${style.wrap} ${className}`}
    >
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {children}
    </span>
  );
}

/**
 * Clean Finvera + Aurex inspired separated KPI cards:
 * Crisp icon bubble, label, bold tabular value, delta/trend pill, optional dot sparkline.
 */
export function KpiStrip({ items, ariaLabel = "Key metrics" }) {
  return (
    <section
      aria-label={ariaLabel}
      className="grid grid-cols-1 gap-3.5 min-[420px]:grid-cols-2 lg:grid-cols-4 sm:gap-4"
    >
      {items.map((item) => {
        const Icon = item.icon;
        const isNegative = item.trend === "down";
        const hasTrend = item.trend === "up" || item.trend === "down";

        return (
          <article
            key={item.label}
            className="dash-card dash-card-interactive flex min-w-0 flex-col justify-between p-4 sm:p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                {Icon && (
                  <span
                    aria-hidden="true"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] text-[var(--ink-secondary)]"
                  >
                    <Icon className="h-4 w-4" strokeWidth={1.8} />
                  </span>
                )}
                <p className="truncate text-xs font-medium text-[var(--ink-secondary)]">
                  {item.label}
                </p>
              </div>
              {item.badge && (
                <span className="shrink-0 rounded-full bg-[var(--accent-positive-bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-positive-text)]">
                  {item.badge}
                </span>
              )}
            </div>

            <div className="mt-3.5 flex items-end justify-between gap-3">
              <div className="min-w-0">
                <p
                  className={`truncate text-2xl font-bold tracking-tight tabular-nums sm:text-[26px] ${
                    item.valueClassName || "text-[var(--ink-primary)]"
                  }`}
                >
                  {item.value}
                </p>

                {item.subtext && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-[var(--ink-muted)]">
                    {hasTrend && (
                      <span
                        aria-hidden="true"
                        className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
                          isNegative
                            ? "bg-[var(--accent-negative-bg)] text-[var(--accent-negative-text)]"
                            : "bg-[var(--accent-positive-bg)] text-[var(--accent-positive-text)]"
                        }`}
                      >
                        {isNegative ? (
                          <ArrowDownRight className="h-3 w-3" strokeWidth={2.4} />
                        ) : (
                          <ArrowUpRight className="h-3 w-3" strokeWidth={2.4} />
                        )}
                      </span>
                    )}
                    <span className="truncate">{item.subtext}</span>
                  </p>
                )}
              </div>

              {Array.isArray(item.sparkline) && item.sparkline.length > 0 && (
                <DotSparkline
                  values={item.sparkline}
                  color={item.sparklineColor || "var(--accent-dot)"}
                  className="hidden shrink-0 xl:flex"
                />
              )}
            </div>
          </article>
        );
      })}
    </section>
  );
}

export function DashboardTabs({ tabs, activeId, onChange, ariaLabel, idPrefix = "dash" }) {
  const tabRefs = useRef([]);

  function focusAndSelect(index) {
    const nextTab = tabs[index];
    if (!nextTab) return;
    onChange(nextTab.id);
    const el = tabRefs.current[index];
    if (el) {
      el.focus();
      el.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }

  function handleKeyDown(e, index) {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      focusAndSelect((index + 1) % tabs.length);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      focusAndSelect((index - 1 + tabs.length) % tabs.length);
    } else if (e.key === "Home") {
      e.preventDefault();
      focusAndSelect(0);
    } else if (e.key === "End") {
      e.preventDefault();
      focusAndSelect(tabs.length - 1);
    }
  }

  return (
    <div className="border-b border-[var(--border-subtle)]">
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="dash-tablist -mb-px gap-6"
      >
        {tabs.map((tab, index) => {
          const isSelected = tab.id === activeId;
          return (
            <button
              key={tab.id}
              ref={(node) => {
                tabRefs.current[index] = node;
              }}
              type="button"
              role="tab"
              id={`${idPrefix}-tab-${tab.id}`}
              aria-selected={isSelected}
              tabIndex={isSelected ? 0 : -1}
              onClick={(e) => {
                onChange(tab.id);
                e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" });
              }}
              onKeyDown={(e) => handleKeyDown(e, index)}
              className={`dash-tab inline-flex items-center gap-2 whitespace-nowrap pb-3 pt-1 text-sm font-medium transition-colors ${
                isSelected
                  ? "font-semibold text-[var(--ink-primary)]"
                  : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <span>{tab.label}</span>
              {typeof tab.count === "number" && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                    isSelected
                      ? "bg-[var(--nav-active-bg)] text-[var(--nav-active-ink)]"
                      : "bg-[var(--surface-inset)] text-[var(--ink-muted)]"
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] px-6 py-12 text-center">
      {Icon && (
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--surface-inset)] text-[var(--ink-muted)]">
          <Icon className="h-5 w-5" strokeWidth={1.7} aria-hidden="true" />
        </div>
      )}
      <p className="text-sm font-semibold text-[var(--ink-primary)]">{title}</p>
      {description && (
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-[var(--ink-muted)]">
          {description}
        </p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ModalDialog({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = "max-w-xl",
  children,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;

    function handleClose() {
      dialog.returnValue = "";
      onClose();
    }

    dialog.addEventListener("close", handleClose);

    let cleanupPointer = null;
    if (
      typeof HTMLDialogElement !== "undefined" &&
      !("closedBy" in HTMLDialogElement.prototype)
    ) {
      let pressedOutside = false;
      const isOutside = (event) => {
        const rect = dialog.getBoundingClientRect();
        return (
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom
        );
      };
      const onPointerDown = (event) => {
        pressedOutside = isOutside(event);
      };
      const onPointerUp = (event) => {
        if (pressedOutside && isOutside(event)) {
          dialog.close();
        }
        pressedOutside = false;
      };
      dialog.addEventListener("pointerdown", onPointerDown);
      dialog.addEventListener("pointerup", onPointerUp);
      cleanupPointer = () => {
        dialog.removeEventListener("pointerdown", onPointerDown);
        dialog.removeEventListener("pointerup", onPointerUp);
      };
    }

    return () => {
      dialog.removeEventListener("close", handleClose);
      if (cleanupPointer) cleanupPointer();
    };
  }, [onClose]);

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby={titleId}
      className={`dash-dialog m-auto max-h-[88dvh] w-[calc(100%-1.5rem)] ${maxWidthClass} overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface)] p-0 text-[var(--ink-primary)] shadow-2xl`}
    >
      <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] px-6 py-4">
        <div className="min-w-0">
          <h1 id={titleId} className="text-base font-bold text-[var(--ink-primary)]">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">{subtitle}</p>
          )}
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Close dialog"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--ink-muted)] transition hover:bg-[var(--surface-inset)] hover:text-[var(--ink-primary)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div className="overflow-y-auto px-6 py-5">{children}</div>
    </dialog>
  );
}
