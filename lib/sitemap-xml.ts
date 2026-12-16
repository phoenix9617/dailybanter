import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getPostPath } from "@/lib/post-url";

export const USER_PROFILE_PREFIX = "/u";

export type SitemapEntry = {
  loc: string;
  lastmod?: Date | string;
  changefreq?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: number;
};

export function getBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://dailybanter.site").replace(/\/+$/, "");
}

export function hasValidDbUrl(): boolean {
  const url = process.env.DATABASE_URL || "";
  return url.startsWith("postgres://") || url.startsWith("postgresql://");
}

function escapeXml(value: string): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function toIsoDate(value?: Date | string): string | undefined {
  if (!value) return undefined;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

export function xmlResponse(xml: string, maxAgeSeconds = 1800): NextResponse {
  return new NextResponse(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": `public, max-age=${maxAgeSeconds}, s-maxage=${maxAgeSeconds}`,
    },
  });
}

export function renderSitemapIndexXml(sitemapPaths: string[], lastmod?: Date | string): string {
  const baseUrl = getBaseUrl();
  const iso = toIsoDate(lastmod) || new Date().toISOString();
  const items = sitemapPaths
    .map((p) => {
      const cleanPath = p.startsWith("/") ? p : `/${p}`;
      return [
        "  <sitemap>",
        `    <loc>${escapeXml(`${baseUrl}${cleanPath}`)}</loc>`,
        `    <lastmod>${escapeXml(iso)}</lastmod>`,
        "  </sitemap>",
      ].join("\n");
    })
    .join("\n");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    items,
    "</sitemapindex>",
  ].join("\n");
}

export function renderUrlSetXml(entries: SitemapEntry[]): string {
  const urls = entries
    .map((entry) => {
      const lines = ["  <url>", `    <loc>${escapeXml(entry.loc)}</loc>`];
      const iso = toIsoDate(entry.lastmod);
      if (iso) lines.push(`    <lastmod>${escapeXml(iso)}</lastmod>`);
      if (entry.changefreq) lines.push(`    <changefreq>${entry.changefreq}</changefreq>`);
      if (typeof entry.priority === "number") lines.push(`    <priority>${entry.priority.toFixed(1)}</priority>`);
      lines.push("  </url>");
      return lines.join("\n");
    })
    .join("\n");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    urls,
    "</urlset>",
  ].join("\n");
}

export type PostSitemapRecord = {
  id: string;
  title: string;
  tags: string | null;
  createdAt: Date;
  editedAt: Date | null;
  boardSlug: string;
};

export async function fetchPublicPosts(limit = 25000): Promise<PostSitemapRecord[]> {
  if (!hasValidDbUrl()) return [];
  try {
    const rows = await prisma.post.findMany({
      where: {
        isSpam: false,
        board: { slug: { not: "" } },
      },
      select: {
        id: true,
        title: true,
        tags: true,
        createdAt: true,
        editedAt: true,
        board: { select: { slug: true } },
      },
      orderBy: { createdAt: "desc" },
      take: limit,
    });

    return rows
      .filter((r) => Boolean(r.board?.slug))
      .map((r) => ({
        id: r.id,
        title: r.title,
        tags: r.tags,
        createdAt: r.createdAt,
        editedAt: r.editedAt,
        boardSlug: r.board.slug,
      }));
  } catch (err) {
    console.error("fetchPublicPosts sitemap error:", err);
    return [];
  }
}

const VERTICAL_KEYWORDS: Record<"news" | "sports" | "finance" | "discussions", string[]> = {
  news: ["news", "breaking", "world", "politics", "headlines", "current-events"],
  sports: ["sports", "nba", "nfl", "nhl", "mlb", "soccer", "football", "basketball", "hockey"],
  finance: ["finance", "business", "stocks", "markets", "economy", "investing", "crypto", "finnhub", "saas", "startups"],
  discussions: ["discussion", "discussions", "ask", "advice", "debate", "unpopularopinion", "open-floor", "seriousconversation", "casualconversation"],
};

export function classifyPostVertical(
  post: PostSitemapRecord
): "news" | "sports" | "finance" | "discussions" | "post" {
  const board = post.boardSlug.toLowerCase();
  const tagList = String(post.tags || "")
    .toLowerCase()
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

  const matches = (vertical: keyof typeof VERTICAL_KEYWORDS) =>
    VERTICAL_KEYWORDS[vertical].some((kw) => board === kw || board.includes(kw) || tagList.includes(kw));

  if (matches("news")) return "news";
  if (matches("sports")) return "sports";
  if (matches("finance")) return "finance";
  if (matches("discussions")) return "discussions";
  return "post";
}

export function postsToEntries(
  posts: PostSitemapRecord[],
  changefreq: SitemapEntry["changefreq"] = "weekly",
  priority = 0.7
): SitemapEntry[] {
  const baseUrl = getBaseUrl();
  return posts.map((p) => {
    const postPath = getPostPath({ boardSlug: p.boardSlug, id: p.id, title: p.title });
    const normalizedPath = postPath.startsWith("/") ? postPath : `/${postPath}`;
    return {
      loc: `${baseUrl}${normalizedPath}`,
      lastmod: p.editedAt || p.createdAt,
      changefreq,
      priority,
    };
  });
}