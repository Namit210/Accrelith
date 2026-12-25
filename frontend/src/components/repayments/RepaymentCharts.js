"use client";

import { useState } from "react";
import { formatMoney } from "./repaymentUtils";

export function CollectionTrendChart({ data }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(d.expected, d.received))
  );
  const chartHeight = 180;
  const chartWidth = 540;
  const padLeft = 52;
  const padBottom = 28;
  const padTop = 12;
  const usableHeight = chartHeight - padBottom - padTop;
  const usableWidth = chartWidth - padLeft - 16;
  const groupWidth = usableWidth / Math.max(1, data.length);
  const barWidth = Math.min(20, groupWidth * 0.3);

  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const hovered = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <div className="rounded-3xl border border-[#ececf1] bg-white p-5 shadow-[0_6px_20px_rgba(20,20,22,0.03)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#141416]">
            Repayment Collection Trend
          </h2>
          <p className="mt-0.5 text-xs text-[#5c5f66]">
            Expected vs. received borrower repayments (6-month trailing view)
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-[#5c5f66]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#dcd6f7]" />
            Expected
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#16a34a]" />
            Received
          </span>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <svg
          role="img"
          aria-label="Bar chart comparing expected and received repayments over six months"
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          className="h-auto w-full min-w-[380px]"
        >
          {ticks.map((t) => {
            const y = padTop + usableHeight * (1 - t);
            const labelVal = Math.round((maxVal * t) / 1000);
            return (
              <g key={t}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={chartWidth - 12}
                  y2={y}
                  stroke="#ececf1"
                  strokeDasharray={t === 0 ? undefined : "3 3"}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="10"
                  fill="#757882"
                >
                  ${labelVal}k
                </text>
              </g>
            );
          })}

          {data.map((item, idx) => {
            const cx = padLeft + groupWidth * idx + groupWidth / 2;
            const expH = (item.expected / maxVal) * usableHeight;
            const recH = (item.received / maxVal) * usableHeight;
            const isHovered = hoveredIdx === idx;

            return (
              <g
                key={item.month}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                {isHovered && (
                  <rect
                    x={padLeft + groupWidth * idx + 4}
                    y={padTop}
                    width={groupWidth - 8}
                    height={usableHeight}
                    rx="8"
                    fill="#faf8ff"
                  />
                )}
                <rect
                  x={cx - barWidth - 2}
                  y={padTop + usableHeight - expH}
                  width={barWidth}
                  height={expH}
                  rx="4"
                  fill={isHovered ? "#c4b5fd" : "#dcd6f7"}
                />
                <rect
                  x={cx + 2}
                  y={padTop + usableHeight - recH}
                  width={barWidth}
                  height={recH}
                  rx="4"
                  fill={isHovered ? "#15803d" : "#16a34a"}
                />
                <text
                  x={cx}
                  y={chartHeight - 8}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight={isHovered ? "600" : "400"}
                  fill={isHovered ? "#141416" : "#5c5f66"}
                >
                  {item.month}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#ececf1] bg-[#faf9fd] px-3.5 py-2 text-xs">
        {hovered ? (
          <>
            <span className="font-medium text-[#141416]">{hovered.month} 2026</span>
            <div className="flex flex-wrap items-center gap-4 tabular-nums">
              <span className="text-[#5c5f66]">
                Expected: <strong className="text-[#141416]">{formatMoney(hovered.expected)}</strong>
              </span>
              <span className="text-[#16794c]">
                Received: <strong>{formatMoney(hovered.received)}</strong>
              </span>
              <span className="text-[#4b29d6]">
                Rate:{" "}
                <strong>
                  {Math.round((hovered.received / Math.max(1, hovered.expected)) * 100)}%
                </strong>
              </span>
            </div>
          </>
        ) : (
          <span className="text-[#757882]">
            Hover over a month to inspect expected vs. received collection rate.
          </span>
        )}
      </div>
    </div>
  );
}

const DIST_META = [
  { key: "paid", label: "Paid", color: "#16a34a" },
  { key: "partially_paid", label: "Partially Paid", color: "#ea580c" },
  { key: "under_verification", label: "Under Verification", color: "#d97706" },
  { key: "due_today", label: "Due Today", color: "#2563eb" },
  { key: "upcoming", label: "Upcoming", color: "#9ca3af" },
  { key: "overdue", label: "Overdue", color: "#dc2626" },
];

export function StatusDistributionChart({ schedule }) {
  const total = Math.max(1, schedule.length);
  const counts = DIST_META.map((m) => ({
    ...m,
    count: schedule.filter((row) => row.paymentStatus === m.key).length,
  })).filter((m) => m.count > 0);

  const radius = 58;
  const strokeWidth = 18;
  const circumference = 2 * Math.PI * radius;

  const segments = counts.reduce((acc, item) => {
    const startOffset = acc.length > 0 ? acc[acc.length - 1].endOffset : 0;
    const len = (item.count / total) * circumference;
    acc.push({
      ...item,
      startOffset,
      len,
      endOffset: startOffset + len,
    });
    return acc;
  }, []);

  return (
    <div className="rounded-3xl border border-[#ececf1] bg-white p-5 shadow-[0_6px_20px_rgba(20,20,22,0.03)]">
      <div>
        <h2 className="text-base font-semibold text-[#141416]">
          Repayment Status Distribution
        </h2>
        <p className="mt-0.5 text-xs text-[#5c5f66]">
          Installment breakdown by borrower payment status
        </p>
      </div>

      <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row">
        <div className="relative h-40 w-40 shrink-0">
          <svg
            role="img"
            aria-label="Donut chart of installment counts by repayment status"
            viewBox="0 0 156 156"
            className="h-full w-full -rotate-90"
          >
            <circle
              cx="78"
              cy="78"
              r={radius}
              fill="none"
              stroke="#f1f3f4"
              strokeWidth={strokeWidth}
            />
            {segments.map((seg) => (
              <circle
                key={seg.key}
                cx="78"
                cy="78"
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={strokeWidth}
                strokeDasharray={`${Math.max(0, seg.len - 2)} ${circumference}`}
                strokeDashoffset={-seg.startOffset}
              />
            ))}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-2xl font-semibold text-[#141416] tabular-nums">
              {schedule.length}
            </span>
            <span className="text-[11px] text-[#757882]">Installments</span>
          </div>
        </div>

        <ul className="w-full flex-1 space-y-2.5 text-xs">
          {counts.map((item) => {
            const pct = Math.round((item.count / total) * 100);
            return (
              <li
                key={item.key}
                className="flex items-center justify-between gap-3"
              >
                <span className="flex items-center gap-2 text-[#444746]">
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.label}
                </span>
                <span className="font-medium text-[#141416] tabular-nums">
                  {item.count}{" "}
                  <span className="font-normal text-[#757882]">({pct}%)</span>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
