import { prisma } from "@/lib/prisma";
import { getBaseUrl, hasValidDbUrl, renderUrlSetXml, xmlResponse } from "@/lib/sitemap-xml";


export async function GET() {
  const baseUrl = getBaseUrl();
  if (!hasValidDbUrl()) {
    return xmlResponse(renderUrlSetXml([]), 1800);
  }

  try {
    const boards = await prisma.board.findMany({
      where: { posts: { some: { isSpam: false } } },
      select: { slug: true, createdAt: true },
      orderBy: { slug: "asc" },
    });

    const entries = boards.map((b) => ({
      loc: `${baseUrl}/r/${encodeURIComponent(b.slug)}`,
      lastmod: b.createdAt,
      changefreq: "daily" as const,
      priority: 0.8,
    }));

    return xmlResponse(renderUrlSetXml(entries), 1800);
  } catch (err) {
    console.error("sitemap-communities error:", err);
    return xmlResponse(renderUrlSetXml([]), 600);
  }
}