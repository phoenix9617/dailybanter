import { buildTagsString, CategoryTag } from "./categories";

export interface NewsDataArticle {
  article_id?: string;
  title?: string;
  link?: string;
  description?: string;
  content?: string;
  pubDate?: string;
  image_url?: string | null;
  source_id?: string;
  source_name?: string;
  category?: string[];
}

export interface NormalizedNewsItem {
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

function mapNewsDataCategory(rawCategories?: string[]): CategoryTag {
  const list = Array.isArray(rawCategories)
    ? rawCategories.map((c) => String(c).toLowerCase().trim())
    : [];

  if (list.includes("sports")) return "sports";
  if (list.includes("politics")) return "politics";
  if (list.includes("business")) return "business";
  if (list.includes("technology") || list.includes("science")) return "tech";
  return "news";
}

export async function fetchNewsDataArticles(opts?: {
  categories?: string[];
  country?: string;
  language?: string;
}): Promise<NormalizedNewsItem[]> {
  const apiKey = (process.env.NEWSDATA_API_KEY || "").trim();
  if (!apiKey) {
    throw new Error("NEWSDATA_API_KEY is not configured.");
  }

  const params = new URLSearchParams({
    apikey: apiKey,
    language: opts?.language || "en",
  });

  if (opts?.country) {
    params.set("country", opts.country);
  }

  const cats = (opts?.categories || ["business", "politics", "technology", "sports", "top"]).slice(
    0,
    5
  );
  if (cats.length > 0) {
    params.set("category", cats.join(","));
  }

  const endpoint = `https://newsdata.io/api/1/latest?${params.toString()}`;
  const res = await fetch(endpoint, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`NewsData.io request failed with HTTP ${res.status}`);
  }

  const payload = await res.json();
  const results: NewsDataArticle[] = Array.isArray(payload?.results) ? payload.results : [];

  return results
    .map((item) => {
      const title = String(item.title || "").trim();
      if (!title) return null;

      const category = mapNewsDataCategory(item.category);
      const boardSlug = CATEGORY_TO_BOARD[category] || "general";
      const summary = String(item.description || "").trim();
      const sourceLabel = item.source_name || item.source_id || "NewsData";
      const safeUrl =
        item.link && /^https?:\/\//i.test(item.link.trim()) ? item.link.trim() : null;
      const safeImage =
        item.image_url && /^https?:\/\//i.test(item.image_url.trim())
          ? item.image_url.trim()
          : null;

      const bodyParts = [
        summary,
        safeUrl ? `Source: [${sourceLabel}](${safeUrl})` : `Source: ${sourceLabel}`,
      ].filter(Boolean);

      const externalId = String(item.article_id || safeUrl || title).trim();
      const tags = buildTagsString({
        category,
        tags: [category, ...(item.category || [])],
        boardSlug,
        title,
        body: summary,
      });

      return {
        externalId,
        title: title.slice(0, 240),
        body: bodyParts.join("\n\n"),
        url: safeUrl,
        imageUrl: safeImage,
        category,
        boardSlug,
        tags,
      };
    })
    .filter(Boolean) as NormalizedNewsItem[];
}
