import { NextResponse } from "next/server";
import { enrichPendingPostsBatch } from "@/lib/seo-enrichment";
import { prisma } from "@/lib/prisma";
import { fetchNewsDataArticles } from "@/lib/newsdata";
import { ensureCoreBoards } from "@/lib/boards";
import { createDedupeIndex } from "@/lib/dedupe";

function isAuthorized(req: Request): boolean {
  const secret = (process.env.CRON_SECRET || "").trim();
  if (!secret) return false;
  const auth = (req.headers.get("authorization") || "").trim();
  return auth === `Bearer ${secret}`;
}

async function runNewsCron(req: Request) {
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
        { error: "No user found in database to attribute automated news posts." },
        { status: 400 }
      );
    }

    const boardBySlug = await ensureCoreBoards();
    const fallbackBoardId =
      boardBySlug.get("news") ||
      boardBySlug.get("business") ||
      Array.from(boardBySlug.values())[0];

    if (!fallbackBoardId) {
      return NextResponse.json({ error: "No boards found in database." }, { status: 400 });
    }

    const newsCategories = ["top", "business", "politics", "technology", "sports"];
    const perCatResults = await Promise.allSettled(
      newsCategories.map((category) =>
        fetchNewsDataArticles({
          language: "en",
          categories: [category],
        })
      )
    );
    const articles = perCatResults.flatMap((r) =>
      r.status === "fulfilled" && Array.isArray(r.value) ? r.value : []
    );

    const dedupe = await createDedupeIndex(800);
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

        await prisma.post.create({
          data: {
            title: item.title,
            body: item.body,
            url: item.url,
            imageUrl: item.imageUrl,
            imageUrls: item.imageUrl ? JSON.stringify([item.imageUrl]) : null,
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
      seoEnriched = await enrichPendingPostsBatch(5);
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
    console.error("GET /api/cron/news error:", err);
    return NextResponse.json(
      { ok: false, error: err?.message || "News sync failed." },
      { status: 500 }
    );
  }
}

export async function GET(req: Request) {
  return runNewsCron(req);
}

export async function POST(req: Request) {
  return runNewsCron(req);
}

