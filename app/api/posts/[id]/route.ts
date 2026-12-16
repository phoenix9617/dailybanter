export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const session = await getSessionUser();

    const post = await prisma.post.findUnique({
      where: { id },
      include: {
        board: true,
        author: { select: { id: true, username: true, flair: true } },
        votes: true,
        savedBy: session ? { where: { userId: session.id }, select: { id: true } } : false,
        pollOptions: {
          include: {
            votes: { select: { userId: true } },
          },
        },
        comments: {
          orderBy: { createdAt: "asc" },
          include: {
            author: { select: { id: true, username: true, flair: true } },
            votes: true,
          },
        },
      },
    });

    if (!post) {
      return NextResponse.json({ error: "Post not found." }, { status: 404 });
    }

    const upvotes = post.votes.filter((v) => v.value === 1).length;
    const downvotes = post.votes.filter((v) => v.value === -1).length;
    const userVote = session
      ? post.votes.find((v) => v.userId === session.id)?.value ?? 0
      : 0;

    return NextResponse.json({
      id: post.id,
      board: post.board.slug,
      boardName: post.board.name,
      title: post.title,
      body: post.body,
      url: post.url || undefined,
      imageUrl: post.imageUrl || undefined,
      locked: post.locked,
      isSpam: post.isSpam,
      author: post.author.username,
      authorFlair: post.author.flair || undefined,
      createdAt: post.createdAt.getTime(),
      editedAt: post.editedAt ? post.editedAt.getTime() : undefined,
      upvotes,
      downvotes,
      userVote,
      isSaved: Array.isArray(post.savedBy) ? post.savedBy.length > 0 : false,
      commentCount: post.comments.length,
    });
  } catch (err) {
    console.error("GET /api/posts/[id] error:", err);
    return NextResponse.json({ error: "Failed to load post." }, { status: 500 });
  }
}
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

function normalizeSafeUrl(raw: unknown): string | null {
  const val = String(raw || "").trim();
  if (!val) return null;
  try {
    const parsed = new URL(val);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Log in to edit a post." }, { status: 401 });
    }

    const { id } = await context.params;
    const existing = await prisma.post.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Post not found." }, { status: 404 });
    }
    if (existing.authorId !== user.id) {
      return NextResponse.json({ error: "You can only edit your own posts." }, { status: 403 });
    }

    const { title, body, url, imageUrl, imageUrls, removeImage, tags, flair, isSpoiler } =
      await req.json();
    const cleanTitle = title !== undefined ? String(title).trim() : existing.title;
    if (!cleanTitle) {
      return NextResponse.json({ error: "Title cannot be empty." }, { status: 400 });
    }

    let nextUrl = existing.url;
    if (url !== undefined) {
      const trimmed = String(url).trim();
      if (!trimmed) {
        nextUrl = null;
      } else {
        const safe = normalizeSafeUrl(trimmed);
        if (!safe) {
          return NextResponse.json(
            { error: "External link must start with http:// or https://." },
            { status: 400 }
          );
        }
        nextUrl = safe;
      }
    }

    let nextImageUrl = existing.imageUrl;
    let nextImageUrls = existing.imageUrls;

    if (removeImage) {
      nextImageUrl = null;
      nextImageUrls = null;
    } else if (Array.isArray(imageUrls)) {
      const cleanList = imageUrls.map((u) => String(u).trim()).filter(Boolean);
      nextImageUrls = cleanList.length > 0 ? JSON.stringify(cleanList) : null;
      nextImageUrl = cleanList[0] || null;
    } else if (imageUrl !== undefined) {
      const trimmedImg = String(imageUrl).trim() || null;
      nextImageUrl = trimmedImg;
      nextImageUrls = trimmedImg ? JSON.stringify([trimmedImg]) : null;
    }

    const nextFlair =
      flair !== undefined ? String(flair || "").trim().slice(0, 28) || null : existing.flair;

    const parsedTags = Array.isArray(tags)
      ? tags.map((t) => String(t).trim().toLowerCase().replace(/^#/, "")).filter(Boolean)
      : typeof tags === "string"
      ? tags.split(",").map((t) => t.trim().toLowerCase().replace(/^#/, "")).filter(Boolean)
      : existing.tags.split(",").filter(Boolean);

    const updated = await prisma.post.update({
      where: { id },
      data: {
        title: cleanTitle,
        body: body !== undefined ? String(body).trim() : existing.body,
        url: nextUrl,
        imageUrl: nextImageUrl,
        imageUrls: nextImageUrls,
        flair: nextFlair,
        isSpoiler: typeof isSpoiler === "boolean" ? isSpoiler : existing.isSpoiler,
        tags: (() => {
          const nextBodyText = body !== undefined ? String(body).trim() : existing.body;
          const inlineHashtags = Array.from(
            new Set(
              `${cleanTitle} ${nextBodyText}`
                .match(/#([a-z0-9_]+)/gi)
                ?.map((t) => t.slice(1).toLowerCase()) || []
            )
          );
          return Array.from(new Set([...parsedTags, ...inlineHashtags])).join(",") || "general";
        })(),
        editedAt: new Date(),
      },
    });

    return NextResponse.json({ ok: true, postId: updated.id });
  } catch (err) {
    console.error("PATCH /api/posts/[id] error:", err);
    return NextResponse.json({ error: "Failed to update post." }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Log in to delete a post." }, { status: 401 });
    }

    const { id } = await context.params;
    const existing = await prisma.post.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Post not found." }, { status: 404 });
    }
    if (existing.authorId !== user.id) {
      return NextResponse.json({ error: "You can only delete your own posts." }, { status: 403 });
    }

    await prisma.post.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/posts/[id] error:", err);
    return NextResponse.json({ error: "Failed to delete post." }, { status: 500 });
  }
}