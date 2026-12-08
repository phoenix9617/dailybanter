import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Log in to moderate posts." }, { status: 401 });
    }

    const { id } = await context.params;
    const post = await prisma.post.findUnique({
      where: { id },
      include: { board: { select: { slug: true } } },
    });
    if (!post) {
      return NextResponse.json({ error: "Post not found." }, { status: 404 });
    }

    if (post.authorId !== user.id) {
      return NextResponse.json(
        { error: "Only the post author can lock or mark spam on this post." },
        { status: 403 }
      );
    }

    const payload = await req.json();
    const nextLocked =
      typeof payload.locked === "boolean" ? payload.locked : post.locked;
    const nextSpam =
      typeof payload.isSpam === "boolean" ? payload.isSpam : post.isSpam;

    const updated = await prisma.post.update({
      where: { id },
      data: {
        locked: nextLocked,
        isSpam: nextSpam,
      },
      select: {
        id: true,
        locked: true,
        isSpam: true,
      },
    });

    return NextResponse.json({ ok: true, post: updated });
  } catch (err) {
    console.error("PATCH /api/posts/[id]/moderate error:", err);
    return NextResponse.json({ error: "Failed to update moderation state." }, { status: 500 });
  }
}