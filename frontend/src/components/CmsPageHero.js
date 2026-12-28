"use client";

import { isDirectVideoUrl, resolveMediaUrl } from "@/lib/cms";

export default function CmsPageHero({
  eyebrow,
  headline,
  subheadline,
  bannerUrl = "",
  videoUrl = "",
  actions = null,
}) {
  const safeBanner = resolveMediaUrl(bannerUrl);
  const safeVideo = resolveMediaUrl(videoUrl);

  return (
    <section className="relative overflow-hidden border-b border-[#ece7fa] bg-[radial-gradient(ellipse_at_top,_#e7dcff_0%,_#f5f1ff_48%,_#ffffff_92%)] px-5 pb-14 pt-12 sm:px-6 sm:pb-18 sm:pt-16">
      {safeBanner && !safeVideo && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-15">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={safeBanner} alt="" className="h-full w-full object-cover" />
        </div>
      )}

      {safeVideo && isDirectVideoUrl(safeVideo) && (
        <video
          aria-hidden="true"
          src={safeVideo}
          autoPlay
          muted
          loop
          playsInline
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-15"
        />
      )}

      <div className="relative z-10 mx-auto max-w-4xl text-center">
        {eyebrow && (
          <span className="hero-animate inline-flex items-center gap-1.5 rounded-full border border-[#d6c9ff] bg-white/90 px-3.5 py-1 text-xs font-semibold text-[#5e3bee] shadow-xs">
            {eyebrow}
          </span>
        )}
        <h1
          className="hero-animate mt-5 font-display text-3xl font-semibold tracking-tight text-[#141416] sm:text-5xl sm:leading-[1.1]"
          style={{ "--hero-delay": "60ms" }}
        >
          {headline}
        </h1>
        {subheadline && (
          <p
            className="hero-animate mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[#5c5f66] sm:text-lg"
            style={{ "--hero-delay": "120ms" }}
          >
            {subheadline}
          </p>
        )}
        {actions && (
          <div
            className="hero-animate mt-7 flex flex-wrap items-center justify-center gap-3"
            style={{ "--hero-delay": "180ms" }}
          >
            {actions}
          </div>
        )}
      </div>
    </section>
  );
}
