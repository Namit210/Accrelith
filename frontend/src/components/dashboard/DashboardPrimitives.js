"use client";

import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";

const TONE_STYLES = {
  neutral: {
    wrap: "border-[#e6e6eb] bg-[#f7f7fa] text-[#5c5f66]",
    dot: "bg-[#8c9099]",
  },
  teal: {
    wrap: "border-[#d8ccff] bg-[#f2ecff] text-[#4b29d6]",
    dot: "bg-[#6d4aff]",
  },
  bronze: {
    wrap: "border-[#f3dfa9] bg-[#fffbeb] text-[#9a5700]",
    dot: "bg-[#f59e0b]",
  },
  green: {
    wrap: "border-[#c4e5d3] bg-[#edf9f2] text-[#146c43]",
    dot: "bg-[#10b981]",
  },
  amber: {
    wrap: "border-[#f3dfa9] bg-[#fffbeb] text-[#9a5700]",
    dot: "bg-[#f59e0b]",
  },
  red: {
    wrap: "border-[#f5c6c3] bg-[#fef2f2] text-[#b91c1c]",
    dot: "bg-[#e11d48]",
  },
  violet: {
    wrap: "border-[#d8ccff] bg-[#f2ecff] text-[#4b29d6]",
    dot: "bg-[#6d4aff]",
  },
};

export function StatusPill({ tone = "neutral", children, className = "" }) {
  const style = TONE_STYLES[tone] || TONE_STYLES.neutral;
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${style.wrap} ${className}`}
    >
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {children}
    </span>
  );
}

const KPI_ACCENTS = [
  "bg-[linear-gradient(90deg,_#5e3bee_0%,_#8b6dff_100%)]",
  "bg-[linear-gradient(90deg,_#059669_0%,_#10b981_100%)]",
  "bg-[linear-gradient(90deg,_#0284c7_0%,_#38bdf8_100%)]",
  "bg-[linear-gradient(90deg,_#f59e0b_0%,_#fbbf24_100%)]",
];

export function KpiStrip({ items, ariaLabel = "Key metrics" }) {
  return (
    <section
      aria-label={ariaLabel}
      className="m3-card grid grid-cols-1 overflow-hidden min-[360px]:grid-cols-2 lg:grid-cols-4"
    >
      {items.map((item, idx) => {
        const isTopRow = idx < 2;
        const isLeftCol = idx % 2 === 0;
        const borderClasses = [
          idx < items.length - 1 ? "border-b border-[#e6edf0] min-[360px]:border-b-0" : "",
          isTopRow ? "min-[360px]:border-b min-[360px]:border-[#e6edf0] lg:border-b-0" : "",
          isLeftCol ? "min-[360px]:border-r min-[360px]:border-[#e6edf0]" : "",
          idx === 1 ? "lg:border-r lg:border-[#e6edf0]" : "",
        ]
          .filter(Boolean)
          .join(" ");

        return (
          <div key={item.label} className={`relative min-w-0 px-4 py-4 sm:px-6 sm:py-5 ${borderClasses}`}>
            <span
              aria-hidden="true"
              className={`absolute inset-x-0 top-0 h-[3px] ${KPI_ACCENTS[idx % KPI_ACCENTS.length]}`}
            />
            <p className="truncate text-xs font-medium text-[#62727f]">{item.label}</p>
            <p
              className={`mt-1.5 text-xl font-semibold tracking-tight tabular-nums sm:mt-2 sm:text-[26px] ${
                item.valueClassName || "text-[#111d28]"
              }`}
            >
              {item.value}
            </p>
            {item.subtext && (
              <p className="mt-1 text-xs leading-snug text-[#62727f]">{item.subtext}</p>
            )}
          </div>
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
    <div className="border-b border-[#ececf1]">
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
                  ? "text-[#141416]"
                  : "text-[#757882] hover:text-[#141416]"
              }`}
            >
              <span>{tab.label}</span>
              {typeof tab.count === "number" && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] font-medium tabular-nums ${
                    isSelected
                      ? "bg-[#f2ecff] text-[#4b29d6]"
                      : "bg-[#f2f2f6] text-[#757882]"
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
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#e2e2ea] bg-white px-6 py-12 text-center">
      {Icon && (
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-[#f4f3f8] text-[#757882]">
          <Icon className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
        </div>
      )}
      <p className="text-sm font-medium text-[#141416]">{title}</p>
      {description && (
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#757882]">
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

    // Light-dismiss fallback for browsers without native dialog closedby="any"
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
      className={`dash-dialog m-auto max-h-[88dvh] w-[calc(100%-1.5rem)] ${maxWidthClass} overflow-hidden rounded-2xl border border-[#ececf1] bg-white p-0 text-[#141416] shadow-[0_24px_60px_rgba(20,20,22,0.16)]`}
    >
      <div className="flex items-start justify-between gap-4 border-b border-[#ececf1] px-6 py-4">
        <div className="min-w-0">
          <h1 id={titleId} className="text-base font-semibold text-[#141416]">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-0.5 text-xs text-[#757882]">{subtitle}</p>
          )}
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Close dialog"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#757882] transition hover:bg-[#f4f3f8] hover:text-[#141416]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div className="overflow-y-auto px-6 py-5">{children}</div>
    </dialog>
  );
}
