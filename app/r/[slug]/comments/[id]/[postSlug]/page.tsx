import { parsePostTags } from "@/lib/tags";
import React, { Suspense } from "react";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { getPostPath, slugifyTitle } from "@/lib/post-url";
import PostThreadClient, {
  type SidebarBoardItem,
  type ThreadCommentNode,
  type ThreadPostData,
} from "@/components/PostThreadClient";

interface PageProps {
  params: Promise<{
    slug: string;
    id: string;
    postSlug: string;
  }>;
}

function extractImages(imageUrl?: string | null, imageUrls?: string | null): string[] {
  if (imageUrls) {
    try {
      const parsed = JSON.parse(imageUrls);
      if (Array.isArray(parsed)) {
        const clean = parsed.map((u) => String(u).trim()).filter(Boolean);
        if (clean.length > 0) return clean;
      }
    } catch {}
  }
  return imageUrl ? [imageUrl] : [];
}

function buildTree(
  rows: Array<{
    id: string;
    body: string;
    createdAt: Date;
    editedAt: Date | null;
    parentId: string | null;
    author: { username: string; flair: string | null };
    votes: Array<{ userId: string; value: number }>;
  }>,
  currentUserId?: string
): ThreadCommentNode[] {
  const nodeMap = new Map<string, ThreadCommentNode>();
  const roots: ThreadCommentNode[] = [];

  for (const r of rows) {
    const upvotes = r.votes.filter((v) => v.value === 1).length;
    const downvotes = r.votes.filter((v) => v.value === -1).length;
    const userVote = currentUserId
      ? ((r.votes.find((v) => v.userId === currentUserId)?.value ?? 0) as 1 | -1 | 0)
      : 0;

    nodeMap.set(r.id, {
      id: r.id,
      author: r.author.username,
      authorFlair: r.author.flair,
      body: r.body,
      createdAt: r.createdAt.getTime(),
      editedAt: r.editedAt ? r.editedAt.getTime() : null,
      upvotes,
      downvotes,
      userVote,
      replies: [],
    });
  }

  for (const r of rows) {
    const current = nodeMap.get(r.id);
    if (!current) continue;
    if (r.parentId && nodeMap.has(r.parentId)) {
      nodeMap.get(r.parentId)!.replies.push(current);
    } else {
      roots.push(current);
    }
  }

  return roots;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const post = await prisma.post.findUnique({
    where: { id },
    include: {
      board: true,
      author: { select: { username: true } },
    },
  });

  if (!post) {
    return {
      title: "Post Not Found | DailyBanter",
      description: "The requested post could not be found on DailyBanter.",
    };
  }

  const canonicalPath = getPostPath({
    id: post.id,
    boardSlug: post.board.slug,
    title: post.title,
  });
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://dailybanter.site";
  const canonicalUrl = `${baseUrl}${canonicalPath}`;
  const description =
    (post.body || `Discussion in r/${post.board.slug} on DailyBanter.`)
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 160);
  const images = extractImages(post.imageUrl, post.imageUrls);

  return {
    title: `${post.title} | r/${post.board.slug}`,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: post.title,
      description,
      url: canonicalUrl,
      type: "article",
      siteName: "DailyBanter",
      images: images.length > 0 ? images.map((url) => ({ url })) : undefined,
    },
    twitter: {
      card: images.length > 0 ? "summary_large_image" : "summary",
      title: post.title,
      description,
      images: images.length > 0 ? [images[0]] : undefined,
    },
  };
}

async function DynamicPostThread({ params }: PageProps) {
  await connection();
  const { slug, id, postSlug } = await params;

  const post = await prisma.post.findUnique({
    where: { id },
    include: {
      board: true,
      author: { select: { username: true, flair: true } },
      votes: true,
      comments: {
        orderBy: { createdAt: "asc" },
        include: {
          author: { select: { username: true, flair: true } },
          votes: true,
        },
      },
    },
  });

  if (!post) {
    notFound();
  }

  const expectedSlug = slugifyTitle(post.title);
  const expectedBoard = post.board.slug.toLowerCase();
  if (slug.toLowerCase() !== expectedBoard || postSlug !== expectedSlug) {
    permanentRedirect(
      getPostPath({
        id: post.id,
        boardSlug: post.board.slug,
        title: post.title,
      })
    );
  }

  const [session, boardPostCount, allBoards] = await Promise.all([
    getSessionUser(),
    prisma.post.count({ where: { boardId: post.boardId, isSpam: false } }),
    prisma.board.findMany({
      select: { slug: true, name: true },
      orderBy: { slug: "asc" },
    }),
  ]);

  const upvotes = post.votes.filter((v) => v.value === 1).length;
  const downvotes = post.votes.filter((v) => v.value === -1).length;
  const userVote = session
    ? ((post.votes.find((v) => v.userId === session.id)?.value ?? 0) as 1 | -1 | 0)
    : 0;

  const canonicalPath = getPostPath({
    id: post.id,
    boardSlug: post.board.slug,
    title: post.title,
  });
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://dailybanter.site").replace(/\/+$/, "");
  const discussionUrl = `${baseUrl}${canonicalPath.startsWith("/") ? canonicalPath : `/${canonicalPath}`}`;
  const authorUrl = `${baseUrl}/?user=${encodeURIComponent(post.author.username)}`;
  const postTags = parsePostTags(post.tags);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "DiscussionForumPosting",
    url: discussionUrl,
    headline: post.title,
    articleBody: post.body || post.title,
    datePublished: post.createdAt.toISOString(),
    dateModified: (post.editedAt || post.createdAt).toISOString(),
    author: {
      "@type": "Person",
      name: post.author.username,
      url: authorUrl,
    },
    discussionUrl,
    ...(postTags.length > 0 ? { keywords: postTags.join(", ") } : {}),
    interactionStatistic: [
      {
        "@type": "InteractionCounter",
        interactionType: "https://schema.org/LikeAction",
        userInteractionCount: upvotes,
      },
      {
        "@type": "InteractionCounter",
        interactionType: "https://schema.org/CommentAction",
        userInteractionCount: post.comments.length,
      },
    ],
  };

  const initialPost: ThreadPostData = {
    id: post.id,
    boardSlug: post.board.slug,
    boardName: post.board.name,
    boardDescription: post.board.description,
    boardCreatedAt: post.board.createdAt.getTime(),
    boardPostCount,
    canonicalPath,
    title: post.title,
    body: post.body,
    url: post.url,
    images: extractImages(post.imageUrl, post.imageUrls),
    flair: post.flair,
    locked: post.locked,
    isSpam: post.isSpam,
    author: post.author.username,
    authorFlair: post.author.flair,
    createdAt: post.createdAt.getTime(),
    editedAt: post.editedAt ? post.editedAt.getTime() : null,
    upvotes,
    downvotes,
    userVote,
    comments: buildTree(post.comments, session?.id),
  };

  const sidebarBoards: SidebarBoardItem[] = allBoards;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {postTags.length > 0 && (
        <nav aria-label="Post topics" className="max-w-5xl mx-auto px-4 pt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs text-neutral-500">Topics:</span>
          {postTags.map((tag) => (
            <a
              key={tag}
              href={`/t/${encodeURIComponent(tag)}`}
              className="text-xs px-2.5 py-0.5 rounded-full bg-neutral-900 border border-neutral-800 text-orange-400 hover:border-orange-500/60 hover:text-orange-300 transition"
            >
              #{tag}
            </a>
          ))}
        </nav>
      )}
      <PostThreadClient
        initialPost={initialPost}
        boards={sidebarBoards}
        currentUsername={session?.username ?? null}
      />
    </>
  );
}

export default function PostDetailPage({ params }: PageProps) {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#0B0D0E] text-neutral-400 flex items-center justify-center p-6">
          <div className="text-sm">Loading discussion thread...</div>
        </main>
      }
    >
      <DynamicPostThread params={params} />
    </Suspense>
  );
}