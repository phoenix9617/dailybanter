export const CATEGORY_TAGS = [
  { slug: "news", label: "News" },
  { slug: "politics", label: "Politics" },
  { slug: "business", label: "Business" },
  { slug: "tech", label: "Tech" },
  { slug: "sports", label: "Sports" },
] as const;

export type CategoryTag = (typeof CATEGORY_TAGS)[number]["slug"];

const CATEGORY_SLUGS = new Set<string>(CATEGORY_TAGS.map((c) => c.slug));

const ALIAS_MAP: Record<string, CategoryTag> = {
  sport: "sports",
  sports: "sports",
  nfl: "sports",
  nba: "sports",
  nhl: "sports",
  mlb: "sports",
  soccer: "sports",
  biz: "business",
  business: "business",
  finance: "business",
  markets: "business",
  economy: "business",
  pol: "politics",
  politics: "politics",
  policy: "politics",
  elections: "politics",
  news: "news",
  breaking: "news",
  world: "news",
  tech: "tech",
  technology: "tech",
  ai: "tech",
  software: "tech",
  gadgets: "tech",
};

export function normalizeCategorySlug(raw: unknown): CategoryTag | null {
  if (!raw) return null;
  const cleaned = String(raw).trim().toLowerCase().replace(/^#/, "");
  if (!cleaned) return null;
  if (CATEGORY_SLUGS.has(cleaned)) return cleaned as CategoryTag;
  return ALIAS_MAP[cleaned] ?? null;
}

export function inferCategoryTag(opts: {
  explicitTag?: unknown;
  tags?: unknown;
  boardSlug?: unknown;
  title?: unknown;
  body?: unknown;
}): CategoryTag {
  const direct = normalizeCategorySlug(opts.explicitTag);
  if (direct) return direct;

  const rawList = Array.isArray(opts.tags)
    ? opts.tags
    : typeof opts.tags === "string"
    ? opts.tags.split(",")
    : [];

  for (const item of rawList) {
    const matched = normalizeCategorySlug(item);
    if (matched) return matched;
  }

  const fromBoard = normalizeCategorySlug(opts.boardSlug);
  if (fromBoard) return fromBoard;

  const text = `${String(opts.title || "")} ${String(opts.body || "")}`.toLowerCase();
  if (/\b(nfl|nba|nhl|mlb|premier league|ufc|game thread|final score|playoffs|touchdown|goal|pitcher|quarterback)\b/.test(text)) {
    return "sports";
  }
  if (/\b(ai|artificial intelligence|software|chip|gpu|startup|app|cyber|cloud|open source|tech)\b/.test(text)) {
    return "tech";
  }
  if (/\b(stock|market|earnings|fed|inflation|revenue|ipo|crypto|economy|business|ceo)\b/.test(text)) {
    return "business";
  }
  if (/\b(election|senate|congress|president|white house|parliament|bill|vote|campaign|politics|policy)\b/.test(text)) {
    return "politics";
  }

  return "news";
}

export function buildTagsString(opts: {
  category?: unknown;
  tags?: unknown;
  boardSlug?: unknown;
  title?: unknown;
  body?: unknown;
  fallbackTags?: unknown;
}): string {
  const primaryCategory = inferCategoryTag({
    explicitTag: opts.category,
    tags: opts.tags ?? opts.fallbackTags,
    boardSlug: opts.boardSlug,
    title: opts.title,
    body: opts.body,
  });

  const extraTags = (
    Array.isArray(opts.tags)
      ? opts.tags
      : typeof opts.tags === "string"
      ? opts.tags.split(",")
      : typeof opts.fallbackTags === "string"
      ? opts.fallbackTags.split(",")
      : []
  )
    .map((t) => String(t || "").trim().toLowerCase().replace(/^#/, ""))
    .filter((t) => t && t !== "general" && t !== primaryCategory);

  const uniqueExtras = Array.from(new Set(extraTags));
  return [primaryCategory, ...uniqueExtras].join(",");
}
