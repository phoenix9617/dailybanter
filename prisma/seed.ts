import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const boardsData = [
    { slug: "general", name: "b/general", description: "Anything goes. Open discussion with zero speech policing." },
    { slug: "politics", name: "b/politics", description: "Uncensored political debate from every angle." },
    { slug: "tech", name: "b/tech", description: "Software, AI, hardware, and open-source builders." },
    { slug: "unpopular", name: "b/unpopular", description: "Say the quiet part out loud." },
  ];

  for (const b of boardsData) {
    await prisma.board.upsert({
      where: { slug: b.slug },
      update: { name: b.name, description: b.description },
      create: b,
    });
  }

  const demoPass = await bcrypt.hash("banter123", 10);
  const demoUser = await prisma.user.upsert({
    where: { username: "daily_host" },
    update: {},
    create: {
      username: "daily_host",
      passwordHash: demoPass,
    },
  });

  const generalBoard = await prisma.board.findUnique({ where: { slug: "general" } });
  const techBoard = await prisma.board.findUnique({ where: { slug: "tech" } });

  const existingPosts = await prisma.post.count();
  if (existingPosts === 0 && generalBoard && techBoard) {
    const p1 = await prisma.post.create({
      data: {
        title: "Welcome to DailyBanter - drop your first thread or hot take",
        body: "Create a pseudonymous handle, upvote or downvote threads, mute any tag you don't want to see, and build up your Rep.",
        tags: "general,unpopular",
        boardId: generalBoard.id,
        authorId: demoUser.id,
        votes: { create: { userId: demoUser.id, value: 1 } },
      },
    });

    const p2 = await prisma.post.create({
      data: {
        title: "What are you shipping or breaking right now?",
        body: "Share what stack you're using, what's working, and what's giving you headaches this week.",
        tags: "tech",
        boardId: techBoard.id,
        authorId: demoUser.id,
        votes: { create: { userId: demoUser.id, value: 1 } },
      },
    });

    await prisma.comment.create({
      data: {
        postId: p1.id,
        authorId: demoUser.id,
        body: "First comment on the board - reply to test nested threads.",
        votes: { create: { userId: demoUser.id, value: 1 } },
      },
    });

    await prisma.comment.create({
      data: {
        postId: p2.id,
        authorId: demoUser.id,
        body: "Next.js + Prisma is running live on localhost.",
        votes: { create: { userId: demoUser.id, value: 1 } },
      },
    });
  }

  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });