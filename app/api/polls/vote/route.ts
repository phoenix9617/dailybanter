import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Log in to vote in polls." }, { status: 401 });
    }

    const { postId, optionId } = await req.json();
    if (!postId || !optionId) {
      return NextResponse.json({ error: "Post ID and option ID are required." }, { status: 400 });
    }

    const cleanPostId = String(postId).trim();
    const cleanOptionId = String(optionId).trim();

    const option = await prisma.pollOption.findFirst({
      where: { id: cleanOptionId, postId: cleanPostId },
      select: { id: true, postId: true },
    });
    if (!option) {
      return NextResponse.json({ error: "Poll option not found." }, { status: 404 });
    }

    const postOptions = await prisma.pollOption.findMany({
      where: { postId: cleanPostId },
      select: { id: true },
    });
    const optionIds = postOptions.map((o) => o.id);

    const existingVote = await prisma.pollVote.findFirst({
      where: { userId: user.id, optionId: { in: optionIds } },
    });

    if (existingVote && existingVote.optionId === cleanOptionId) {
      await prisma.pollVote.delete({ where: { id: existingVote.id } });
      return NextResponse.json({ ok: true, votedOptionId: null });
    }

    if (existingVote) {
      await prisma.pollVote.delete({ where: { id: existingVote.id } });
    }

    await prisma.pollVote.create({
      data: {
        optionId: cleanOptionId,
        userId: user.id,
      },
    });

    return NextResponse.json({ ok: true, votedOptionId: cleanOptionId });
  } catch (err) {
    console.error("POST /api/polls/vote error:", err);
    return NextResponse.json({ error: "Failed to record poll vote." }, { status: 500 });
  }
}