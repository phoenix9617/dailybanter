import { normalizeTagSlug } from "@/lib/tags";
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

const CURATED_TOPIC_RULES: Array<{ slug: string; pattern: RegExp }> = [
  { slug: "ai", pattern: /\b(artificial intelligence|generative ai|llm|llms|openai|chatgpt|anthropic|claude|gemini|deepmind|machine learning|neural net)\b/i },
  { slug: "cybersecurity", pattern: /\b(cybersecurity|ransomware|malware|zero-day|cve-\d+|breach|vulnerability|phishing|encryption)\b/i },
  { slug: "open-source", pattern: /\b(open[- ]source|github|apache|mit license|linux|foss)\b/i },
  { slug: "cloud-devops", pattern: /\b(kubernetes|docker|aws|azure|google cloud|terraform|devops|microservices|serverless)\b/i },
  { slug: "semiconductors", pattern: /\b(semiconductor|chip|chips|gpu|gpus|nvidia|tsmc|amd|intel|wafer|foundry)\b/i },
  { slug: "crypto", pattern: /\b(bitcoin|btc|ethereum|eth|solana|crypto|cryptocurrency|stablecoin|defi|blockchain)\b/i },
  { slug: "stock-market", pattern: /\b(s&p 500|nasdaq|dow jones|wall street|earnings|ipo|stock market|equities|bull market|bear market)\b/i },
  { slug: "economy-fed", pattern: /\b(federal reserve|the fed|inflation|interest rates|gdp|treasury|yields|recession|jobs report|cpi)\b/i },
  { slug: "geopolitics", pattern: /\b(geopolitics|sanctions|nato|diplomacy|ceasefire|summit|border|tariffs|trade war)\b/i },
  { slug: "us-politics", pattern: /\b(white house|capitol hill|congress|senate|house of representatives|scotus|supreme court|gop|democrats)\b/i },
  { slug: "climate-energy", pattern: /\b(climate|emissions|renewable|solar|wind power|nuclear energy|grid|carbon|sustainability)\b/i },
  { slug: "electric-vehicles", pattern: /\b(electric vehicle|electric vehicles|ev|evs|tesla|charging|battery|rivian|lucid|byd)\b/i },
  { slug: "space-science", pattern: /\b(nasa|spacex|rocket|orbit|mars|moon|lunar|astronomy|telescope|james webb|clinical trial|physics)\b/i },
  { slug: "gaming", pattern: /\b(video game|gaming|esports|playstation|xbox|nintendo|steam|dlc|patch notes|speedrun)\b/i },
  { slug: "media-culture", pattern: /\b(box office|streaming|netflix|disney|hollywood|film|movie|album|tv show|creator)\b/i },
];

export function extractCuratedTopicTags(title?: unknown, body?: unknown, maxTopics = 5): string[] {
  const haystack = `${String(title || "")} ${String(body || "")}`.trim();
  if (!haystack) return [];

  const found: string[] = [];
  for (const rule of CURATED_TOPIC_RULES) {
    if (rule.pattern.test(haystack)) {
      const norm = normalizeTagSlug(rule.slug);
      if (norm && !found.includes(norm)) {
        found.push(norm);
        if (found.length >= maxTopics) break;
      }
    }
  }
  return found;
}