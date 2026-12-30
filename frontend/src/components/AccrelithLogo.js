const MARK_SIZE_CLASSES = {
  sm: "h-7 w-auto",
  md: "h-8 w-auto",
  lg: "h-12 w-auto",
};

const LOCKUP_MARK_SIZE_CLASSES = {
  sm: "h-6 w-auto",
  md: "h-7 w-auto",
  lg: "h-9 w-auto",
};

const LOCKUP_TEXT_SIZE_CLASSES = {
  sm: "text-base",
  md: "text-lg",
  lg: "text-2xl",
};

const FULL_MARK_SIZE_CLASSES = {
  sm: "h-11 w-auto",
  md: "h-12 w-auto",
  lg: "h-14 w-auto sm:h-16",
};

const FULL_TITLE_SIZE_CLASSES = {
  sm: "text-[1.75rem]",
  md: "text-[2rem]",
  lg: "text-[2.25rem] sm:text-[2.65rem]",
};

const FULL_TAGLINE_SIZE_CLASSES = {
  sm: "text-[7px] tracking-[0.04em]",
  md: "text-[7.8px] tracking-[0.05em]",
  lg: "text-[8.8px] sm:text-[10.4px] tracking-[0.04em]",
};

const BRAND_TEAL = "#1A8C86";
const BRAND_BRONZE = "#C78C63";
const BRAND_NAVY_LIGHT = "#111D28";
const BRAND_NAVY_DARK = "#F8FAFC";

function LogoMarkPaths({ tone }) {
  const isDark = tone === "dark";
  const isMono = tone === "mono";
  const isAuto = tone === "auto";
  const tealFill = isMono ? "currentColor" : BRAND_TEAL;
  const navyFill = isMono
    ? "currentColor"
    : isAuto
      ? "var(--ink-primary)"
      : isDark
        ? BRAND_NAVY_DARK
        : BRAND_NAVY_LIGHT;
  const bronzeFill = isMono ? "currentColor" : BRAND_BRONZE;

  return (
    <>
      <polygon
        points="48.50,2.00 73.66,48.20 67.16,60.17 48.50,25.79 15.00,87.50 2.00,87.50"
        fill={tealFill}
      />
      <polygon
        points="86.26,71.41 95.00,87.50 82.00,87.50 79.76,83.38"
        fill={tealFill}
      />
      <polygon
        points="54.68,2.00 67.68,2.00 83.21,30.61 76.71,42.58"
        fill={navyFill}
      />
      <polygon
        points="48.50,37.03 55.00,49.00 49.10,59.88 60.90,59.88 67.15,71.38 42.85,71.38 34.10,87.50 21.10,87.50"
        fill={navyFill}
      />
      <polygon
        points="86.26,36.22 114.10,87.50 101.10,87.50 86.26,60.17 76.71,77.76 70.21,65.79"
        fill={bronzeFill}
      />
    </>
  );
}

/**
 * Accrelith vector brand logo derived from logos/logo1.webp.
 * Supports "mark" (icon only), "lockup" (icon + ACCRELITH wordmark),
 * "full" (horizontal lockup with tagline), and "app-icon" (teal rounded badge).
 */
export default function AccrelithLogo({
  variant = "lockup",
  tone = "light",
  size = "md",
  className = "",
  decorative = false,
}) {
  const isDark = tone === "dark";

  if (variant === "app-icon") {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 128 128"
        fill="none"
        role={decorative ? undefined : "img"}
        aria-label={decorative ? undefined : "Accrelith"}
        aria-hidden={decorative || undefined}
        className={className || MARK_SIZE_CLASSES[size] || MARK_SIZE_CLASSES.md}
      >
        <rect width="128" height="128" rx="30" fill="#1A8885" />
        <g transform="translate(15, 26.2) scale(0.845)">
          <polygon
            points="48.50,2.00 73.66,48.20 67.16,60.17 48.50,25.79 15.00,87.50 2.00,87.50"
            fill="#F8FAFC"
          />
          <polygon
            points="86.26,71.41 95.00,87.50 82.00,87.50 79.76,83.38"
            fill="#F8FAFC"
          />
          <polygon
            points="54.68,2.00 67.68,2.00 83.21,30.61 76.71,42.58"
            fill="#F8FAFC"
          />
          <polygon
            points="48.50,37.03 55.00,49.00 49.10,59.88 60.90,59.88 67.15,71.38 42.85,71.38 34.10,87.50 21.10,87.50"
            fill="#F8FAFC"
          />
          <polygon
            points="86.26,36.22 114.10,87.50 101.10,87.50 86.26,60.17 76.71,77.76 70.21,65.79"
            fill={BRAND_BRONZE}
          />
        </g>
      </svg>
    );
  }

  if (variant === "mark") {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 116 90"
        fill="none"
        role={decorative ? undefined : "img"}
        aria-label={decorative ? undefined : "Accrelith"}
        aria-hidden={decorative || undefined}
        className={className || MARK_SIZE_CLASSES[size] || MARK_SIZE_CLASSES.md}
      >
        <LogoMarkPaths tone={tone} />
      </svg>
    );
  }

  if (variant === "full") {
    const wordmarkColor =
      tone === "mono"
        ? "text-[#0a0a0a]"
        : tone === "auto"
          ? "text-[var(--ink-primary)]"
          : isDark
            ? "text-white"
            : "text-[#111d28]";
    const taglineColor =
      tone === "mono"
        ? "text-[#1f2937]"
        : tone === "auto"
          ? "text-[var(--ink-secondary)]"
          : isDark
            ? "text-[#e2e8f0]"
            : "text-[#1f2e3b]";

    return (
      <span
        role={decorative ? undefined : "img"}
        aria-label={
          decorative
            ? undefined
            : "Accrelith — From Property Potential to Investment Possibility"
        }
        aria-hidden={decorative || undefined}
        className={`inline-flex max-w-full items-center gap-3 ${className}`}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 116 90"
          fill="none"
          aria-hidden="true"
          className={`${FULL_MARK_SIZE_CLASSES[size] || FULL_MARK_SIZE_CLASSES.md} shrink-0`}
        >
          <LogoMarkPaths tone={tone} />
        </svg>
        <span className="flex min-w-0 flex-col items-stretch justify-center leading-none">
          <span
            className={`font-display font-extrabold tracking-[0.015em] leading-[0.95] ${
              FULL_TITLE_SIZE_CLASSES[size] || FULL_TITLE_SIZE_CLASSES.md
            } ${wordmarkColor}`}
          >
            ACCRELITH
          </span>
          <span
            className={`mt-1 font-display font-semibold leading-none whitespace-nowrap uppercase ${
              FULL_TAGLINE_SIZE_CLASSES[size] || FULL_TAGLINE_SIZE_CLASSES.md
            } ${taglineColor}`}
          >
            From Property Potential to Investment Possibility
          </span>
        </span>
      </span>
    );
  }

  const wordmarkColor =
    tone === "mono"
      ? "text-[#0a0a0a]"
      : tone === "auto"
        ? "text-[var(--ink-primary)]"
        : isDark
          ? "text-white"
          : "text-[#111d28]";

  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 116 90"
        fill="none"
        aria-hidden="true"
        className={LOCKUP_MARK_SIZE_CLASSES[size] || LOCKUP_MARK_SIZE_CLASSES.md}
      >
        <LogoMarkPaths tone={tone} />
      </svg>
      <span
        className={`font-display font-extrabold tracking-tight leading-none ${wordmarkColor} ${
          LOCKUP_TEXT_SIZE_CLASSES[size] || LOCKUP_TEXT_SIZE_CLASSES.md
        }`}
      >
        ACCRELITH
      </span>
    </span>
  );
}
