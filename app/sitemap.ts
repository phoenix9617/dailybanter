import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { getPostPath } from "@/lib/post-url";

const THREADS_PER_SHARD = 5000;

function hasValidDbUrl(): boolean {
  const url = process.env.DATABASE_URL || "";
  return url.startsWith("postgres://") || url.startsWith("postgresql://");
}

function normalizeTag(raw: string): string {
  return String(raw || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export async function generateSitemaps() {
  const fallback = [{ id: 0 }, { id: 1 }, { id: 2 }];
  if (!hasValidDbUrl()) {
    return fallback;
  }

  try {
    const totalThreads = await prisma.post.count({
      where: {
        isSpam: false,
        board: { slug: { not: "" } },
      },
    });
    const threadShardCount = Math.max(1, Math.ceil(totalThreads / THREADS_PER_SHARD));
    const shards = [{ id: 0 }];
    for (let i = 1; i <= threadShardCount; i += 1) {
      shards.push({ id: i });
    }
    return shards;
  } catch (err) {
    console.error("generateSitemaps count fallback:", err);
    return fallback;
  }
}

export default async function sitemap(props: {
  id: Promise<string>;
}): Promise<MetadataRoute.Sitemap> {
  const rawId = await props.id;
  const shardId = Number(rawId) || 0;
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://dailybanter.site").replace(/\/+$/, "");

  if (!hasValidDbUrl()) {
    return shardId === 0
      ? [{ url: baseUrl, lastModified: new Date(), changeFrequency: "hourly", priority: 1 }]
      : [];
  }

  try {
    if (shardId === 0) {
      const [boards, recentTaggedPosts, latestBoardPosts] = await Promise.all([
        prisma.board.findMany({
          where: { posts: { some: { isSpam: false } } },
          select: { slug: true, createdAt: true },
          orderBy: { slug: "asc" },
        }),
        prisma.post.findMany({
          where: { isSpam: false, tags: { not: "" } },
          select: { tags: true, createdAt: true },
          orderBy: { createdAt: "desc" },
          take: 4000,
        }),
        prisma.post.findMany({
          where: { isSpam: false, board: { slug: { not: "" } } },
          select: { createdAt: true, board: { select: { slug: true } } },
          orderBy: { createdAt: "desc" },
          take: 4000,
        }),
      ]);

      const latestPostByBoard = new Map<string, Date>();
      for (const post of latestBoardPosts) {
        const slug = post.board?.slug;
        if (slug && !latestPostByBoard.has(slug)) {
          latestPostByBoard.set(slug, post.createdAt);
        }
      }

      const tagStats = new Map<string, { count: number; latest: Date }>();
      for (const p of recentTaggedPosts) {
        for (const raw of String(p.tags || "").split(",")) {
          const slug = normalizeTag(raw);
          if (!slug) continue;
          const existing = tagStats.get(slug);
          if (!existing) {
            tagStats.set(slug, { count: 1, latest: p.createdAt });
          } else {
            existing.count += 1;
            if (p.createdAt > existing.latest) existing.latest = p.createdAt;
          }
        }
      }

      const staticRoutes: MetadataRoute.Sitemap = [
        {
          url: baseUrl,
          lastModified: new Date(),
          changeFrequency: "hourly",
          priority: 1,
        },
      ];

      const boardRoutes: MetadataRoute.Sitemap = boards.map((b) => ({
        url: `${baseUrl}/r/${encodeURIComponent(b.slug)}`,
        lastModified: latestPostByBoard.get(b.slug) || b.createdAt,
        changeFrequency: "daily",
        priority: 0.8,
      }));

      // Only include tags with >= 2 posts (matches index/noindex rule in /t/[tag])
      const tagRoutes: MetadataRoute.Sitemap = Array.from(tagStats.entries())
        .filter(([, meta]) => meta.count >= 2)
        .sort((a, b) => b[1].count - a[1].count)
        .slice(0, 1000)
        .map(([slug, meta]) => ({
          url: `${baseUrl}/t/${encodeURIComponent(slug)}`,
          lastModified: meta.latest,
          changeFrequency: "daily",
          priority: 0.7,
        }));

      return [...staticRoutes, ...boardRoutes, ...tagRoutes];
    }

    // Thread shards (1 => offset 0, 2 => offset 5000)
    const skip = (shardId - 1) * THREADS_PER_SHARD;
    const posts = await prisma.post.findMany({
      where: {
        isSpam: false,
        board: { slug: { not: "" } },
      },
      select: {
        id: true,
        title: true,
        createdAt: true,
        editedAt: true,
        board: { select: { slug: true } },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: THREADS_PER_SHARD,
    });

    return posts
      .filter((p) => Boolean(p.board?.slug))
      .map((p) => {
        const postPath = getPostPath({
          boardSlug: p.board.slug,
          id: p.id,
          title: p.title,
        });
        return {
          url: `${baseUrl}${postPath.startsWith("/") ? postPath : `/${postPath}`}`,
          lastModified: p.editedAt || p.createdAt,
          changeFrequency: "weekly",
          priority: 0.6,
        };
      });
  } catch (err) {
    console.error(`sitemap shard ${shardId} fallback:`, err);
    return shardId === 0
      ? [{ url: baseUrl, lastModified: new Date(), changeFrequency: "hourly", priority: 1 }]
      : [];
  }
}
