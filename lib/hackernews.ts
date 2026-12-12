import type { FeedSeedItem } from "@/lib/board-feeds";

interface HnItem {
  id?: number;
  deleted?: boolean;
  dead?: boolean;
  type?: string;
  by?: string;
  title?: string;
  text?: string;
  url?: string;
  score?: number;
  descendants?: number;
}

function cleanText(raw?: string): string {
  if (!raw) return "";
  return raw
    .replace(/<p\b[^>]*>/gi, "\n\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, "$2 ($1)")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function fetchHackerNewsItems(options?: {
  feed?: "topstories" | "newstories" | "beststories";
  limit?: number;
  tag?: string;
  timeoutMs?: number;
}): Promise<FeedSeedItem[]> {
  const feed = options?.feed ?? "topstories";
  const limit = options?.limit ?? 12;
  const tag = options?.tag ?? "tech";
  const timeoutMs = options?.timeoutMs ?? 4000;

  try {
    const idsRes = await fetch(`https://hacker-news.firebaseio.com/v0/${feed}.json`, {
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!idsRes.ok) return [];

    const ids: unknown = await idsRes.json();
    if (!Array.isArray(ids)) return [];

    const candidateIds = ids
      .slice(0, limit * 2)
      .filter((n): n is number => typeof n === "number");

    const items = await Promise.all(
      candidateIds.map(async (id): Promise<HnItem | null> => {
        try {
          const res = await fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`, {
            cache: "no-store",
            signal: AbortSignal.timeout(timeoutMs),
          });
          if (!res.ok) return null;
          return (await res.json()) as HnItem | null;
        } catch {
          return null;
        }
      })
    );

    const results: FeedSeedItem[] = [];

    for (const item of items) {
      if (!item || item.deleted || item.dead) continue;
      if (item.type !== "story" && item.type !== "job") continue;

      const title = cleanText(item.title).slice(0, 220);
      if (!title) continue;

      const hnDiscussionUrl = item.id
        ? `https://news.ycombinator.com/item?id=${item.id}`
        : null;
      const externalUrl =
        typeof item.url === "string" && /^https?:\/\//i.test(item.url.trim())
          ? item.url.trim()
          : null;
      const storyUrl = externalUrl || hnDiscussionUrl;

      const textBody = cleanText(item.text).slice(0, 400);
      const metaLine = [
        item.by ? `by ${item.by}` : null,
        typeof item.score === "number" ? `${item.score} pts` : null,
        typeof item.descendants === "number" ? `${item.descendants} comments` : null,
      ]
        .filter(Boolean)
        .join(" · ");

      const body = [
        textBody,
        metaLine ? `HN: ${metaLine}` : null,
        externalUrl ? `Source link: ${externalUrl}` : null,
        hnDiscussionUrl ? `Discussion: ${hnDiscussionUrl}` : null,
      ]
        .filter(Boolean)
        .join("\n\n");

      results.push({
        title,
        body,
        url: storyUrl,
        imageUrl: null,
        tags: tag,
      });

      if (results.length >= limit) break;
    }

    return results;
  } catch {
    return [];
  }
}
