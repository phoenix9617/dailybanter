import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Log in to save posts." }, { status: 401 });
    }

    const { postId } = await req.json();
    if (!postId || !String(postId).trim()) {
      return NextResponse.json({ error: "Post ID is required." }, { status: 400 });
    }

    const cleanPostId = String(postId).trim();
    const post = await prisma.post.findUnique({ where: { id: cleanPostId } });
    if (!post) {
      return NextResponse.json({ error: "Post not found." }, { status: 404 });
    }

    const existing = await prisma.savedPost.findUnique({
      where: { postId_userId: { postId: cleanPostId, userId: user.id } },
    });

    if (existing) {
      await prisma.savedPost.delete({ where: { id: existing.id } });
      return NextResponse.json({ saved: false });
    }

    await prisma.savedPost.create({
      data: { postId: cleanPostId, userId: user.id },
    });

    return NextResponse.json({ saved: true });
  } catch (err) {
    console.error("POST /api/saved error:", err);
    return NextResponse.json({ error: "Failed to update saved state." }, { status: 500 });
  }
}