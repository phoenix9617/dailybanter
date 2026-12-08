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
      return NextResponse.json({ error: "Log in to edit a comment." }, { status: 401 });
    }

    const { id } = await context.params;
    const existing = await prisma.comment.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Comment not found." }, { status: 404 });
    }
    if (existing.authorId !== user.id) {
      return NextResponse.json({ error: "You can only edit your own comments." }, { status: 403 });
    }

    const { body } = await req.json();
    const cleanBody = String(body || "").trim();
    if (!cleanBody) {
      return NextResponse.json({ error: "Comment cannot be empty." }, { status: 400 });
    }

    await prisma.comment.update({
      where: { id },
      data: {
        body: cleanBody,
        editedAt: new Date(),
      },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("PATCH /api/comments/[id] error:", err);
    return NextResponse.json({ error: "Failed to update comment." }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Log in to delete a comment." }, { status: 401 });
    }

    const { id } = await context.params;
    const existing = await prisma.comment.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Comment not found." }, { status: 404 });
    }
    if (existing.authorId !== user.id) {
      return NextResponse.json({ error: "You can only delete your own comments." }, { status: 403 });
    }

    await prisma.comment.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/comments/[id] error:", err);
    return NextResponse.json({ error: "Failed to delete comment." }, { status: 500 });
  }
}