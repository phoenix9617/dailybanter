import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function GET(
  _req: Request,
  context: { params: Promise<{ username: string }> }
) {
  try {
    const session = await getSessionUser();
    const { username } = await context.params;
    const clean = decodeURIComponent(username).toLowerCase();

    const user = await prisma.user.findUnique({
      where: { username: clean },
      select: {
        id: true,
        username: true,
        flair: true,
        createdAt: true,
        _count: {
          select: {
            followers: true,
            following: true,
          },
        },
        posts: {
          orderBy: { createdAt: "desc" },
          take: 15,
          include: {
            board: { select: { slug: true } },
            votes: true,
            _count: { select: { comments: true } },
          },
        },
        comments: {
          orderBy: { createdAt: "desc" },
          take: 15,
          include: {
            post: { select: { id: true, title: true, board: { select: { slug: true } } } },
            votes: true,
          },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const [postAgg, commentAgg, followRow] = await Promise.all([
      prisma.postVote.aggregate({
        where: { post: { authorId: user.id } },
        _sum: { value: true },
      }),
      prisma.commentVote.aggregate({
        where: { comment: { authorId: user.id } },
        _sum: { value: true },
      }),
      session
        ? prisma.userFollow.findUnique({
            where: {
              followerId_followingId: {
                followerId: session.id,
                followingId: user.id,
              },
            },
          })
        : null,
    ]);

    const postRep = postAgg._sum.value || 0;
    const commentRep = commentAgg._sum.value || 0;

    return NextResponse.json({
      profile: {
        username: user.username,
        flair: user.flair || undefined,
        createdAt: user.createdAt.getTime(),
        postRep,
        commentRep,
        totalRep: postRep + commentRep,
        followersCount: user._count.followers,
        followingCount: user._count.following,
        isFollowing: Boolean(followRow),
        posts: user.posts.map((p) => ({
          id: p.id,
          board: p.board.slug,
          title: p.title,
          flair: p.flair || undefined,
          createdAt: p.createdAt.getTime(),
          rep: p.votes.reduce((acc, v) => acc + v.value, 0),
          commentCount: p._count.comments,
        })),
        comments: user.comments.map((c) => ({
          id: c.id,
          postId: c.post.id,
          postTitle: c.post.title,
          board: c.post.board.slug,
          body: c.body,
          createdAt: c.createdAt.getTime(),
          rep: c.votes.reduce((acc, v) => acc + v.value, 0),
        })),
      },
    });
  } catch (err) {
    console.error("GET /api/users/[username] error:", err);
    return NextResponse.json({ error: "Failed to load profile." }, { status: 500 });
  }
}