import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";

interface FlatComment {
  id: string;
  body: string;
  createdAt: Date;
  editedAt?: Date | null;
  parentId: string | null;
  author: { username: string; flair?: string | null };
  votes: { userId: string; value: number }[];
}

function normalizeSafeUrl(raw: unknown): string | null {
  const val = String(raw || "").trim();
  if (!val) return null;
  try {
    const parsed = new URL(val);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function parseGallery(imageUrl?: string | null, imageUrls?: string | null): string[] {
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

function buildCommentTree(flatComments: FlatComment[], currentUserId?: string) {
  const map = new Map<string, any>();
  const roots: any[] = [];

  for (const c of flatComments) {
    const upvotes = c.votes.filter((v) => v.value === 1).length;
    const downvotes = c.votes.filter((v) => v.value === -1).length;
    const userVote = currentUserId
      ? c.votes.find((v) => v.userId === currentUserId)?.value ?? 0
      : 0;

    map.set(c.id, {
      id: c.id,
      author: c.author.username,
      authorFlair: c.author.flair || undefined,
      body: c.body,
      createdAt: c.createdAt.getTime(),
      editedAt: c.editedAt ? c.editedAt.getTime() : undefined,
      upvotes,
      downvotes,
      userVote,
      replies: [],
    });
  }

  for (const c of flatComments) {
    const node = map.get(c.id);
    if (c.parentId && map.has(c.parentId)) {
      map.get(c.parentId).replies.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
}

export async function GET() {
  try {
    const session = await getSessionUser();

    const followingRows = session
      ? await prisma.userFollow.findMany({
          where: { followerId: session.id },
          include: { following: { select: { username: true } } },
        })
      : [];
    const followingUsernames = followingRows.map((f) => f.following.username);

    const rawPosts = await prisma.post.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        board: true,
        author: { select: { username: true, flair: true } },
        votes: true,
        savedBy: session ? { where: { userId: session.id }, select: { id: true } } : false,
        pollOptions: {
          include: {
            votes: { select: { userId: true } },
          },
        },
        comments: {
          orderBy: { createdAt: "asc" },
          include: {
            author: { select: { username: true, flair: true } },
            votes: true,
          },
        },
      },
    });

    const sourceIds = Array.from(
      new Set(rawPosts.map((p: any) => p.crosspostOfId).filter(Boolean))
    ) as string[];

    const sourcePosts =
      sourceIds.length > 0
        ? await prisma.post.findMany({
            where: { id: { in: sourceIds } },
            select: {
              id: true,
              title: true,
              board: { select: { slug: true } },
              author: { select: { username: true } },
            },
          })
        : [];

    const sourceMap = new Map<string, any>(sourcePosts.map((sp: any) => [sp.id, sp]));

    const posts = rawPosts.map((p: any) => {
      const upvotes = p.votes.filter((v: any) => v.value === 1).length;
      const downvotes = p.votes.filter((v: any) => v.value === -1).length;
      const userVote = session
        ? p.votes.find((v: any) => v.userId === session.id)?.value ?? 0
        : 0;

      const totalPollVotes = (p.pollOptions || []).reduce(
        (sum: number, opt: any) => sum + (opt.votes?.length || 0),
        0
      );
      const userVotedOption = session
        ? (p.pollOptions || []).find((opt: any) =>
            (opt.votes || []).some((v: any) => v.userId === session.id)
          )
        : null;

      const crosspostSource = p.crosspostOfId ? sourceMap.get(p.crosspostOfId) : null;
      const images = parseGallery(p.imageUrl, p.imageUrls);

      return {
        id: p.id,
        board: p.board.slug,
        title: p.title,
        body: p.body,
        url: p.url || undefined,
        imageUrl: images[0] || undefined,
        images,
        flair: p.flair || undefined,
        isSpoiler: Boolean(p.isSpoiler),
        locked: Boolean(p.locked),
        isSpam: Boolean(p.isSpam),
        author: p.author.username,
        authorFlair: p.author.flair || undefined,
        createdAt: p.createdAt.getTime(),
        editedAt: p.editedAt ? p.editedAt.getTime() : undefined,
        upvotes,
        downvotes,
        userVote,
        isSaved: Array.isArray(p.savedBy) ? p.savedBy.length > 0 : false,
        tags: String(p.tags || "general").split(",").filter(Boolean),
        crosspostSource: crosspostSource
          ? {
              id: crosspostSource.id,
              title: crosspostSource.title,
              board: crosspostSource.board.slug,
              author: crosspostSource.author.username,
            }
          : undefined,
        poll:
          p.pollOptions && p.pollOptions.length > 0
            ? {
                totalVotes: totalPollVotes,
                userVotedOptionId: userVotedOption ? userVotedOption.id : null,
                options: p.pollOptions.map((opt: any) => ({
                  id: opt.id,
                  text: opt.text,
                  votes: opt.votes?.length || 0,
                })),
              }
            : undefined,
        comments: buildCommentTree(p.comments, session?.id),
      };
    });

    return NextResponse.json({ posts, following: followingUsernames });
  } catch (err) {
    console.error("GET /api/posts error:", err);
    return NextResponse.json({ posts: [], following: [] });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Log in to publish a post." }, { status: 401 });
    }

    const rl = checkRateLimit(`post:${user.id}`, 4, 5 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Slow down - you can post again in ${rl.retryAfterSec}s.` },
        { status: 429 }
      );
    }

    const {
      boardSlug,
      title,
      body,
      url,
      imageUrl,
      imageUrls,
      tags,
      flair,
      isSpoiler,
      pollOptions,
      crosspostOfId,
      subtitle,
      description,
      source,
    } = await req.json();

    const board = await prisma.board.findUnique({ where: { slug: boardSlug } });
    if (!board) {
      return NextResponse.json({ error: "Board not found." }, { status: 404 });
    }

    let sourcePost: any = null;
    if (crosspostOfId) {
      sourcePost = await prisma.post.findUnique({
        where: { id: String(crosspostOfId).trim() },
        include: { board: true, author: { select: { username: true } } },
      });
      if (!sourcePost) {
        return NextResponse.json({ error: "Original post not found." }, { status: 404 });
      }
    }

    const finalTitle =
      String(title || "").trim() || (sourcePost ? sourcePost.title : "");
    if (!finalTitle) {
      return NextResponse.json({ error: "Title is required." }, { status: 400 });
    }

    let safeUrl: string | null = null;
    const rawUrl = url !== undefined ? url : sourcePost?.url;
    if (rawUrl && String(rawUrl).trim()) {
      safeUrl = normalizeSafeUrl(rawUrl);
      if (!safeUrl) {
        return NextResponse.json(
          { error: "External link must start with http:// or https://." },
          { status: 400 }
        );
      }
    }

    const cleanOptions = Array.isArray(pollOptions)
      ? pollOptions.map((o) => String(o || "").trim()).filter(Boolean).slice(0, 6)
      : [];
    if (cleanOptions.length === 1) {
      return NextResponse.json(
        { error: "Provide at least 2 poll options or leave poll options blank." },
        { status: 400 }
      );
    }

    const cleanFlair =
      String(flair !== undefined ? flair : sourcePost?.flair || "")
        .trim()
        .slice(0, 28) || null;
    const tagString =
      Array.isArray(tags) && tags.length > 0
        ? tags.join(",")
        : sourcePost?.tags || "general";

    const finalBody =
      body !== undefined ? String(body).trim() : String(sourcePost?.body || "");

    const cleanGallery = Array.isArray(imageUrls)
      ? imageUrls.map((u) => String(u).trim()).filter(Boolean).slice(0, 8)
      : imageUrl
      ? [String(imageUrl).trim()]
      : [];

    const finalImageUrl =
      cleanGallery[0] || (sourcePost && !crosspostOfId ? sourcePost.imageUrl || null : null);
    const finalImageUrls =
      cleanGallery.length > 0 ? JSON.stringify(cleanGallery) : null;

    const cleanSubtitle = String(subtitle ?? description ?? "").trim().slice(0, 320);
    const cleanSource = String(source ?? "").trim().slice(0, 80);
    const safePreviewImage = imageUrl ? normalizeSafeUrl(imageUrl) : null;
    const resolvedImageUrl =
      cleanGallery[0] ||
      safePreviewImage ||
      (sourcePost && !crosspostOfId ? sourcePost.imageUrl || null : null);
    const enrichedBody =
      finalBody ||
      (cleanSubtitle
        ? cleanSource
          ? cleanSubtitle + "\n\nSource: " + cleanSource
          : cleanSubtitle
        : "");

    const post = await prisma.post.create({
      data: {
        title: finalTitle,
        body: enrichedBody,
        seoDescription: cleanSubtitle || null,
        url: safeUrl,
        imageUrl: resolvedImageUrl,
        imageUrls: finalImageUrls,
        flair: cleanFlair,
        isSpoiler: Boolean(isSpoiler ?? sourcePost?.isSpoiler ?? false),
        tags: (() => {
          const inlineHashtags = Array.from(
            new Set(
              ` ${finalBody}`
                .match(/#([a-z0-9_]+)/gi)
                ?.map((t) => t.slice(1).toLowerCase()) || []
            )
          );
          const baseTags = String(tagString || "").split(",").map((t: string) => t.trim().toLowerCase()).filter(Boolean);
          return Array.from(new Set([...baseTags, ...inlineHashtags])).join(",") || "general";
        })(),
        crosspostOfId: sourcePost ? sourcePost.id : null,
        boardId: board.id,
        authorId: user.id,
        votes: {
          create: { userId: user.id, value: 1 },
        },
        pollOptions:
          cleanOptions.length >= 2
            ? {
                create: cleanOptions.map((text) => ({ text })),
              }
            : undefined,
      },
    });

    return NextResponse.json({ postId: post.id });
  } catch (err) {
    console.error("POST /api/posts error:", err);
    return NextResponse.json({ error: "Failed to publish post." }, { status: 500 });
  }
}