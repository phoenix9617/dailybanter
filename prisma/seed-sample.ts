import { PrismaClient } from "@prisma/client";
import crypto from "node:crypto";

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

async function main() {
  const boardsData = [
    { slug: "general", name: "b/general", description: "Everyday threads, open talk, and community banters." },
    { slug: "politics", name: "b/politics", description: "Policy debates, elections, and current events." },
    { slug: "tech", name: "b/tech", description: "Software, hardware, AI tools, and dev workflows." },
    { slug: "unpopular", name: "b/unpopular", description: "Contrarian takes and honest disagreements." },
  ];

  const boardMap = new Map<string, string>();
  for (const b of boardsData) {
    const board = await prisma.board.upsert({
      where: { slug: b.slug },
      update: { name: b.name, description: b.description },
      create: b,
    });
    boardMap.set(b.slug, board.id);
  }

  const usersData = [
    { username: "banter_host", flair: "Founder", password: "changeme123" },
    { username: "dev_wanderer", flair: "Builder", password: "changeme123" },
    { username: "policy_watch", flair: "Debater", password: "changeme123" },
  ];

  const userMap = new Map<string, string>();
  for (const u of usersData) {
    const existing = await prisma.user.findUnique({ where: { username: u.username } });
    const account =
      existing ||
      (await prisma.user.create({
        data: {
          username: u.username,
          flair: u.flair,
          passwordHash: hashPassword(u.password),
        },
      }));
    userMap.set(u.username, account.id);
  }

  const starterPosts = [
    {
      title: "Welcome to DailyBanter — what boards or features matter most to you?",
      body: "Thread locking and spam archiving are live without banning accounts.\n\n> Keep arguments sharp, not personal.\n\nDrop your take on what makes a discussion board actually worth reading every day.",
      boardSlug: "general",
      authorName: "banter_host",
      flair: "Announcement",
      tags: "general,tech",
      pollOptions: ["Cleaner threads & zero bans", "Better discovery & feeds", "More polls & media"],
      commentBody: "Having author thread-locking without heavy-handed account bans is a solid middle ground.",
    },
    {
      title: "Hot take: most software outages come from rushed config changes, not bad code",
      body: "Environment variables, database migrations, and storage paths cause more real-world downtime than complex algorithms.\n\nDo you agree or is it usually something else?",
      boardSlug: "tech",
      authorName: "dev_wanderer",
      flair: "Hot Take",
      tags: "tech,unpopular",
      pollOptions: ["Agreed — config & env issues", "Disagree — code/logic bugs"],
      commentBody: "Especially when switching local storage or databases right before deploy.",
    },
    {
      title: "Local housing vs. transit density: where should cities prioritize first?",
      body: "Curious how people weigh building near existing transit corridors versus spreading single-family infill across suburbs.",
      boardSlug: "politics",
      authorName: "policy_watch",
      flair: "Discussion",
      tags: "politics,general",
      commentBody: "Transit corridors only work if zoning and permitting don't stall for years.",
    },
    {
      title: "Unpopular opinion: short threads with 15 good replies beat 500-comment noise",
      body: "Once a thread passes a few hundred replies, the best points get buried under jokes and repetition.",
      boardSlug: "unpopular",
      authorName: "banter_host",
      flair: "Unpopular",
      tags: "unpopular,general",
      commentBody: "Sorting by Controversial or Best helps, though smaller threads still feel more readable.",
    },
    {
      title: "What's in your daily terminal and editor setup right now?",
      body: "Share your favorite CLI tools, shortcuts, or workflow habits that save you time every week.",
      boardSlug: "tech",
      authorName: "dev_wanderer",
      flair: "Question",
      tags: "tech",
      commentBody: "Keyboard-driven navigation and quick local scripts do most of the heavy lifting.",
    },
  ];

  for (const item of starterPosts) {
    const existingPost = await prisma.post.findFirst({
      where: { title: item.title },
    });
    if (existingPost) continue;

    const boardId = boardMap.get(item.boardSlug)!;
    const authorId = userMap.get(item.authorName)!;
    const commenterId = userMap.get("banter_host")!;

    const post = await prisma.post.create({
      data: {
        title: item.title,
        body: item.body,
        flair: item.flair,
        tags: item.tags,
        boardId,
        authorId,
        votes: {
          create: { userId: authorId, value: 1 },
        },
        pollOptions: item.pollOptions
          ? {
              create: item.pollOptions.map((text) => ({ text })),
            }
          : undefined,
      },
    });

    await prisma.comment.create({
      data: {
        body: item.commentBody,
        postId: post.id,
        authorId: commenterId,
        votes: {
          create: { userId: commenterId, value: 1 },
        },
      },
    });
  }

  console.log("Seeded DailyBanter boards, starter users, sample posts, polls, and comments.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });