import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = "https://dailybanter.site";

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: "hourly",
      priority: 1,
    },
  ];

  try {
    const [boards, posts] = await Promise.all([
      prisma.board.findMany({ select: { slug: true, createdAt: true } }),
      prisma.post.findMany({
        where: { isSpam: false },
        select: { id: true, createdAt: true, editedAt: true },
        take: 500,
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const boardRoutes: MetadataRoute.Sitemap = boards.map((b) => ({
      url: `${baseUrl}/?board=${encodeURIComponent(b.slug)}`,
      lastModified: b.createdAt,
      changeFrequency: "daily",
      priority: 0.7,
    }));

    const postRoutes: MetadataRoute.Sitemap = posts.map((p) => ({
      url: `${baseUrl}/?post=${encodeURIComponent(p.id)}`,
      lastModified: p.editedAt || p.createdAt,
      changeFrequency: "weekly",
      priority: 0.6,
    }));

    return [...staticRoutes, ...boardRoutes, ...postRoutes];
  } catch (err) {
    console.error("sitemap generation fallback:", err);
    return staticRoutes;
  }
}
