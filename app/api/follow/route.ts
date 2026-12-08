import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Log in to follow users." }, { status: 401 });
    }

    const { username } = await req.json();
    const cleanTarget = String(username || "").trim().toLowerCase();
    if (!cleanTarget) {
      return NextResponse.json({ error: "Username is required." }, { status: 400 });
    }
    if (cleanTarget === user.username) {
      return NextResponse.json({ error: "You cannot follow yourself." }, { status: 400 });
    }

    const targetUser = await prisma.user.findUnique({
      where: { username: cleanTarget },
      select: { id: true, username: true },
    });
    if (!targetUser) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const existing = await prisma.userFollow.findUnique({
      where: {
        followerId_followingId: {
          followerId: user.id,
          followingId: targetUser.id,
        },
      },
    });

    if (existing) {
      await prisma.userFollow.delete({ where: { id: existing.id } });
      return NextResponse.json({ following: false });
    }

    await prisma.userFollow.create({
      data: {
        followerId: user.id,
        followingId: targetUser.id,
      },
    });

    await prisma.notification.create({
      data: {
        type: "follow",
        message: `u/${user.username} followed your handle`,
        recipientId: targetUser.id,
        actorId: user.id,
      },
    });

    return NextResponse.json({ following: true });
  } catch (err) {
    console.error("POST /api/follow error:", err);
    return NextResponse.json({ error: "Failed to toggle follow." }, { status: 500 });
  }
}