"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Clock, Search } from "lucide-react";
import CmsPageHero from "@/components/CmsPageHero";
import SiteFooter from "@/components/SiteFooter";
import { fetchPublicCms, formatCmsDate, formatLabel, resolveMediaUrl } from "@/lib/cms";

const CATEGORIES = [
  { id: "all", label: "All" },
  { id: "article", label: "Articles" },
  { id: "industry_update", label: "Industry Updates" },
  { id: "announcement", label: "Announcements" },
  { id: "guide", label: "Guides" },
];

export default function BlogPage() {
  const [pageMeta, setPageMeta] = useState({
    eyebrow: "Blog & Insights",
    headline: "Research, industry updates & company news",
    subheadline:
      "Actionable commentary on commercial real estate debt, underwriting best practices, regulatory readiness, and Accrelith product announcements.",
  });
  const [posts, setPosts] = useState([]);
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      fetchPublicCms("/pages/page_blog", { signal: controller.signal }),
      fetchPublicCms("/blog", { signal: controller.signal }),
    ])
      .then(([pageRes, blogRes]) => {
        if (pageRes?.page?.content) {
          setPageMeta((prev) => ({ ...prev, ...pageRes.page.content }));
        }
        if (Array.isArray(blogRes?.posts)) {
          setPosts(blogRes.posts);
        }
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return posts.filter((post) => {
      if (category !== "all" && post.category !== category) return false;
      if (!q) return true;
      return [post.title, post.excerpt, post.authorName, ...(post.tags || [])].some((v) =>
        String(v || "").toLowerCase().includes(q)
      );
    });
  }, [posts, category, query]);

  return (
    <main className="flex-1 bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <CmsPageHero
        eyebrow={pageMeta.eyebrow}
        headline={pageMeta.headline}
        subheadline={pageMeta.subheadline}
        bannerUrl={pageMeta.heroBannerUrl}
      />

      <section className="mx-auto max-w-6xl px-5 py-14 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div role="tablist" aria-label="Filter articles by category" className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={category === cat.id}
                onClick={() => setCategory(cat.id)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  category === cat.id
                    ? "bg-[var(--nav-active-bg)] text-[var(--nav-active-ink)]"
                    : "border border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--ink-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <search className="relative w-full sm:w-72">
            <label htmlFor="blog-search" className="visually-hidden">
              Search articles
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#757882]"
              aria-hidden="true"
            />
            <input
              id="blog-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search insights, tags..."
              className="w-full rounded-full border border-[#e2e2ea] bg-white py-2 pl-10 pr-4 text-sm text-[#141416] focus:border-[#5e3bee]"
            />
          </search>
        </div>

        {loading ? (
          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="m3-card h-72 animate-pulse bg-white p-6" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="m3-card mt-10 p-10 text-center text-sm text-[#5c5f66]">
            No published articles match your filter.
          </div>
        ) : (
          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((post) => {
              const cover = resolveMediaUrl(post.coverImageUrl);
              return (
                <article
                  key={post._id}
                  className="m3-card m3-card-interactive flex flex-col overflow-hidden"
                >
                  {cover ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={cover} alt={post.title} className="h-44 w-full object-cover" />
                  ) : (
                    <div className="flex h-28 items-end bg-[var(--surface-inset)] p-5">
                      <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                        {formatLabel(post.category)}
                      </span>
                    </div>
                  )}

                  <div className="flex flex-1 flex-col p-6">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#6d6f78]">
                      <span className="font-medium text-[#5e3bee]">{formatLabel(post.category)}</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {post.readTimeMinutes || 4} min read
                      </span>
                    </div>

                    <h2 className="mt-3 text-lg font-semibold leading-snug text-[#141416]">
                      <Link href={`/blog/${post.slug}`} className="hover:text-[#4b29d6]">
                        {post.title}
                      </Link>
                    </h2>

                    <p className="mt-2 flex-1 text-sm leading-relaxed text-[#5c5f66]">
                      {post.excerpt}
                    </p>

                    {Array.isArray(post.tags) && post.tags.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {post.tags.slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full bg-[#f5f1ff] px-2 py-0.5 text-[10px] font-medium text-[#4b29d6]"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="mt-5 flex items-center justify-between border-t border-[#efedf7] pt-4 text-xs">
                      <span className="text-[#6d6f78]">
                        {post.authorName} · {formatCmsDate(post.publishedAt || post.createdAt)}
                      </span>
                      <Link
                        href={`/blog/${post.slug}`}
                        className="inline-flex items-center gap-1 font-semibold text-[#5e3bee] hover:text-[#4b29d6]"
                      >
                        Read <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <SiteFooter />
    </main>
  );
}
