import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ notifications: [], unreadCount: 0 });
    }

    const items = await prisma.notification.findMany({
      where: { recipientId: user.id },
      orderBy: { createdAt: "desc" },
      take: 30,
    });

    const unreadCount = items.filter((n) => !n.read).length;

    return NextResponse.json({
      notifications: items.map((n) => ({
        id: n.id,
        type: n.type,
        message: n.message,
        postId: n.postId || undefined,
        read: n.read,
        createdAt: n.createdAt.getTime(),
      })),
      unreadCount,
    });
  } catch (err) {
    console.error("GET /api/notifications error:", err);
    return NextResponse.json({ notifications: [], unreadCount: 0 });
  }
}

export async function PATCH() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Log in first." }, { status: 401 });
    }

    await prisma.notification.updateMany({
      where: { recipientId: user.id, read: false },
      data: { read: true },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("PATCH /api/notifications error:", err);
    return NextResponse.json({ error: "Failed to mark notifications read." }, { status: 500 });
  }
}