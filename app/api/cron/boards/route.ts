import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createDedupeIndex } from "@/lib/dedupe";
import { fetchHackerNewsItems } from "@/lib/hackernews";
import {
  BOARD_PROMPTS,
  BOARD_RSS_FEEDS,
  fetchRssFeedItems,
  FeedSeedItem,
} from "@/lib/board-feeds";

function isAuthorized(req: Request): boolean {
  const secret = (process.env.CRON_SECRET || "").trim();
  if (!secret) return false;
  const auth = (req.headers.get("authorization") || "").trim();
  if (auth === `Bearer ${secret}`) return true;
  const url = new URL(req.url);
  return url.searchParams.get("secret") === secret;
}

const HN_BOARD_FEEDS: Record<string, "topstories" | "newstories" | "beststories"> = {
  tech: "topstories",
  technology: "beststories",
  startups: "topstories",
  webdev: "topstories",
  opensource: "beststories",
  saas: "topstories",
};

async function runBoardsCron(req: Request) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const author =
      (await prisma.user.findFirst({
        where: { username: { in: ["dailybanter", "banter_host"] } },
        select: { id: true },
      })) ||
      (await prisma.user.findFirst({
        orderBy: { createdAt: "asc" },
        select: { id: true },
      }));

    if (!author) {
      return NextResponse.json(
        { error: "No author user found in database." },
        { status: 400 }
      );
    }

    const boards = await prisma.board.findMany({
      include: { _count: { select: { posts: true } } },
    });

    const targetBoards = boards
      .sort((a, b) => a._count.posts - b._count.posts)
      .slice(0, 12);

    const dedupe = await createDedupeIndex(800);

    let created = 0;
    let skipped = 0;
    const populatedBoards: string[] = [];

    for (const board of targetBoards) {
      const slug = board.slug.toLowerCase();
      let candidates: FeedSeedItem[] = [];

      const hnFeed = HN_BOARD_FEEDS[slug];
      const feeds = BOARD_RSS_FEEDS[slug];
      if (hnFeed && Math.random() < 0.5) {
        candidates = await fetchHackerNewsItems({ feed: hnFeed, limit: 6, tag: slug, timeoutMs: 3500 });
      } else if (feeds && feeds.length > 0) {
        const chosenFeed = feeds[Math.floor(Math.random() * feeds.length)];
        candidates = await fetchRssFeedItems(chosenFeed, slug);
      } else {
        const prompts = BOARD_PROMPTS[slug] || [
          {
            title: `What is on your mind in ${board.name} today?`,
            body: `Share a quick story, question, or observation with the ${board.name} community.`,
          },
        ];
        candidates = prompts.map((p) => ({
          title: p.title,
          body: p.body,
          url: null,
          imageUrl: null,
          tags: slug,
        }));
      }

      let boardCreated = 0;
      for (const item of candidates) {
        if (boardCreated >= 4) break;
        if (dedupe.isDuplicate({ title: item.title, url: item.url })) {
          skipped += 1;
          continue;
        }

        await prisma.post.create({
          data: {
            title: item.title,
            body: item.body,
            url: item.url,
            imageUrl: item.imageUrl,
            imageUrls: item.imageUrl ? JSON.stringify([item.imageUrl]) : null,
            tags: item.tags,
            boardId: board.id,
            authorId: author.id,
          },
        });

        dedupe.markSeen({ title: item.title, url: item.url });
        created += 1;
        boardCreated += 1;
      }

      if (boardCreated > 0) {
        populatedBoards.push(slug);
      }
    }

    return NextResponse.json({
      ok: true,
      boardsChecked: targetBoards.length,
      populatedBoards,
      created,
      skipped,
    });
  } catch (err: any) {
    console.error("GET /api/cron/boards error:", err);
    return NextResponse.json(
      { ok: false, error: err?.message || "Board population failed." },
      { status: 500 }
    );
  }
}

export async function GET(req: Request) {
  return runBoardsCron(req);
}

export async function POST(req: Request) {
  return runBoardsCron(req);
}

