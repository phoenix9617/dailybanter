import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Log in to vote." }, { status: 401 });
    }

    const { targetType, targetId, direction } = await req.json();
    if (![1, -1].includes(direction) || !targetId) {
      return NextResponse.json({ error: "Invalid vote payload." }, { status: 400 });
    }

    if (targetType === "post") {
      const existing = await prisma.postVote.findUnique({
        where: { postId_userId: { postId: String(targetId), userId: user.id } },
      });
      if (existing && existing.value === direction) {
        await prisma.postVote.delete({ where: { id: existing.id } });
      } else if (existing) {
        await prisma.postVote.update({ where: { id: existing.id }, data: { value: direction } });
      } else {
        await prisma.postVote.create({
          data: { postId: String(targetId), userId: user.id, value: direction },
        });
      }
      return NextResponse.json({ ok: true });
    }

    if (targetType === "comment") {
      const existing = await prisma.commentVote.findUnique({
        where: { commentId_userId: { commentId: String(targetId), userId: user.id } },
      });
      if (existing && existing.value === direction) {
        await prisma.commentVote.delete({ where: { id: existing.id } });
      } else if (existing) {
        await prisma.commentVote.update({ where: { id: existing.id }, data: { value: direction } });
      } else {
        await prisma.commentVote.create({
          data: { commentId: String(targetId), userId: user.id, value: direction },
        });
      }
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Invalid vote target." }, { status: 400 });
  } catch (err) {
    console.error("POST /api/vote error:", err);
    return NextResponse.json({ error: "Failed to record vote." }, { status: 500 });
  }
}