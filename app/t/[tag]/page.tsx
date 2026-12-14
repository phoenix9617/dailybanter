import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getPostPath } from "@/lib/post-url";

type PageProps = {
  params: Promise<{ tag: string }>;
};

function normalizeTag(raw: string): string {
  return decodeURIComponent(raw || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function formatTagLabel(slug: string): string {
  return slug
    .split(/[-_]+/)
    .filter(Boolean)
    .map((w) => (w.length <= 3 ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)))
    .join(" ");
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { tag: rawTag } = await params;
  const tag = normalizeTag(rawTag);
  const label = formatTagLabel(tag || "Topic");
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://dailybanter.site").replace(/\/+$/, "");
  const canonicalUrl = `${baseUrl}/t/${encodeURIComponent(tag)}`;

  const count = tag
    ? await prisma.post.count({
        where: {
          isSpam: false,
          tags: { contains: tag, mode: "insensitive" },
        },
      })
    : 0;

  return {
    title: `${label} Discussions, News & Threads | DailyBanter`,
    description: `Browse ${count.toLocaleString("en-US")} curated threads, news updates, and community discussions tagged #${tag} on DailyBanter.`,
    alternates: {
      canonical: canonicalUrl,
    },
    robots: count >= 2 ? { index: true, follow: true } : { index: false, follow: true },
    openGraph: {
      title: `${label} (#${tag}) — DailyBanter`,
      description: `Latest threads and discussions tagged #${tag} on DailyBanter.`,
      url: canonicalUrl,
      type: "website",
    },
  };
}

async function DynamicTagHub({ params }: PageProps) {
  const { tag: rawTag } = await params;
  const tag = normalizeTag(rawTag);
  if (!tag) notFound();

  const rawPosts = await prisma.post.findMany({
    where: {
      isSpam: false,
      tags: { contains: tag, mode: "insensitive" },
      board: { slug: { not: "" } },
    },
    select: {
      id: true,
      title: true,
      body: true,
      url: true,
      tags: true,
      createdAt: true,
      board: { select: { slug: true, name: true } },
      author: { select: { username: true } },
      _count: { select: { comments: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 150,
  });

  // Exact token match against comma-separated tags
  const posts = rawPosts.filter((p) =>
    String(p.tags || "")
      .split(",")
      .map((t) => normalizeTag(t))
      .includes(tag)
  );

  if (posts.length === 0) {
    notFound();
  }

  // Collect co-occurring tags for internal hub cross-linking
  const relatedCounts = new Map<string, number>();
  for (const p of posts) {
    for (const raw of String(p.tags || "").split(",")) {
      const t = normalizeTag(raw);
      if (t && t !== tag) {
        relatedCounts.set(t, (relatedCounts.get(t) || 0) + 1);
      }
    }
  }
  const relatedTags = Array.from(relatedCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 16)
    .map(([slug, count]) => ({ slug, count }));

  const label = formatTagLabel(tag);
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://dailybanter.site").replace(/\/+$/, "");
  const hubUrl = `${baseUrl}/t/${encodeURIComponent(tag)}`;

  const collectionJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `${label} Discussions (#${tag})`,
    description: `Curated threads and discussions tagged #${tag} on DailyBanter.`,
    url: hubUrl,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: posts.length,
      itemListElement: posts.slice(0, 30).map((p, idx) => {
        const path = getPostPath({
          id: p.id,
          boardSlug: p.board.slug,
          title: p.title,
        });
        return {
          "@type": "ListItem",
          position: idx + 1,
          url: `${baseUrl}${path.startsWith("/") ? path : `/${path}`}`,
          name: p.title,
        };
      }),
    },
  };

  return (
    <main className="min-h-screen bg-[#0B0D0E] text-neutral-100">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionJsonLd) }}
      />

      <div className="max-w-4xl mx-auto px-4 py-8">
        <nav aria-label="Breadcrumb" className="text-xs text-neutral-400 mb-4 flex items-center gap-2">
          <Link href="/" className="hover:text-white">
            Home
          </Link>
          <span>/</span>
          <span className="text-neutral-300">Topic</span>
          <span>/</span>
          <span className="text-orange-400 font-medium">#{tag}</span>
        </nav>

        <header className="border-b border-neutral-800 pb-6 mb-6">
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            {label} <span className="text-orange-400 text-lg font-mono">#{tag}</span>
          </h1>
          <p className="text-sm text-neutral-400 mt-2">
            Showing {posts.length} discussion {posts.length === 1 ? "thread" : "threads"} tagged{" "}
            <strong className="text-neutral-200">#{tag}</strong> across DailyBanter communities.
          </p>

          {relatedTags.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-xs text-neutral-500 uppercase tracking-wider mr-1">Related topics:</span>
              {relatedTags.map((rt) => (
                <Link
                  key={rt.slug}
                  href={`/t/${encodeURIComponent(rt.slug)}`}
                  className="text-xs px-2.5 py-1 rounded-full bg-neutral-900 border border-neutral-800 text-neutral-300 hover:border-orange-500/60 hover:text-white transition"
                >
                  #{rt.slug} <span className="text-neutral-500">({rt.count})</span>
                </Link>
              ))}
            </div>
          )}
        </header>

        <section aria-label={`Threads tagged ${tag}`} className="space-y-3">
          {posts.map((post) => {
            const href = getPostPath({
              id: post.id,
              boardSlug: post.board.slug,
              title: post.title,
            });
            const snippet = String(post.body || "")
              .replace(/\s+/g, " ")
              .trim()
              .slice(0, 220);

            return (
              <article
                key={post.id}
                className="p-4 rounded-xl bg-[#121518] border border-neutral-800/90 hover:border-neutral-700 transition"
              >
                <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-400 mb-1.5">
                  <Link
                    href={`/r/${encodeURIComponent(post.board.slug)}`}
                    className="font-semibold text-orange-400 hover:underline"
                  >
                    r/{post.board.slug}
                  </Link>
                  <span>•</span>
                  <span>Posted by u/{post.author.username}</span>
                  <span>•</span>
                  <time dateTime={post.createdAt.toISOString()}>
                    {post.createdAt.toISOString().slice(0, 10)}
                  </time>
                  <span>•</span>
                  <span>{post._count.comments} comments</span>
                </div>

                <h2 className="text-base sm:text-lg font-semibold text-neutral-100 leading-snug">
                  <Link href={href} className="hover:text-orange-400 transition">
                    {post.title}
                  </Link>
                </h2>

                {snippet && (
                  <p className="text-sm text-neutral-400 mt-1.5 line-clamp-2">{snippet}</p>
                )}
              </article>
            );
          })}
        </section>
      </div>
    </main>
  );
}

export default function TagHubPage({ params }: PageProps) {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#0B0D0E] text-neutral-400 flex items-center justify-center p-6">
          <div className="text-sm">Loading topic hub...</div>
        </main>
      }
    >
      <DynamicTagHub params={params} />
    </Suspense>
  );
}
