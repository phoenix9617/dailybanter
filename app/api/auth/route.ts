import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSession, clearSession, getSessionUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";

async function getUserRep(userId: string) {
  try {
    const [postAgg, commentAgg, dbUser] = await Promise.all([
      prisma.postVote.aggregate({
        where: { post: { authorId: userId } },
        _sum: { value: true },
      }),
      prisma.commentVote.aggregate({
        where: { comment: { authorId: userId } },
        _sum: { value: true },
      }),
      prisma.user.findUnique({
        where: { id: userId },
        select: { flair: true },
      }),
    ]);
    const postRep = postAgg._sum.value || 0;
    const commentRep = commentAgg._sum.value || 0;
    return {
      postRep,
      commentRep,
      totalRep: postRep + commentRep,
      flair: dbUser?.flair || undefined,
    };
  } catch {
    return { postRep: 0, commentRep: 0, totalRep: 0, flair: undefined };
  }
}

export async function GET() {
  try {
    const session = await getSessionUser();
    if (!session) return NextResponse.json({ user: null });
    const rep = await getUserRep(session.id);
    return NextResponse.json({ user: { ...session, ...rep } });
  } catch (err) {
    console.error("GET /api/auth error:", err);
    return NextResponse.json({ user: null });
  }
}

export async function POST(req: Request) {
  try {
    const { action, username, email, password } = await req.json();

    if (action === "logout") {
      await clearSession();
      return NextResponse.json({ user: null });
    }

    const cleanUsername = String(username || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, "");

    const cleanEmail = String(email || "")
      .trim()
      .toLowerCase();

    if (!password || String(password).length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters." },
        { status: 400 }
      );
    }

    if (action === "register") {
      if (cleanUsername.length < 3 || cleanUsername.length > 24) {
        return NextResponse.json(
          { error: "Username must be 3-24 characters (letters, numbers, underscores)." },
          { status: 400 }
        );
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return NextResponse.json(
          { error: "Please enter a valid email address." },
          { status: 400 }
        );
      }

      const rl = checkRateLimit("register_global", 10, 10 * 60 * 1000);
      if (!rl.allowed) {
        return NextResponse.json(
          { error: `Too many signups. Try again in ${rl.retryAfterSec}s.` },
          { status: 429 }
        );
      }

      const existingUsername = await prisma.user.findUnique({
        where: { username: cleanUsername },
      });
      if (existingUsername) {
        return NextResponse.json({ error: "Username is already taken." }, { status: 409 });
      }

      const existingEmail = await prisma.user.findUnique({
        where: { email: cleanEmail },
      });
      if (existingEmail) {
        return NextResponse.json({ error: "Email is already registered." }, { status: 409 });
      }

      const passwordHash = await bcrypt.hash(String(password), 10);
      const user = await prisma.user.create({
        data: { username: cleanUsername, email: cleanEmail, passwordHash },
      });
      await createSession({ id: user.id, username: user.username });
      return NextResponse.json({
        user: {
          id: user.id,
          username: user.username,
          flair: undefined,
          postRep: 0,
          commentRep: 0,
          totalRep: 0,
        },
      });
    }

    if (action === "login") {
      const identifier = cleanEmail.includes("@") ? cleanEmail : cleanUsername;
      if (!identifier) {
        return NextResponse.json(
          { error: "Username or email is required." },
          { status: 400 }
        );
      }

      const rl = checkRateLimit(`login:${identifier}`, 8, 5 * 60 * 1000);
      if (!rl.allowed) {
        return NextResponse.json(
          { error: `Too many login attempts. Wait ${rl.retryAfterSec}s.` },
          { status: 429 }
        );
      }

      const user = cleanEmail.includes("@")
        ? await prisma.user.findUnique({ where: { email: cleanEmail } })
        : await prisma.user.findUnique({ where: { username: cleanUsername } });

      if (!user) {
        return NextResponse.json({ error: "Invalid credentials." }, { status: 401 });
      }
      const valid = await bcrypt.compare(String(password), user.passwordHash);
      if (!valid) {
        return NextResponse.json({ error: "Invalid credentials." }, { status: 401 });
      }
      await createSession({ id: user.id, username: user.username });
      const rep = await getUserRep(user.id);
      return NextResponse.json({ user: { id: user.id, username: user.username, ...rep } });
    }

    return NextResponse.json({ error: "Invalid auth action." }, { status: 400 });
  } catch (err) {
    console.error("POST /api/auth error:", err);
    return NextResponse.json({ error: "Authentication failed." }, { status: 500 });
  }
}
