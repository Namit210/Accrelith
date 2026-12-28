"use client";

import { useState } from "react";
import { formatCompactCurrency } from "./reportsUtils";

// 1. Capital Deployment vs Repayment — grouped bar chart
export function CapitalDeploymentChart({ data, rangeLabel }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(d.deployed, d.repaid))
  );

  const width = 560;
  const height = 200;
  const padLeft = 56;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 30;
  const usableW = width - padLeft - padRight;
  const usableH = height - padTop - padBottom;
  const groupW = usableW / Math.max(1, data.length);
  const barW = Math.min(18, Math.max(6, groupW * 0.28));
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const hovered = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <div className="flex flex-col rounded-xl border border-[#e6e6eb] bg-white p-4 shadow-[0_1px_2px_rgba(20,20,22,0.02)]">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[#141416]">
            Capital Deployment vs Repayment
          </h3>
          <p className="mt-0.5 text-[11px] text-[#757882]">{rangeLabel}</p>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-[#5c5f66]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#2563eb]" aria-hidden="true" />
            Deployed
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#16a34a]" aria-hidden="true" />
            Repaid
          </span>
        </div>
      </div>

      <div className="mt-3 overflow-x-auto">
        <svg
          role="img"
          aria-label={`Grouped bar chart comparing capital deployment and repayment for ${rangeLabel}`}
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full min-w-[380px]"
        >
          {ticks.map((t) => {
            const y = padTop + usableH * (1 - t);
            return (
              <g key={t}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#eef0f3"
                  strokeDasharray={t === 0 ? undefined : "3 3"}
                />
                <text
                  x={padLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize="10"
                  fill="#757882"
                >
                  {formatCompactCurrency(maxVal * t)}
                </text>
              </g>
            );
          })}

          {data.map((item, idx) => {
            const cx = padLeft + groupW * idx + groupW / 2;
            const depH = (item.deployed / maxVal) * usableH;
            const repH = (item.repaid / maxVal) * usableH;
            const active = hoveredIdx === idx;
            const showLabel = data.length <= 10 || idx % 2 === 0 || idx === data.length - 1;

            return (
              <g
                key={item.key}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                {active && (
                  <rect
                    x={padLeft + groupW * idx + 2}
                    y={padTop}
                    width={Math.max(4, groupW - 4)}
                    height={usableH}
                    rx="6"
                    fill="#f8f9fb"
                  />
                )}
                <rect
                  x={cx - barW - 1.5}
                  y={padTop + usableH - depH}
                  width={barW}
                  height={depH}
                  rx="3"
                  fill={active ? "#1d4ed8" : "#2563eb"}
                />
                <rect
                  x={cx + 1.5}
                  y={padTop + usableH - repH}
                  width={barW}
                  height={repH}
                  rx="3"
                  fill={active ? "#15803d" : "#16a34a"}
                />
                {showLabel && (
                  <text
                    x={cx}
                    y={height - 10}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight={active ? "600" : "400"}
                    fill={active ? "#141416" : "#757882"}
                  >
                    {item.month}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#eef0f3] bg-[#f8f9fb] px-3 py-1.5 text-[11px]">
        {hovered ? (
          <>
            <span className="font-medium text-[#141416]">{hovered.fullLabel}</span>
            <div className="flex flex-wrap items-center gap-3 tabular-nums">
              <span className="text-[#1d4ed8]">
                Deployed: <strong>{formatCompactCurrency(hovered.deployed)}</strong>
              </span>
              <span className="text-[#16794c]">
                Repaid: <strong>{formatCompactCurrency(hovered.repaid)}</strong>
              </span>
            </div>
          </>
        ) : (
          <span className="text-[#757882]">Hover any period to compare capital flow.</span>
        )}
      </div>
    </div>
  );
}

// 2. Monthly Repayment Trends — clean line chart
export function RepaymentTrendChart({ data, rangeLabel }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const values = data.map((d) => d.repaid);
  const maxVal = Math.max(1, ...values) * 1.1;
  const minVal = Math.max(0, Math.min(...values) * 0.85);
  const span = Math.max(1, maxVal - minVal);

  const width = 560;
  const height = 200;
  const padLeft = 56;
  const padRight = 18;
  const padTop = 16;
  const padBottom = 30;
  const usableW = width - padLeft - padRight;
  const usableH = height - padTop - padBottom;
  const stepX = data.length > 1 ? usableW / (data.length - 1) : 0;

  const points = data.map((d, i) => ({
    ...d,
    x: data.length === 1 ? padLeft + usableW / 2 : padLeft + i * stepX,
    y: padTop + usableH * (1 - (d.repaid - minVal) / span),
  }));

  const polyline = points.map((p) => `${p.x},${p.y}`).join(" ");
  const areaPath =
    points.length > 1
      ? `M ${points[0].x} ${padTop + usableH} L ${points
          .map((p) => `${p.x} ${p.y}`)
          .join(" L ")} L ${points[points.length - 1].x} ${padTop + usableH} Z`
      : "";

  const ticks = [0, 0.33, 0.66, 1];
  const hovered = hoveredIdx !== null ? points[hoveredIdx] : null;
  const totalRepaid = data.reduce((s, d) => s + d.repaid, 0);

  return (
    <div className="flex flex-col rounded-xl border border-[#e6e6eb] bg-white p-4 shadow-[0_1px_2px_rgba(20,20,22,0.02)]">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[#141416]">
            Monthly Repayment Trends
          </h3>
          <p className="mt-0.5 text-[11px] text-[#757882]">{rangeLabel}</p>
        </div>
        <span className="text-xs font-semibold text-[#16794c] tabular-nums">
          {formatCompactCurrency(totalRepaid)} total
        </span>
      </div>

      <div className="mt-3 overflow-x-auto">
        <svg
          role="img"
          aria-label={`Line chart showing repayment trends for ${rangeLabel}`}
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full min-w-[380px]"
        >
          {ticks.map((t) => {
            const y = padTop + usableH * (1 - t);
            const val = minVal + span * t;
            return (
              <g key={t}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#eef0f3"
                  strokeDasharray={t === 0 ? undefined : "3 3"}
                />
                <text
                  x={padLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize="10"
                  fill="#757882"
                >
                  {formatCompactCurrency(val)}
                </text>
              </g>
            );
          })}

          {areaPath && <path d={areaPath} fill="#16a34a" fillOpacity="0.07" />}
          {points.length > 1 && (
            <polyline
              fill="none"
              stroke="#16a34a"
              strokeWidth="2.25"
              strokeLinejoin="round"
              strokeLinecap="round"
              points={polyline}
            />
          )}

          {points.map((p, idx) => {
            const active = hoveredIdx === idx;
            const showLabel = data.length <= 10 || idx % 2 === 0 || idx === data.length - 1;
            return (
              <g
                key={p.key}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                {active && (
                  <line
                    x1={p.x}
                    y1={padTop}
                    x2={p.x}
                    y2={padTop + usableH}
                    stroke="#d0d5dd"
                    strokeDasharray="3 3"
                  />
                )}
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={active ? 5 : 3.25}
                  fill="#ffffff"
                  stroke="#16a34a"
                  strokeWidth={active ? 2.5 : 2}
                />
                <rect
                  x={p.x - 16}
                  y={padTop}
                  width={32}
                  height={usableH}
                  fill="transparent"
                />
                {showLabel && (
                  <text
                    x={p.x}
                    y={height - 10}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight={active ? "600" : "400"}
                    fill={active ? "#141416" : "#757882"}
                  >
                    {p.month}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#eef0f3] bg-[#f8f9fb] px-3 py-1.5 text-[11px]">
        {hovered ? (
          <>
            <span className="font-medium text-[#141416]">{hovered.fullLabel}</span>
            <span className="font-semibold text-[#16794c] tabular-nums">
              Repaid: {formatCompactCurrency(hovered.repaid)}
            </span>
          </>
        ) : (
          <span className="text-[#757882]">Hover any point to inspect repayment volume.</span>
        )}
      </div>
    </div>
  );
}

// 3. Outstanding vs Repaid Capital — crisp comparison donut + stacked bar breakdown
export function OutstandingVsRepaidChart({ outstanding, repaid, recovered = 0 }) {
  const safeOut = Math.max(0, Number(outstanding) || 0);
  const safeRep = Math.max(0, Number(repaid) || 0);
  const safeRec = Math.max(0, Number(recovered) || 0);
  const total = Math.max(1, safeOut + safeRep + safeRec);

  const segments = [
    { key: "repaid", label: "Repaid Capital", value: safeRep, color: "#16a34a" },
    { key: "outstanding", label: "Outstanding Capital", value: safeOut, color: "#2563eb" },
    { key: "recovered", label: "Recovered Amount", value: safeRec, color: "#d97706" },
  ].filter((s) => s.value > 0);

  const radius = 52;
  const strokeWidth = 16;
  const circumference = 2 * Math.PI * radius;

  const arcs = segments.reduce((acc, seg) => {
    const start = acc.length > 0 ? acc[acc.length - 1].end : 0;
    const len = (seg.value / total) * circumference;
    acc.push({ ...seg, start, len, end: start + len });
    return acc;
  }, []);

  const repaidPct = Math.round(((safeRep + safeRec) / total) * 100);

  return (
    <div className="flex flex-col rounded-xl border border-[#e6e6eb] bg-white p-4 shadow-[0_1px_2px_rgba(20,20,22,0.02)]">
      <div>
        <h3 className="text-sm font-semibold text-[#141416]">
          Outstanding vs Repaid Capital
        </h3>
        <p className="mt-0.5 text-[11px] text-[#757882]">
          Capital lifecycle share across selected period
        </p>
      </div>

      <div className="mt-4 flex flex-1 flex-col items-center gap-5 sm:flex-row">
        <div className="relative h-36 w-36 shrink-0">
          <svg
            role="img"
            aria-label="Donut chart comparing outstanding, repaid, and recovered capital"
            viewBox="0 0 140 140"
            className="h-full w-full -rotate-90"
          >
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke="#eef0f3"
              strokeWidth={strokeWidth}
            />
            {arcs.map((arc) => (
              <circle
                key={arc.key}
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke={arc.color}
                strokeWidth={strokeWidth}
                strokeDasharray={`${Math.max(0, arc.len - 2)} ${circumference}`}
                strokeDashoffset={-arc.start}
              />
            ))}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-xl font-semibold text-[#141416] tabular-nums">
              {repaidPct}%
            </span>
            <span className="text-[10px] text-[#757882]">Returned</span>
          </div>
        </div>

        <div className="w-full flex-1 space-y-3">
          {segments.map((seg) => {
            const pct = ((seg.value / total) * 100).toFixed(1);
            return (
              <div key={seg.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-2 text-[#344054]">
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: seg.color }}
                    />
                    {seg.label}
                  </span>
                  <span className="font-semibold text-[#141416] tabular-nums">
                    {formatCompactCurrency(seg.value)}{" "}
                    <span className="font-normal text-[#757882]">({pct}%)</span>
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#eef0f3]">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${pct}%`, backgroundColor: seg.color }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// 4. Platform Revenue — monthly bar chart
export function PlatformRevenueChart({ data, rangeLabel }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const maxVal = Math.max(1, ...data.map((d) => d.revenue));
  const totalRev = data.reduce((s, d) => s + d.revenue, 0);

  const width = 560;
  const height = 200;
  const padLeft = 52;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 30;
  const usableW = width - padLeft - padRight;
  const usableH = height - padTop - padBottom;
  const slotW = usableW / Math.max(1, data.length);
  const barW = Math.min(28, Math.max(10, slotW * 0.54));
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const hovered = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <div className="flex flex-col rounded-xl border border-[#e6e6eb] bg-white p-4 shadow-[0_1px_2px_rgba(20,20,22,0.02)]">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[#141416]">Platform Revenue</h3>
          <p className="mt-0.5 text-[11px] text-[#757882]">
            Origination &amp; servicing fees · {rangeLabel}
          </p>
        </div>
        <span className="text-xs font-semibold text-[#141416] tabular-nums">
          {formatCompactCurrency(totalRev)}
        </span>
      </div>

      <div className="mt-3 overflow-x-auto">
        <svg
          role="img"
          aria-label={`Bar chart showing platform revenue for ${rangeLabel}`}
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full min-w-[380px]"
        >
          {ticks.map((t) => {
            const y = padTop + usableH * (1 - t);
            return (
              <g key={t}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#eef0f3"
                  strokeDasharray={t === 0 ? undefined : "3 3"}
                />
                <text
                  x={padLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize="10"
                  fill="#757882"
                >
                  {formatCompactCurrency(maxVal * t)}
                </text>
              </g>
            );
          })}

          {data.map((item, idx) => {
            const cx = padLeft + slotW * idx + slotW / 2;
            const h = (item.revenue / maxVal) * usableH;
            const active = hoveredIdx === idx;
            const showLabel = data.length <= 10 || idx % 2 === 0 || idx === data.length - 1;

            return (
              <g
                key={item.key}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <rect
                  x={cx - barW / 2}
                  y={padTop + usableH - h}
                  width={barW}
                  height={h}
                  rx="4"
                  fill={active ? "#4b29d6" : "#623cea"}
                  fillOpacity={active ? 1 : 0.8}
                />
                {showLabel && (
                  <text
                    x={cx}
                    y={height - 10}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight={active ? "600" : "400"}
                    fill={active ? "#141416" : "#757882"}
                  >
                    {item.month}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#eef0f3] bg-[#f8f9fb] px-3 py-1.5 text-[11px]">
        {hovered ? (
          <>
            <span className="font-medium text-[#141416]">{hovered.fullLabel}</span>
            <span className="font-semibold text-[#4b29d6] tabular-nums">
              Revenue: {formatCompactCurrency(hovered.revenue)}
            </span>
          </>
        ) : (
          <span className="text-[#757882]">Hover any bar to inspect fee revenue.</span>
        )}
      </div>
    </div>
  );
}
