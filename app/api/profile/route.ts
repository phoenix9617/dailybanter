import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function PATCH(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Log in to update your flair." }, { status: 401 });
    }

    const { flair } = await req.json();
    const cleanFlair = String(flair || "").trim().slice(0, 32);

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { flair: cleanFlair || null },
      select: { id: true, username: true, flair: true },
    });

    return NextResponse.json({ ok: true, flair: updated.flair || undefined });
  } catch (err) {
    console.error("PATCH /api/profile error:", err);
    return NextResponse.json({ error: "Failed to update flair." }, { status: 500 });
  }
}