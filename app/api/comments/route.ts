import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Log in to comment." }, { status: 401 });
    }

    const rl = checkRateLimit(`comment:${user.id}`, 15, 2 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Slow down - comment again in ${rl.retryAfterSec}s.` },
        { status: 429 }
      );
    }

    const { postId, parentId, body } = await req.json();
    if (!postId || !body || !String(body).trim()) {
      return NextResponse.json({ error: "Comment text is required." }, { status: 400 });
    }

    const post = await prisma.post.findUnique({
      where: { id: String(postId).trim() },
      select: { id: true, title: true, authorId: true, locked: true },
    });
    if (!post) {
      return NextResponse.json({ error: "Post not found." }, { status: 404 });
    }
    if (post.locked) {
      return NextResponse.json(
        { error: "This thread is locked by its author." },
        { status: 423 }
      );
    }

    let parentComment: { id: string; authorId: string } | null = null;
    if (parentId) {
      parentComment = await prisma.comment.findUnique({
        where: { id: String(parentId).trim() },
        select: { id: true, authorId: true },
      });
    }

    const comment = await prisma.comment.create({
      data: {
        body: String(body).trim(),
        postId: post.id,
        parentId: parentComment ? parentComment.id : null,
        authorId: user.id,
        votes: {
          create: { userId: user.id, value: 1 },
        },
      },
    });

    const recipientId = parentComment ? parentComment.authorId : post.authorId;
    if (recipientId && recipientId !== user.id) {
      await prisma.notification.create({
        data: {
          type: parentComment ? "reply" : "comment",
          message: parentComment
            ? `u/${user.username} replied to your comment on "${post.title}"`
            : `u/${user.username} commented on "${post.title}"`,
          postId: post.id,
          recipientId,
          actorId: user.id,
        },
      });
    }

    return NextResponse.json({ commentId: comment.id });
  } catch (err) {
    console.error("POST /api/comments error:", err);
    return NextResponse.json({ error: "Failed to post comment." }, { status: 500 });
  }
}