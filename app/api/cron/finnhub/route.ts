import { NextResponse } from "next/server";
import { enrichPendingPostsBatch } from "@/lib/seo-enrichment";
import { prisma } from "@/lib/prisma";
import { fetchFinnhubNews } from "@/lib/finnhub";
import { ensureCoreBoards } from "@/lib/boards";
import { createDedupeIndex } from "@/lib/dedupe";

function isAuthorized(req: Request): boolean {
  const secret = (process.env.CRON_SECRET || "").trim();
  if (!secret) return false;
  const auth = (req.headers.get("authorization") || "").trim();
  return auth === `Bearer ${secret}`;
}

function sanitizeIngestedImageUrl(rawUrl: string | null | undefined, title?: string | null): string | null {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return null;
  }

  const combined = `${parsed.hostname}${parsed.pathname}${parsed.search}`.toLowerCase();
  const blockedPatterns = [
    /\blogo\b/,
    /\bbrand\b/,
    /\bicon\b/,
    /\bfavicon\b/,
    /\bavatar\b/,
    /\bplaceholder\b/,
    /\bdefault[-_]?image\b/,
    /\bgeneric\b/,
    /\bwatermark\b/,
    /\bsocial[-_]?card\b/,
    /reuters.*(logo|brand|default|banner)/,
  ];

  if (blockedPatterns.some((rx) => rx.test(combined))) {
    return null;
  }

  const normalizedTitle = (title || "").toLowerCase();
  if (normalizedTitle.includes("reuters") && /reuters/.test(parsed.pathname.toLowerCase()) && !/photo|picture|img|media|article/.test(parsed.pathname.toLowerCase())) {
    return null;
  }

  return trimmed;
}

function extractMetaImage(html: string, baseUrl: string): string | null {
  const metaPatterns = [
    /<meta[^>]+(?:property|name)=["'](?:og:image|og:image:secure_url|twitter:image|twitter:image:src)["'][^>]+content=["']([^"']+)["'][^>]*>/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:image|og:image:secure_url|twitter:image|twitter:image:src)["'][^>]*>/i,
  ];

  for (const rx of metaPatterns) {
    const match = html.match(rx);
    if (match?.[1]) {
      const decoded = match[1].replace(/&amp;/g, "&").trim();
      try {
        return new URL(decoded, baseUrl).toString();
      } catch {
        continue;
      }
    }
  }
  return null;
}

async function resolveFallbackOgImage(articleUrl: string | null, title: string): Promise<string | null> {
  if (!articleUrl) return null;
  try {
    const res = await fetch(articleUrl, {
      redirect: "follow",
      signal: AbortSignal.timeout(1200),
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; DailyBanterBot/1.0; +https://dailybanter.site)",
        Accept: "text/html,application/xhtml+xml",
      },
    });
    if (!res.ok) return null;

    const contentType = (res.headers.get("content-type") || "").toLowerCase();
    if (!contentType.includes("text/html")) return null;

    const reader = res.body?.getReader();
    if (!reader) return null;

    const decoder = new TextDecoder();
    let html = "";
    while (html.length < 49152) {
      const { value, done } = await reader.read();
      if (done) break;
      html += decoder.decode(value, { stream: true });
      if (html.includes("</head>")) break;
    }
    reader.cancel().catch(() => {});

    const candidate = extractMetaImage(html, res.url || articleUrl);
    return sanitizeIngestedImageUrl(candidate, title);
  } catch {
    return null;
  }
}


async function runFinnhubCron(req: Request) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const author =
      (await prisma.user.findFirst({
        where: { username: "dailybanter" },
        select: { id: true },
      })) ||
      (await prisma.user.findFirst({
        orderBy: { createdAt: "asc" },
        select: { id: true },
      }));

    if (!author) {
      return NextResponse.json(
        { error: "No user found in database to attribute automated Finnhub posts." },
        { status: 400 }
      );
    }

    const boardBySlug = await ensureCoreBoards();
    const fallbackBoardId =
      boardBySlug.get("business") ||
      boardBySlug.get("news") ||
      Array.from(boardBySlug.values())[0];

    if (!fallbackBoardId) {
      return NextResponse.json({ error: "No boards found in database." }, { status: 400 });
    }

    const fhCategories = ["general", "forex", "crypto", "merger"];
    const fhResults = await Promise.allSettled(
      fhCategories.map((category) =>
        fetchFinnhubNews({
          category,
          limit: 25,
        })
      )
    );
    const articles = fhResults.flatMap((r) =>
      r.status === "fulfilled" && Array.isArray(r.value) ? r.value : []
    );

    const dedupe = await createDedupeIndex(800);
    let ogLookups = 0;
    let created = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (const item of articles) {
      try {
        if (dedupe.isDuplicate({ title: item.title, url: item.url })) {
          skipped += 1;
          continue;
        }

        const targetBoardId = boardBySlug.get(item.boardSlug.toLowerCase()) || fallbackBoardId;
        let safeImageUrl = sanitizeIngestedImageUrl(item.imageUrl, item.title);
        if (!safeImageUrl && item.url && ogLookups < 3) {
          ogLookups += 1;
          safeImageUrl = await resolveFallbackOgImage(item.url, item.title);
        }

        await prisma.post.create({
          data: {
            title: item.title,
            body: item.body,
            url: item.url,
            imageUrl: safeImageUrl,
            imageUrls: safeImageUrl ? JSON.stringify([safeImageUrl]) : null,
            tags: item.tags,
            boardId: targetBoardId,
            authorId: author.id,
          },
        });

        dedupe.markSeen({ title: item.title, url: item.url });
        created += 1;
      } catch (itemErr: any) {
        errors.push(`${item.title.slice(0, 50)}: ${itemErr?.message || "insert failed"}`);
      }
    }

    let seoEnriched = { processed: 0, enriched: 0 };
    try {
      seoEnriched = await enrichPendingPostsBatch(3);
    } catch (seoErr) {
      console.error("Cron SEO enrichment warning:", seoErr);
    }
    return NextResponse.json({
      ok: true,
      seoEnriched,
      fetched: articles.length,
      created,
      skipped,
      errors,
    });
  } catch (err: any) {
    console.error("GET /api/cron/finnhub error:", err);
    return NextResponse.json(
      { ok: false, error: err?.message || "Finnhub sync failed." },
      { status: 500 }
    );
  }
}

export async function GET(req: Request) {
  return runFinnhubCron(req);
}

export async function POST(req: Request) {
  return runFinnhubCron(req);
}
