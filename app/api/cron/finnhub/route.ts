import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { fetchFinnhubNews } from "@/lib/finnhub";

function isAuthorized(req: Request): boolean {
  const secret = (process.env.CRON_SECRET || "").trim();
  if (!secret) return false;
  const auth = (req.headers.get("authorization") || "").trim();
  return auth === `Bearer ${secret}`;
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

    const boards = await prisma.board.findMany({
      select: { id: true, slug: true },
    });
    if (boards.length === 0) {
      return NextResponse.json({ error: "No boards found in database." }, { status: 400 });
    }

    const boardBySlug = new Map(boards.map((b) => [b.slug.toLowerCase(), b.id]));
    const fallbackBoardId =
      boardBySlug.get("business") ||
      boardBySlug.get("news") ||
      boardBySlug.get("general") ||
      boards[0].id;

    const articles = await fetchFinnhubNews({
      category: "general",
      limit: 25,
    });

    let created = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (const item of articles) {
      try {
        const existing = await prisma.post.findFirst({
          where: {
            OR: [
              ...(item.url ? [{ url: item.url }] : []),
              { title: item.title },
            ],
          },
          select: { id: true },
        });

        if (existing) {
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

        created += 1;
      } catch (itemErr: any) {
        errors.push(`${item.title.slice(0, 50)}: ${itemErr?.message || "insert failed"}`);
      }
    }

    return NextResponse.json({
      ok: true,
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