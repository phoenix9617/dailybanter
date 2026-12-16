import { prisma } from "@/lib/prisma";
import { getBaseUrl, hasValidDbUrl, renderUrlSetXml, USER_PROFILE_PREFIX, xmlResponse } from "@/lib/sitemap-xml";


export async function GET() {
  const baseUrl = getBaseUrl();
  if (!hasValidDbUrl()) {
    return xmlResponse(renderUrlSetXml([]), 1800);
  }

  try {
    const users = await prisma.user.findMany({
      select: { username: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 10000,
    });

    const entries = users
      .filter((u) => Boolean(u.username))
      .map((u) => ({
        loc: `${baseUrl}${USER_PROFILE_PREFIX}/${encodeURIComponent(u.username)}`,
        lastmod: u.createdAt,
        changefreq: "weekly" as const,
        priority: 0.5,
      }));

    return xmlResponse(renderUrlSetXml(entries), 1800);
  } catch (err) {
    console.error("sitemap-users error:", err);
    return xmlResponse(renderUrlSetXml([]), 600);
  }
}