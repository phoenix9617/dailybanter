import { buildTagsString } from "@/lib/categories";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";

const LEAGUES = [
  { id: "4391", name: "NFL", tag: "nfl" },
  { id: "4387", name: "NBA", tag: "nba" },
  { id: "4380", name: "NHL", tag: "nhl" },
  { id: "4424", name: "MLB", tag: "mlb" },
  { id: "4328", name: "Premier League", tag: "soccer" },
];

interface SportsDbEvent {
  idEvent?: string;
  strEvent?: string;
  strLeague?: string;
  dateEvent?: string;
  strTime?: string;
  strVenue?: string;
  strCity?: string;
  strHomeTeam?: string;
  strAwayTeam?: string;
  intHomeScore?: string | null;
  intAwayScore?: string | null;
  strThumb?: string | null;
  strPoster?: string | null;
}

async function fetchJson(url: string) {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

export async function syncSportsDb() {
  const apiKey = process.env.THESPORTSDB_API_KEY || "123";
  const baseUrl = `https://www.thesportsdb.com/api/v1/json/${apiKey}`;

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
  let updatedCount = 0;
  let skippedCount = 0;
  const errors: string[] = [];

  for (const league of LEAGUES) {
    for (const endpoint of ["eventsnextleague.php", "eventspastleague.php"]) {
      let data: { events?: SportsDbEvent[] | null };
      try {
        data = await fetchJson(`${baseUrl}/${endpoint}?id=${league.id}`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        errors.push(`${league.name} (${endpoint}): ${msg}`);
        continue;
      }

      const events = Array.isArray(data?.events) ? data.events.slice(0, 6) : [];
      for (const ev of events) {
        if (!ev?.idEvent || !ev?.strEvent) continue;

        const canonicalUrl = `https://www.thesportsdb.com/event/${ev.idEvent}`;
        const existing = await prisma.post.findFirst({
          where: { url: canonicalUrl },
          select: { id: true, title: true },
        });

        const hasScore =
          ev.intHomeScore !== null &&
          ev.intHomeScore !== undefined &&
          ev.intHomeScore !== "" &&
          ev.intAwayScore !== null &&
          ev.intAwayScore !== undefined &&
          ev.intAwayScore !== "";

        const title = hasScore
          ? `[Final] ${ev.strEvent}: ${ev.intHomeScore} - ${ev.intAwayScore}`
          : `[Game Thread] ${ev.strEvent} (${ev.dateEvent || "Upcoming"})`;

        const bodyParts = [
          `**League:** ${ev.strLeague || league.name}`,
          ev.dateEvent
            ? `**Date:** ${ev.dateEvent}${ev.strTime ? ` (${ev.strTime})` : ""}`
            : null,
          ev.strVenue
            ? `**Venue:** ${ev.strVenue}${ev.strCity ? `, ${ev.strCity}` : ""}`
            : null,
          hasScore
            ? `**Final Score:** ${ev.strHomeTeam} ${ev.intHomeScore} - ${ev.intAwayScore} ${ev.strAwayTeam}`
            : "Drop your predictions, hot takes, and live reactions below.",
        ].filter(Boolean);

        // If a Game Thread already exists and now has a final score, update it in place
        if (existing) {
          if (hasScore && !existing.title.startsWith("[Final]")) {
            await prisma.post.update({
              where: { id: existing.id },
              data: {
                title,
                body: bodyParts.join("\n\n"),
                imageUrl: ev.strThumb || ev.strPoster || undefined,
              },
            });
            updatedCount++;
          } else {
            skippedCount++;
          }
          continue;
        }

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
            tags: buildTagsString({ category: "sports", boardSlug: "sports", tags: ["sports", league.tag], title, body: bodyParts.join(" ") }),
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

  return {
    ok: true,
    created: createdCount,
    updatedToFinal: updatedCount,
    skipped: skippedCount,
    errors,
  };
}

