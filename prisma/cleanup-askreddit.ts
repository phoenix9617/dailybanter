import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const newSlug = "open-floor";
  const newName = "b/open-floor";
  const newDescription = "Open-ended questions, stories, and community-wide threads.";

  const sourceBoard = await prisma.board.findUnique({ where: { slug: "askreddit" } });
  const targetBoard = await prisma.board.findUnique({ where: { slug: newSlug } });

  if (sourceBoard) {
    if (targetBoard && targetBoard.id !== sourceBoard.id) {
      await prisma.post.updateMany({
        where: { boardId: sourceBoard.id },
        data: { boardId: targetBoard.id },
      });
      await prisma.board.delete({ where: { id: sourceBoard.id } });
      console.log(`Merged b/askreddit posts into ${newName}.`);
    } else {
      await prisma.board.update({
        where: { id: sourceBoard.id },
        data: {
          slug: newSlug,
          name: newName,
          description: newDescription,
        },
      });
      console.log(`Renamed b/askreddit to ${newName}.`);
    }
  } else if (targetBoard) {
    console.log(`${newName} already exists.`);
  } else {
    console.log("b/askreddit board not found.");
  }

  const allPosts = await prisma.post.findMany({
    where: { body: { contains: "Inspired by " } },
    select: { id: true, body: true },
  });

  for (const post of allPosts) {
    const cleaned = post.body.replace(/\n\n\*Category: [^\n]+\*/g, "").trim();
    await prisma.post.update({ where: { id: post.id }, data: { body: cleaned } });
  }

  console.log(`Cleaned ${allPosts.length} starter post body/bodies.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });