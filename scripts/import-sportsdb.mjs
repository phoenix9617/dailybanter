import { PrismaClient } from "@prisma/client";
import crypto from "crypto";

const prisma = new PrismaClient();

const API_KEY = process.env.THESPORTSDB_API_KEY || "123";
const BASE_URL = `https://www.thesportsdb.com/api/v1/json/${API_KEY}`;

const LEAGUES = [
  { id: "4391", name: "NFL", tag: "nfl" },
  { id: "4387", name: "NBA", tag: "nba" },
  { id: "4380", name: "NHL", tag: "nhl" },
  { id: "4424", name: "MLB", tag: "mlb" },
  { id: "4328", name: "Premier League", tag: "soccer" },
];

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function main() {
  const board = await prisma.board.upsert({
    where: { slug: "sports" },
    update: {},
    create: {
      slug: "sports",
      name: "Sports",
      description: "Live matchups, game threads, highlights, and sports banter.",
    },
  });

  const passwordHash = crypto.randomBytes(32).toString("hex");
  const botUser = await prisma.user.upsert({
    where: { username: "SportsDesk" },
    update: {},
    create: {
      username: "SportsDesk",
      flair: "Match Threads",
      passwordHash,
    },
  });

  let createdCount = 0;
  let skippedCount = 0;

  for (const league of LEAGUES) {
    for (const endpoint of ["eventsnextleague.php", "eventspastleague.php"]) {
      let data;
      try {
        data = await fetchJson(`${BASE_URL}/${endpoint}?id=${league.id}`);
      } catch (err) {
        console.warn(`Failed ${league.name} (${endpoint}):`, err.message);
        continue;
      }

      const events = Array.isArray(data?.events) ? data.events.slice(0, 6) : [];
      for (const ev of events) {
        if (!ev?.idEvent || !ev?.strEvent) continue;

        const canonicalUrl = `https://www.thesportsdb.com/event/${ev.idEvent}`;
        const existing = await prisma.post.findFirst({
          where: { url: canonicalUrl },
          select: { id: true },
        });

        if (existing) {
          skippedCount++;
          continue;
        }

        const hasScore =
          ev.intHomeScore !== null &&
          ev.intHomeScore !== "" &&
          ev.intAwayScore !== null &&
          ev.intAwayScore !== "";

        const title = hasScore
          ? `[Final] ${ev.strEvent}: ${ev.intHomeScore} - ${ev.intAwayScore}`
          : `[Game Thread] ${ev.strEvent} (${ev.dateEvent || "Upcoming"})`;

        const bodyParts = [
          `**League:** ${ev.strLeague || league.name}`,
          ev.dateEvent ? `**Date:** ${ev.dateEvent}${ev.strTime ? ` (${ev.strTime})` : ""}` : null,
          ev.strVenue ? `**Venue:** ${ev.strVenue}${ev.strCity ? `, ${ev.strCity}` : ""}` : null,
          hasScore
            ? `**Final Score:** ${ev.strHomeTeam} ${ev.intHomeScore} - ${ev.intAwayScore} ${ev.strAwayTeam}`
            : "Drop your predictions, hot takes, and live reactions below.",
        ].filter(Boolean);

        const pollOptions =
          !hasScore && ev.strHomeTeam && ev.strAwayTeam
            ? [{ text: ev.strHomeTeam }, { text: ev.strAwayTeam }]
            : [];

        await prisma.post.create({
          data: {
            title,
            body: bodyParts.join("\n\n"),
            url: canonicalUrl,
            imageUrl: ev.strThumb || ev.strPoster || null,
            tags: `sports,${league.tag}`,
            flair: league.name,
            boardId: board.id,
            authorId: botUser.id,
            ...(pollOptions.length === 2
              ? { pollOptions: { create: pollOptions } }
              : {}),
          },
        });

        createdCount++;
      }
    }
  }

  console.log(`TheSportsDB import complete: ${createdCount} created, ${skippedCount} already existed.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
