import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { getPostPath } from "@/lib/post-url";

function hasValidDbUrl(): boolean {
  const url = process.env.DATABASE_URL || "";
  return url.startsWith("postgres://") || url.startsWith("postgresql://");
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://dailybanter.site").replace(/\/+$/, "");

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: "hourly",
      priority: 1,
    },
  ];

  if (!hasValidDbUrl()) {
    return staticRoutes;
  }

  try {
    const [boards, posts] = await Promise.all([
      prisma.board.findMany({
        where: {
          posts: {
            some: { isSpam: false },
          },
        },
        select: { slug: true, createdAt: true },
        orderBy: { slug: "asc" },
      }),
      prisma.post.findMany({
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
        take: 1000,
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const boardRoutes: MetadataRoute.Sitemap = boards.map((b) => ({
      url: `${baseUrl}/?board=${encodeURIComponent(b.slug)}`,
      lastModified: b.createdAt,
      changeFrequency: "daily",
      priority: 0.7,
    }));

    const postRoutes: MetadataRoute.Sitemap = posts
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

    return [...staticRoutes, ...boardRoutes, ...postRoutes];
  } catch (err) {
    console.error("sitemap generation fallback:", err);
    return staticRoutes;
  }
}
