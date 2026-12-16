import { prisma } from "@/lib/prisma";
import { getPostPath } from "@/lib/post-url";

export interface RelatedPostLink {
  id: string;
  title: string;
  href: string;
  boardSlug: string;
  boardName: string;
  createdAt: Date;
}

export async function getRelatedPosts(params: {
  postId: string;
  boardSlug: string;
  tags?: string | null;
  limit?: number;
}): Promise<RelatedPostLink[]> {
  const maxItems = Math.max(1, Math.min(params.limit ?? 5, 10));
  const targetTags = String(params.tags || "")
    .toLowerCase()
    .split(",")
    .map((t) => t.trim())
    .filter((t) => t && t !== "general");

  const candidates = await prisma.post.findMany({
    where: {
      id: { not: params.postId },
      isSpam: false,
    },
    select: {
      id: true,
      title: true,
      tags: true,
      createdAt: true,
      board: { select: { slug: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 60,
  });

  const scored = candidates
    .filter((c) => Boolean(c.board?.slug))
    .map((c) => {
      const cTags = String(c.tags || "")
        .toLowerCase()
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      const sharedTags = targetTags.filter((t) => cTags.includes(t)).length;
      const sameBoard = c.board.slug === params.boardSlug ? 3 : 0;
      const score = sharedTags * 2 + sameBoard;
      return {
        score,
        createdAt: c.createdAt,
        link: {
          id: c.id,
          title: c.title,
          href: getPostPath({ boardSlug: c.board.slug, id: c.id, title: c.title }),
          boardSlug: c.board.slug,
          boardName: c.board.name,
          createdAt: c.createdAt,
        },
      };
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.createdAt.getTime() - a.createdAt.getTime();
    });

  return scored.slice(0, maxItems).map((s) => s.link);
}