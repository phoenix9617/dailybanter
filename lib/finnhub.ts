import { buildTagsString, CategoryTag, inferCategoryTag } from "./categories";

export interface FinnhubNewsArticle {
  id?: number | string;
  headline?: string;
  summary?: string;
  url?: string;
  image?: string;
  source?: string;
  category?: string;
  related?: string;
  datetime?: number;
}

export interface NormalizedFinnhubItem {
  externalId: string;
  title: string;
  body: string;
  url: string | null;
  imageUrl: string | null;
  category: CategoryTag;
  boardSlug: string;
  tags: string;
}

const CATEGORY_TO_BOARD: Record<CategoryTag, string> = {
  news: "news",
  politics: "politics",
  business: "business",
  tech: "tech",
  sports: "sports",
};

function sanitizeImageUrl(raw?: string): string | null {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return null;
  if (!/^https?:\/\//i.test(trimmed)) return null;
  return trimmed;
}

export async function fetchFinnhubNews(opts?: {
  category?: string;
  limit?: number;
}): Promise<NormalizedFinnhubItem[]> {
  const apiKey = (process.env.FINNHUB_API_KEY || "").trim();
  if (!apiKey) {
    throw new Error("FINNHUB_API_KEY is not configured.");
  }

  const endpointCategory = (opts?.category || "general").trim();
  const limit = Math.max(1, Math.min(opts?.limit ?? 25, 50));

  const params = new URLSearchParams({
    category: endpointCategory,
    token: apiKey,
  });

  const endpoint = `https://finnhub.io/api/v1/news?${params.toString()}`;
  const res = await fetch(endpoint, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Finnhub news request failed with HTTP ${res.status}`);
  }

  const payload = await res.json();
  const items: FinnhubNewsArticle[] = Array.isArray(payload) ? payload : [];

  return items
    .slice(0, limit)
    .map((item) => {
      const title = String(item.headline || "").trim();
      if (!title) return null;

      const summary = String(item.summary || "").trim();
      const sourceName = String(item.source || "Finnhub").trim();
      const relatedTickers = String(item.related || "")
        .split(",")
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean)
        .slice(0, 5);

      const rawHint = String(item.category || "").toLowerCase().trim();
      const boardHint =
        rawHint === "sports"
          ? "sports"
          : rawHint === "politics"
          ? "politics"
          : rawHint === "technology" || rawHint === "tech" || rawHint === "science"
          ? "tech"
          : rawHint === "general" || rawHint === "news" || rawHint === "top"
          ? "news"
          : endpointCategory === "general"
          ? "news"
          : "business";

      const category = inferCategoryTag({
        tags: [endpointCategory, item.category, ...relatedTickers].filter(Boolean),
        boardSlug: boardHint,
        title,
        body: summary,
      });

      const boardSlug =
        CATEGORY_TO_BOARD[category] ||
        (boardHint === "business" && /\b(stock|market|earnings|fed|inflation|revenue|ipo|crypto|economy|business|ceo|bank|oil|trade)\b/i.test(`${title} ${summary}`)
          ? "business"
          : "news");
      const tags = buildTagsString({
        category,
        tags: ["finnhub", endpointCategory, ...relatedTickers],
        boardSlug,
        title,
        body: summary,
      });

      const cleanUrl = String(item.url || "").trim() || null;
      const bodyParts = [
        summary || `Market and business update via ${sourceName}.`,
        `Source: ${sourceName}`,
      ];
      const body = bodyParts.join("\n\n");

      return {
        externalId: String(item.id ?? `${sourceName}:${title}`),
        title,
        body,
        url: cleanUrl,
        imageUrl: sanitizeImageUrl(item.image),
        category,
        boardSlug,
        tags,
      };
    })
    .filter((entry): entry is NormalizedFinnhubItem => entry !== null);
}