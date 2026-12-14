import { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { getPostPath } from "@/lib/post-url";
import { parsePostTags } from "@/lib/tags";
import DailyBanterApp from "@/components/DailyBanterClient";

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://dailybanter.site").replace(/\/+$/, "");

function hasValidDbUrl(): boolean {
  const url = process.env.DATABASE_URL || "";
  return url.startsWith("postgres://") || url.startsWith("postgresql://");
}

type SearchParamsInput =
  | Promise<{ [key: string]: string | string[] | undefined }>
  | { [key: string]: string | string[] | undefined };

function getSingleParam(val: string | string[] | undefined): string {
  if (Array.isArray(val)) return (val[0] || "").trim().toLowerCase();
  return (val || "").trim().toLowerCase();
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams?: SearchParamsInput;
}): Promise<Metadata> {
  const resolved = searchParams ? await searchParams : {};
  const boardSlug = getSingleParam(resolved.board);

  if (!boardSlug || boardSlug === "all") {
    return {
      title: "DailyBanter - Community Boards, Polls & Threads",
      description:
        "Join community boards, polls, and threaded discussions across tech, finance, culture, and daily news on DailyBanter.",
      alternates: {
        canonical: "/",
      },
    };
  }

  if (!hasValidDbUrl()) {
    const canonicalPath = `/?board=${encodeURIComponent(boardSlug)}`;
    return {
      title: `${boardSlug} Discussions & Threads`,
      description: `Latest discussions, links, and threads in ${boardSlug} on DailyBanter.`,
      alternates: { canonical: canonicalPath },
    };
  }

  try {
    const board = await prisma.board.findUnique({
      where: { slug: boardSlug },
      select: {
        slug: true,
        name: true,
        description: true,
        _count: { select: { posts: { where: { isSpam: false } } } },
      },
    });

    if (!board) {
      return {
        title: "Board Not Found | DailyBanter",
        description: "Explore active community boards and discussions on DailyBanter.",
        robots: { index: false, follow: true },
      };
    }

    const boardTitle = board.name || board.slug;
    const hasPosts = board._count.posts > 0;
    const canonicalPath = `/?board=${encodeURIComponent(board.slug)}`;
    const desc =
      board.description?.trim() ||
      `Latest discussions, links, and threads in ${boardTitle} on DailyBanter.`;

    return {
      title: `${boardTitle} Discussions & Threads`,
      description: desc.slice(0, 160),
      alternates: {
        canonical: canonicalPath,
      },
      robots: hasPosts ? { index: true, follow: true } : { index: false, follow: true },
    };
  } catch {
    return {
      title: `${boardSlug} Discussions & Threads`,
      description: `Latest discussions, links, and threads in ${boardSlug} on DailyBanter.`,
      alternates: { canonical: `/?board=${encodeURIComponent(boardSlug)}` },
    };
  }
}

async function DynamicMarker() {
  await connection();
  return null;
}

async function DirectoryLinks() {
  await connection();
  if (!hasValidDbUrl()) {
    return null;
  }

  try {
    const [boards, recentPosts, tagSamplePosts] = await Promise.all([
      prisma.board.findMany({
        where: { posts: { some: { isSpam: false } } },
        select: { slug: true, name: true },
        orderBy: { slug: "asc" },
        take: 60,
      }),
      prisma.post.findMany({
        where: { isSpam: false, board: { slug: { not: "" } } },
        select: {
          id: true,
          title: true,
          board: { select: { slug: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
      prisma.post.findMany({
        where: { isSpam: false, tags: { not: "" } },
        select: { tags: true },
        orderBy: { createdAt: "desc" },
        take: 250,
      }),
    ]);

    const homeTagCounts = new Map<string, number>();
    for (const p of tagSamplePosts) {
      for (const t of parsePostTags(p.tags)) {
        homeTagCounts.set(t, (homeTagCounts.get(t) || 0) + 1);
      }
    }
    const topHomeTags = Array.from(homeTagCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 40)
      .map(([tag]) => tag);

    return (
      <nav aria-label="Directory links" className="sr-only">
        {topHomeTags.map((tag) => (
          <a key={tag} href={`/t/${encodeURIComponent(tag)}`}>
            #{tag}
          </a>
        ))}
        {boards.map((b) => (
          <a key={b.slug} href={`/r/${encodeURIComponent(b.slug)}`}>
            {b.name || b.slug}
          </a>
        ))}
        {recentPosts
          .filter((p) => Boolean(p.board?.slug))
          .map((p) => {
            const href = getPostPath({
              id: p.id,
              boardSlug: p.board.slug,
              title: p.title,
            });
            return (
              <a key={p.id} href={href}>
                {p.title}
              </a>
            );
          })}
      </nav>
    );
  } catch {
    return null;
  }
}

export default function HomePage() {
  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "DailyBanter",
    url: siteUrl,
    description: "Community boards, polls, and threaded discussions on DailyBanter.",
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
      />
      <DailyBanterApp />
      <Suspense fallback={null}>
        <DynamicMarker />
        <DirectoryLinks />
      </Suspense>
    </>
  );
}
