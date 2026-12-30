"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Calendar, Clock, User } from "lucide-react";
import SafeRichText from "@/components/SafeRichText";
import SiteFooter from "@/components/SiteFooter";
import {
  fetchPublicCms,
  formatCmsDate,
  formatLabel,
  isDirectVideoUrl,
  resolveMediaUrl,
} from "@/lib/cms";

export default function BlogDetailPage() {
  const params = useParams();
  const slug = String(params?.slug || "");
  const [post, setPost] = useState(null);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!slug) return;
    const controller = new AbortController();
    fetchPublicCms(`/blog/${encodeURIComponent(slug)}`, { signal: controller.signal })
      .then((data) => {
        if (data?.post) {
          setPost(data.post);
          setRelated(Array.isArray(data.related) ? data.related : []);
        } else {
          setNotFound(true);
        }
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [slug]);

  const cover = resolveMediaUrl(post?.coverImageUrl);
  const video = resolveMediaUrl(post?.videoUrl);

  return (
    <main className="flex-1 bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <div className="mx-auto max-w-3xl px-5 py-12 sm:px-6 sm:py-16">
        <Link
          href="/blog"
          className="inline-flex items-center gap-1.5 rounded-full bg-[#f5f1ff] px-3.5 py-1.5 text-xs font-semibold text-[#4b29d6] hover:bg-[#ebe2ff]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Blog &amp; Insights
        </Link>

        {loading ? (
          <div className="mt-8 space-y-4">
            <div className="h-8 w-3/4 animate-pulse rounded-lg bg-[#f2ecff]" />
            <div className="h-4 w-1/2 animate-pulse rounded-lg bg-[#f5f1ff]" />
            <div className="h-64 animate-pulse rounded-2xl bg-[#faf9fd]" />
          </div>
        ) : notFound || !post ? (
          <div className="m3-card mt-8 p-10 text-center">
            <h1 className="text-2xl font-semibold text-[#141416]">Article not found</h1>
            <p className="mt-2 text-sm text-[#5c5f66]">
              This article may have been unpublished or moved.
            </p>
            <Link href="/blog" className="btn-m3-primary mt-6 px-6 py-2.5 text-sm">
              Browse all articles
            </Link>
          </div>
        ) : (
          <article className="mt-6">
            <span className="inline-flex rounded-full bg-[#f2ecff] px-3 py-1 text-xs font-semibold text-[#5e3bee]">
              {formatLabel(post.category)}
            </span>

            <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-[#141416] sm:text-4xl sm:leading-tight">
              {post.title}
            </h1>

            <p className="mt-4 text-lg leading-relaxed text-[#5c5f66]">{post.excerpt}</p>

            <div className="mt-6 flex flex-wrap items-center gap-4 border-y border-[#ececf1] py-4 text-xs text-[#5c5f66]">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#141416]">
                <User className="h-3.5 w-3.5 text-[#5e3bee]" aria-hidden="true" />
                {post.authorName}
                {post.authorRole ? ` · ${post.authorRole}` : ""}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-[#5e3bee]" aria-hidden="true" />
                {formatCmsDate(post.publishedAt || post.createdAt)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-[#5e3bee]" aria-hidden="true" />
                {post.readTimeMinutes || 4} min read
              </span>
            </div>

            {cover && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={cover}
                alt={post.title}
                className="mt-8 w-full rounded-2xl border border-[#ececf1] object-cover"
              />
            )}

            {video && isDirectVideoUrl(video) && (
              <video
                src={video}
                controls
                playsInline
                className="mt-8 w-full rounded-2xl border border-[#ececf1]"
              />
            )}

            <div className="mt-8">
              <SafeRichText content={post.content} />
            </div>

            {Array.isArray(post.tags) && post.tags.length > 0 && (
              <div className="mt-10 flex flex-wrap gap-2 border-t border-[#ececf1] pt-6">
                {post.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-[#f5f1ff] px-3 py-1 text-xs font-medium text-[#4b29d6]"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </article>
        )}

        {related.length > 0 && (
          <section className="mt-14 border-t border-[#ececf1] pt-10">
            <h2 className="text-xl font-semibold text-[#141416]">More insights</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              {related.map((item) => (
                <Link
                  key={item._id}
                  href={`/blog/${item.slug}`}
                  className="m3-card m3-card-interactive p-4"
                >
                  <p className="text-[10px] font-semibold uppercase text-[#5e3bee]">
                    {formatLabel(item.category)}
                  </p>
                  <h3 className="mt-1.5 text-sm font-semibold text-[#141416]">{item.title}</h3>
                  <p className="mt-1 text-xs text-[#6d6f78]">
                    {formatCmsDate(item.publishedAt)}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>

      <SiteFooter />
    </main>
  );
}
