import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

const DEFAULT_BOARDS = [
  { slug: "general", name: "b/general", description: "Anything goes. Open discussion with zero speech policing." },
  { slug: "politics", name: "b/politics", description: "Uncensored political debate from every angle." },
  { slug: "tech", name: "b/tech", description: "Software, AI, hardware, and open-source builders." },
  { slug: "unpopular", name: "b/unpopular", description: "Say the quiet part out loud." },
  { slug: "stores", name: "b/stores", description: "Showcase and promote your online or brick-and-mortar store." },
  { slug: "products", name: "b/products", description: "Advertise physical or digital products, drops, and deals." },
  { slug: "websites", name: "b/websites", description: "Share and promote your website, blog, tool, or newsletter." },
  { slug: "apps", name: "b/apps", description: "Showcase your mobile, desktop, browser extension, or web app." },
];

export async function GET() {
  try {
    let boards = await prisma.board.findMany({ orderBy: { createdAt: "asc" } });
    const existingSlugs = new Set(boards.map((b) => b.slug));
    const missingBoards = DEFAULT_BOARDS.filter((b) => !existingSlugs.has(b.slug));
    if (missingBoards.length > 0) {
      for (const b of missingBoards) {
        await prisma.board.upsert({
          where: { slug: b.slug },
          update: {},
          create: b,
        });
      }
      boards = await prisma.board.findMany({ orderBy: { createdAt: "asc" } });
    }
    return NextResponse.json({ boards });
  } catch (err) {
    console.error("GET /api/boards error:", err);
    return NextResponse.json({ boards: DEFAULT_BOARDS });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Log in to create a board." }, { status: 401 });
    }

    const { slug, description } = await req.json();
    const cleanSlug = String(slug || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, "");

    if (cleanSlug.length < 2 || cleanSlug.length > 24) {
      return NextResponse.json(
        { error: "Board name must be 2-24 alphanumeric characters." },
        { status: 400 }
      );
    }

    const board = await prisma.board.upsert({
      where: { slug: cleanSlug },
      update: {},
      create: {
        slug: cleanSlug,
        name: `b/${cleanSlug}`,
        description: String(description || "").trim() || `Unrestricted discussion for b/${cleanSlug}`,
      },
    });

    return NextResponse.json({ board });
  } catch (err) {
    console.error("POST /api/boards error:", err);
    return NextResponse.json({ error: "Failed to create board." }, { status: 500 });
  }
}