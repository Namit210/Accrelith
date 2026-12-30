"use client";

import { useMemo, useState } from "react";

/**
 * Clean dot-matrix mini sparkline inspired by the Aurex KPI cards.
 * Uses CSS variables so it looks sharp in both light and dark modes.
 */
export function DotSparkline({
  values = [3, 4, 2, 5, 4, 6, 5, 7, 6],
  color = "var(--accent-dot)",
  className = "",
}) {
  const max = Math.max(1, ...values);
  return (
    <div
      aria-hidden="true"
      className={`flex items-end gap-[3px] ${className}`}
    >
      {values.map((val, colIdx) => {
        const dots = Math.max(1, Math.round((val / max) * 5));
        return (
          <div key={colIdx} className="flex flex-col-reverse gap-[2.5px]">
            {Array.from({ length: dots }).map((_, rowIdx) => (
              <span
                key={rowIdx}
                className="h-[4px] w-[4px] rounded-full"
                style={{
                  backgroundColor: color,
                  opacity: 0.45 + ((rowIdx + 1) / 5) * 0.55,
                }}
              />
            ))}
          </div>
        );
      })}
    </div>
  );
}

/**
 * Finvera-style pill-track vertical bar chart with solid dark bars,
 * highlighted lime active bar, and crisp floating tooltip pill.
 */
export function BarChartCard({
  title = "Portfolio performance",
  headlineValue = "+0.0%",
  subtitle = "Allocation & yield profile",
  data = [],
  valueFormatter = (v) => String(v),
  defaultHighlightIndex,
}) {
  const safeData = useMemo(() => (Array.isArray(data) ? data : []), [data]);
  const computedDefault =
    typeof defaultHighlightIndex === "number"
      ? defaultHighlightIndex
      : safeData.reduce(
          (bestIdx, item, idx, arr) =>
            item.value >= (arr[bestIdx]?.value ?? -Infinity) ? idx : bestIdx,
          0
        );

  const [hoveredIdx, setHoveredIdx] = useState(null);
  const activeIdx = hoveredIdx !== null ? hoveredIdx : computedDefault;

  const maxValue = useMemo(() => {
    const m = Math.max(1, ...safeData.map((d) => Number(d.value || 0)));
    return m;
  }, [safeData]);

  const yTicks = [1, 0.75, 0.5, 0.25, 0].map((ratio) => maxValue * ratio);

  return (
    <div className="dash-card flex flex-col p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-[15px] font-semibold text-[var(--ink-primary)]">{title}</h2>
          <p className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums text-[var(--ink-primary)] sm:text-[28px]">
            {headlineValue}
          </p>
        </div>
        {subtitle && (
          <p className="text-xs font-medium text-[var(--ink-muted)]">{subtitle}</p>
        )}
      </div>

      {safeData.length === 0 ? (
        <div className="mt-8 flex h-44 items-center justify-center rounded-2xl border border-dashed border-[var(--border-subtle)] text-xs text-[var(--ink-muted)]">
          No performance data yet
        </div>
      ) : (
        <div className="mt-6 flex gap-3 sm:gap-4">
          {/* Y-axis ticks */}
          <div
            aria-hidden="true"
            className="hidden h-52 flex-col justify-between pb-7 text-right text-[11px] font-medium tabular-nums text-[var(--ink-muted)] sm:flex"
          >
            {yTicks.map((tick, i) => (
              <span key={i}>
                {tick === 0 ? "0" : valueFormatter(tick).replace(/\.00$/, "")}
              </span>
            ))}
          </div>

          {/* Bars */}
          <div className="grid flex-1 grid-flow-col items-end gap-2 sm:gap-3.5">
            {safeData.map((item, idx) => {
              const pct = Math.max(8, Math.min(100, Math.round((Number(item.value || 0) / maxValue) * 100)));
              const isHighlighted = idx === activeIdx;

              return (
                <button
                  key={`${item.label}-${idx}`}
                  type="button"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onFocus={() => setHoveredIdx(idx)}
                  onBlur={() => setHoveredIdx(null)}
                  className="group relative flex h-52 min-w-0 flex-col items-center focus-visible:outline-offset-4"
                >
                  {/* Floating Tooltip */}
                  {isHighlighted && (
                    <span
                      className="pointer-events-none absolute -top-9 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-xl bg-[var(--tooltip-bg)] px-2.5 py-1 text-[11px] font-semibold tabular-nums text-[var(--tooltip-ink)] shadow-lg"
                    >
                      {item.formattedValue || valueFormatter(item.value)}
                    </span>
                  )}

                  {/* Pill Track */}
                  <span className="relative flex w-full max-w-[38px] flex-1 items-end overflow-hidden rounded-t-xl rounded-b-md bg-[var(--surface-inset)]">
                    <span
                      className="w-full rounded-t-xl transition-all duration-300"
                      style={{
                        height: `${pct}%`,
                        backgroundColor: isHighlighted
                          ? "var(--chart-bar-active)"
                          : "var(--chart-bar)",
                      }}
                    />
                  </span>

                  {/* X-axis label */}
                  <span
                    className={`mt-2.5 w-full truncate text-center text-[11px] font-medium transition-colors ${
                      isHighlighted
                        ? "text-[var(--ink-primary)]"
                        : "text-[var(--ink-muted)]"
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Finvera-style SVG donut ring allocation chart with rounded caps,
 * dashed unallocated arc, center bold total, and mini stat tiles below.
 */
export function DonutAllocationCard({
  title = "Asset allocation",
  centerValue = "$0",
  centerLabel = "Total value",
  segments = [],
  miniStats = [],
}) {
  const size = 200;
  const strokeWidth = 22;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const totalPct = segments.reduce((sum, s) => sum + Number(s.pct || 0), 0);
  // Leave a subtle dashed arc when we have segments to echo the crisp Finvera ring
  const maxArcShare = segments.length > 0 && totalPct <= 100 ? 0.78 : 1;

  const arcs = useMemo(() => {
    const sum = Math.max(1, segments.reduce((s, item) => s + Number(item.value || 0), 0));
    return segments.reduce(
      (acc, seg) => {
        const share = (Number(seg.value || 0) / sum) * maxArcShare;
        const length = Math.max(8, share * circumference);
        const start = acc.offset;
        return {
          offset: start + length,
          items: [
            ...acc.items,
            {
              ...seg,
              dashArray: `${length} ${circumference}`,
              dashOffset: -start,
            },
          ],
        };
      },
      { offset: 0, items: [] }
    ).items;
  }, [segments, circumference, maxArcShare]);

  return (
    <div className="dash-card flex flex-col p-5 sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold text-[var(--ink-primary)]">{title}</h2>
      </div>

      {/* Inline Legend Dots */}
      {segments.length > 0 && (
        <ul className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5">
          {segments.map((seg) => (
            <li
              key={seg.label}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-secondary)]"
            >
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: seg.color }}
              />
              <span>{seg.label}</span>
              <span className="tabular-nums text-[var(--ink-muted)]">{seg.pct}%</span>
            </li>
          ))}
        </ul>
      )}

      {/* Donut Ring */}
      <div className="relative mx-auto my-5 flex h-[200px] w-[200px] items-center justify-center">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label={`${title}: ${centerValue} ${centerLabel}`}
          className="-rotate-90"
        >
          {/* Dashed background guide ring */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--border-strong)"
            strokeWidth="2"
            strokeDasharray="4 6"
          />
          {arcs.map((arc) => (
            <circle
              key={arc.label}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={arc.color}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={arc.dashArray}
              strokeDashoffset={arc.dashOffset}
              className="transition-all duration-500"
            />
          ))}
        </svg>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
          <p className="truncate text-xl font-bold tracking-tight tabular-nums text-[var(--ink-primary)] sm:text-2xl">
            {centerValue}
          </p>
          <p className="mt-0.5 text-[11px] font-medium text-[var(--ink-muted)]">
            {centerLabel}
          </p>
        </div>
      </div>

      {/* Mini Stat Cards */}
      {miniStats.length > 0 && (
        <div className="mt-auto grid grid-cols-2 gap-3">
          {miniStats.map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-3.5"
            >
              <p className="truncate text-[11px] font-medium text-[var(--ink-muted)]">
                {stat.label}
              </p>
              <p className="mt-1 truncate text-base font-bold tabular-nums text-[var(--ink-primary)] sm:text-lg">
                {stat.value}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Portify-style horizontal segmented allocation bar + clean legend rows.
 */
export function SegmentedAllocationBar({ segments = [], totalLabel = "" }) {
  const total = Math.max(1, segments.reduce((sum, s) => sum + Number(s.value || 0), 0));

  return (
    <div>
      {totalLabel && (
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="font-medium text-[var(--ink-secondary)]">Asset Allocation</span>
          <span className="tabular-nums text-[var(--ink-muted)]">{totalLabel}</span>
        </div>
      )}
      <div className="flex h-3 w-full gap-1 overflow-hidden rounded-full">
        {segments.map((seg) => (
          <div
            key={seg.label}
            className="h-full rounded-[4px] transition-all duration-300 first:rounded-l-full last:rounded-r-full"
            style={{
              width: `${Math.max(4, (Number(seg.value || 0) / total) * 100)}%`,
              backgroundColor: seg.color,
            }}
            title={`${seg.label}: ${seg.formattedValue || seg.value} (${seg.pct}%)`}
          />
        ))}
      </div>

      <ul className="mt-4 space-y-2.5">
        {segments.map((seg) => (
          <li key={seg.label} className="flex items-center justify-between gap-3 text-xs">
            <span className="flex min-w-0 items-center gap-2 text-[var(--ink-secondary)]">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
                style={{ backgroundColor: seg.color }}
              />
              <span className="truncate font-medium text-[var(--ink-primary)]">
                {seg.label}
              </span>
              <span className="tabular-nums text-[var(--ink-muted)]">{seg.pct}%</span>
            </span>
            <span className="shrink-0 font-semibold tabular-nums text-[var(--ink-primary)]">
              {seg.formattedValue}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Portify / Aurex smooth SVG area trend chart with timeframe selector pills.
 */
export function AreaTrendChart({
  title = "Portfolio Value Over Time",
  headlineValue = "$0",
  headlineTone = "positive",
  subtitle = "",
  series = [],
  timeframes = ["1M", "3M", "6M", "1Y", "All"],
  valueFormatter = (v) => String(v),
}) {
  const [selectedTf, setSelectedTf] = useState(timeframes[timeframes.length - 1] || "All");
  const [hoverIdx, setHoverIdx] = useState(null);

  const visibleSeries = useMemo(() => {
    if (series.length <= 2) return series;
    if (selectedTf === "1M") return series.slice(-Math.max(3, Math.ceil(series.length * 0.45)));
    if (selectedTf === "3M") return series.slice(-Math.max(4, Math.ceil(series.length * 0.6)));
    if (selectedTf === "6M") return series.slice(-Math.max(5, Math.ceil(series.length * 0.8)));
    return series;
  }, [series, selectedTf]);

  const width = 640;
  const height = 180;
  const padX = 12;
  const padY = 18;

  const points = useMemo(() => {
    if (visibleSeries.length === 0) return [];
    const vals = visibleSeries.map((d) => Number(d.value || 0));
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const range = Math.max(1, max - min);
    return visibleSeries.map((d, idx) => {
      const x =
        visibleSeries.length === 1
          ? width / 2
          : padX + (idx / (visibleSeries.length - 1)) * (width - padX * 2);
      const y = height - padY - ((Number(d.value || 0) - min) / range) * (height - padY * 2);
      return { x, y, ...d };
    });
  }, [visibleSeries]);

  const linePath = useMemo(() => {
    if (points.length === 0) return "";
    return points
      .map((p, i) => {
        if (i === 0) return `M ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
        const prev = points[i - 1];
        const cx = ((prev.x + p.x) / 2).toFixed(1);
        return `C ${cx} ${prev.y.toFixed(1)}, ${cx} ${p.y.toFixed(1)}, ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
      })
      .join(" ");
  }, [points]);

  const areaPath = useMemo(() => {
    if (points.length === 0) return "";
    const first = points[0];
    const last = points[points.length - 1];
    return `${linePath} L ${last.x.toFixed(1)} ${height - 6} L ${first.x.toFixed(1)} ${height - 6} Z`;
  }, [linePath, points]);

  const activePoint = hoverIdx !== null && points[hoverIdx] ? points[hoverIdx] : null;

  return (
    <div className="dash-card flex flex-col p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold text-[var(--ink-primary)]">{title}</h2>
          <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
            <p
              className={`text-2xl font-bold tracking-tight tabular-nums sm:text-[28px] ${
                headlineTone === "positive"
                  ? "text-[var(--accent-positive-text)]"
                  : "text-[var(--ink-primary)]"
              }`}
            >
              {headlineValue}
            </p>
            {subtitle && (
              <span className="text-xs font-medium text-[var(--ink-muted)]">{subtitle}</span>
            )}
          </div>
        </div>

        {/* Timeframe Segmented Pills */}
        <div
          role="group"
          aria-label="Chart timeframe"
          className="inline-flex items-center gap-0.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-1"
        >
          {timeframes.map((tf) => {
            const active = selectedTf === tf;
            return (
              <button
                key={tf}
                type="button"
                onClick={() => {
                  setSelectedTf(tf);
                  setHoverIdx(null);
                }}
                aria-pressed={active}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  active
                    ? "bg-[var(--pill-active-bg)] text-[var(--pill-active-ink)] shadow-sm"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {tf}
              </button>
            );
          })}
        </div>
      </div>

      {points.length === 0 ? (
        <div className="mt-6 flex h-44 items-center justify-center rounded-2xl border border-dashed border-[var(--border-subtle)] text-xs text-[var(--ink-muted)]">
          Trend data will appear after your first activity.
        </div>
      ) : (
        <div className="relative mt-5">
          {activePoint && (
            <div
              className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-xl bg-[var(--tooltip-bg)] px-2.5 py-1 text-[11px] font-semibold tabular-nums text-[var(--tooltip-ink)] shadow-lg"
              style={{
                left: `${Math.min(88, Math.max(12, (activePoint.x / width) * 100))}%`,
              }}
            >
              <span>{activePoint.label}: </span>
              <span>{activePoint.formattedValue || valueFormatter(activePoint.value)}</span>
            </div>
          )}

          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-44 w-full overflow-visible"
            role="img"
            aria-label={title}
            onMouseLeave={() => setHoverIdx(null)}
          >
            <defs>
              <linearGradient id="creAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--chart-area-top)" stopOpacity="0.34" />
                <stop offset="100%" stopColor="var(--chart-area-top)" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {/* Subtle horizontal guide lines */}
            {[0.2, 0.5, 0.8].map((r) => (
              <line
                key={r}
                x1={padX}
                x2={width - padX}
                y1={height * r}
                y2={height * r}
                stroke="var(--border-subtle)"
                strokeDasharray="3 5"
              />
            ))}

            <path d={areaPath} fill="url(#creAreaGrad)" />
            <path
              d={linePath}
              fill="none"
              stroke="var(--chart-line)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {activePoint && (
              <>
                <line
                  x1={activePoint.x}
                  x2={activePoint.x}
                  y1={padY}
                  y2={height - 6}
                  stroke="var(--border-strong)"
                  strokeDasharray="3 3"
                />
                <circle
                  cx={activePoint.x}
                  cy={activePoint.y}
                  r="5"
                  fill="var(--chart-line)"
                  stroke="var(--surface)"
                  strokeWidth="2.5"
                />
              </>
            )}

            {/* Invisible interactive hover zones */}
            {points.map((pt, i) => {
              const zoneW = width / Math.max(1, points.length);
              return (
                <rect
                  key={i}
                  x={pt.x - zoneW / 2}
                  y={0}
                  width={zoneW}
                  height={height}
                  fill="transparent"
                  onMouseEnter={() => setHoverIdx(i)}
                />
              );
            })}
          </svg>

          <div className="mt-1 flex items-center justify-between px-1 text-[11px] font-medium text-[var(--ink-muted)]">
            {visibleSeries.map((item, idx) => (
              <span
                key={`${item.label}-${idx}`}
                className={
                  hoverIdx === idx ? "font-semibold text-[var(--ink-primary)]" : ""
                }
              >
                {item.label}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
