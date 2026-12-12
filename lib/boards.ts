import { prisma } from "@/lib/prisma";
import { inferCategoryTag } from "@/lib/categories";

const CORE_BOARDS: Array<{ slug: string; name: string; description: string }> = [
  {
    slug: "news",
    name: "News",
    description: "Breaking headlines, world events, and top stories.",
  },
  {
    slug: "politics",
    name: "Politics",
    description: "Policy, elections, government, and public affairs.",
  },
  {
    slug: "business",
    name: "Business",
    description: "Markets, economy, earnings, companies, and finance.",
  },
  {
    slug: "tech",
    name: "Tech",
    description: "Software, AI, startups, gadgets, and engineering.",
  },
  {
    slug: "sports",
    name: "Sports",
    description: "Scores, game threads, leagues, and sports news.",
  },
];

export async function ensureCoreBoards() {
  for (const board of CORE_BOARDS) {
    await prisma.board.upsert({
      where: { slug: board.slug },
      update: {},
      create: board,
    });
  }

  const boards = await prisma.board.findMany({
    select: { id: true, slug: true },
  });

  const boardBySlug = new Map(boards.map((b) => [b.slug.toLowerCase(), b.id]));

  const casualBoardId = boardBySlug.get("casualconversation");
  if (casualBoardId) {
    const misroutedPosts = await prisma.post.findMany({
      where: {
        boardId: casualBoardId,
        url: { not: null },
      },
      select: {
        id: true,
        title: true,
        body: true,
        tags: true,
      },
      take: 250,
    });

    for (const post of misroutedPosts) {
      const targetSlug = inferCategoryTag({
        tags: post.tags,
        title: post.title,
        body: post.body,
      });
      const targetBoardId = boardBySlug.get(targetSlug);
      if (targetBoardId && targetBoardId !== casualBoardId) {
        await prisma.post.update({
          where: { id: post.id },
          data: { boardId: targetBoardId },
        });
      }
    }
  }

  return boardBySlug;
}