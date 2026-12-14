import React, { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { getPostPath } from "@/lib/post-url";
import { parsePostTags } from "@/lib/tags";
import DailyBanterApp from "@/components/DailyBanterClient";

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://dailybanter.site").replace(/\/+$/, "");

function hasValidDbUrl(): boolean {
  const url = process.env.DATABASE_URL || "";
  return url.startsWith("postgres://") || url.startsWith("postgresql://");
}

interface BoardPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: BoardPageProps): Promise<Metadata> {
  await connection();
  const { slug: rawSlug } = await params;
  const slug = decodeURIComponent(rawSlug || "").trim().toLowerCase();

  if (!slug) {
    return {
      title: "Boards | DailyBanter",
      description: "Explore community boards, polls, and threaded discussions on DailyBanter.",
      alternates: { canonical: "/" },
    };
  }

  const canonicalPath = `/r/${encodeURIComponent(slug)}`;

  if (!hasValidDbUrl()) {
    return {
      title: `${slug} Discussions & Threads`,
      description: `Latest discussions, links, and threads in ${slug} on DailyBanter.`,
      alternates: { canonical: canonicalPath },
    };
  }

  try {
    const board = await prisma.board.findUnique({
      where: { slug },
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
    const description =
      board.description?.trim() ||
      `Latest discussions, polls, and threads in ${boardTitle} on DailyBanter.`;

    return {
      title: `${boardTitle} Discussions & Threads`,
      description: description.slice(0, 160),
      alternates: { canonical: `/r/${encodeURIComponent(board.slug)}` },
      robots: hasPosts ? { index: true, follow: true } : { index: false, follow: true },
    };
  } catch {
    return {
      title: `${slug} Discussions & Threads`,
      description: `Latest discussions, links, and threads in ${slug} on DailyBanter.`,
      alternates: { canonical: canonicalPath },
    };
  }
}

async function BoardDirectorySection({ params }: BoardPageProps) {
  await connection();
  const { slug: rawSlug } = await params;
  const slug = decodeURIComponent(rawSlug || "").trim().toLowerCase();

  if (!slug || !hasValidDbUrl()) {
    return null;
  }

  try {
    const [board, boards, posts] = await Promise.all([
      prisma.board.findUnique({
        where: { slug },
        select: { slug: true, name: true, description: true },
      }),
      prisma.board.findMany({
        where: { posts: { some: { isSpam: false } } },
        select: { slug: true, name: true },
        orderBy: { slug: "asc" },
        take: 60,
      }),
      prisma.post.findMany({
        where: {
          isSpam: false,
          board: { slug },
        },
        select: {
          id: true,
          title: true,
          tags: true,
          createdAt: true,
          board: { select: { slug: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
    ]);

    const boardTagCounts = new Map<string, number>();
    for (const p of posts) {
      for (const t of parsePostTags(p.tags)) {
        boardTagCounts.set(t, (boardTagCounts.get(t) || 0) + 1);
      }
    }
    const boardTags = Array.from(boardTagCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([tag]) => tag);

    const boardName = board?.name || slug;
    const collectionJsonLd = {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: `${boardName} - DailyBanter`,
      url: `${siteUrl}/r/${encodeURIComponent(slug)}`,
      description:
        board?.description?.trim() ||
        `Discussions and threads in ${boardName} on DailyBanter.`,
    };

    return (
      <>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionJsonLd) }}
        />
        <nav aria-label="Board and thread directory" className="sr-only">
          {boardTags.map((tag) => (
            <a key={tag} href={`/t/${encodeURIComponent(tag)}`}>
              #{tag}
            </a>
          ))}
          <a href="/">Home</a>
          {boards.map((b) => (
            <a key={b.slug} href={`/r/${encodeURIComponent(b.slug)}`}>
              {b.name || b.slug}
            </a>
          ))}
          {posts.map((p) => {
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
      </>
    );
  } catch {
    return null;
  }
}

export default function BoardPage({ params }: BoardPageProps) {
  return (
    <>
      <DailyBanterApp />
      <Suspense fallback={null}>
        <BoardDirectorySection params={params} />
      </Suspense>
    </>
  );
}
