import { GoogleGenAI, Type, type Schema } from "@google/genai";
import { prisma } from "@/lib/prisma";

export interface SeoEnrichmentResult {
  seoTitle: string;
  seoDescription: string;
  seoSummary: string;
  seoBackground: string;
  seoKeywords: string[];
}

const SEO_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    seoTitle: {
      type: Type.STRING,
      description: "Clear, non-clickbait SEO title (50-65 chars) distinct from raw feed headline.",
    },
    seoDescription: {
      type: Type.STRING,
      description: "Compelling meta description (140-160 chars) summarizing why the story matters.",
    },
    seoSummary: {
      type: Type.STRING,
      description: "Original 2-4 sentence summary written in plain, objective English without copying source text verbatim.",
    },
    seoBackground: {
      type: Type.STRING,
      description: "Brief context or background ONLY when directly supported by the provided title, body, or source domain; otherwise empty string.",
    },
    seoKeywords: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "4 to 8 lowercase topic keywords or tags relevant to the post.",
    },
  },
  required: ["seoTitle", "seoDescription", "seoSummary", "seoBackground", "seoKeywords"],
};

function sanitizeKeywords(raw: unknown, fallbackTags: string): string[] {
  const list = Array.isArray(raw)
    ? raw.map((v) => String(v || "").trim().toLowerCase().replace(/^#+/, ""))
    : [];
  const fallback = String(fallbackTags || "")
    .split(",")
    .map((t) => t.trim().toLowerCase().replace(/^#+/, ""))
    .filter(Boolean);

  const merged = [...list, ...fallback]
    .map((k) => k.replace(/[^a-z0-9\s-]/g, "").trim())
    .filter((k) => k.length >= 2 && k.length <= 32);

  return Array.from(new Set(merged)).slice(0, 8);
}

function buildFallbackEnrichment(post: {
  title: string;
  body: string;
  tags: string;
  boardName: string;
}): SeoEnrichmentResult {
  const cleanBody = String(post.body || "").replace(/\s+/g, " ").trim();
  const baseSentence = cleanBody || `${post.title} â€” community coverage on Daily Banter (${post.boardName}).`;
  const seoTitle = post.title.length > 65 ? `${post.title.slice(0, 62).trim()}...` : post.title;
  const descSource = `${baseSentence}`;
  const seoDescription =
    descSource.length > 160 ? `${descSource.slice(0, 157).trim()}...` : descSource;

  return {
    seoTitle,
    seoDescription,
    seoSummary: baseSentence.slice(0, 500),
    seoBackground: "",
    seoKeywords: sanitizeKeywords([], post.tags),
  };
}

export async function generateSeoEnrichment(input: {
  title: string;
  body: string;
  url?: string | null;
  tags: string;
  boardName: string;
  boardSlug: string;
}): Promise<SeoEnrichmentResult> {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    console.warn('[seo-enrichment] Gemini failed or key missing, using fallback:', err);
    return buildFallbackEnrichment(input);
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const prompt = [
      "You are an editorial SEO specialist for Daily Banter, a news, sports, finance, and community discussion platform.",
      "Generate original search metadata and concise editorial summaries strictly grounded in the provided item.",
      "Do NOT invent facts, statistics, quotes, or background details not supported by the source text.",
      "If background context is not supported by the source text, set seoBackground to an empty string \"\".",
      "",
      `Board: ${input.boardName} (${input.boardSlug})`,
      `Existing Tags: ${input.tags}`,
      `Source URL: ${input.url || "none"}`,
      `Headline: ${input.title}`,
      `Source Excerpt / Body: ${input.body.slice(0, 2500)}`,
    ].join("\n");

    const response = await ai.models.generateContent({
      model: process.env.GEMINI_SEO_MODEL || "gemini-3.5-flash-lite",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: SEO_RESPONSE_SCHEMA,
      },
    });

    const rawText = response.text || "";
    const parsed = JSON.parse(rawText) as Partial<SeoEnrichmentResult>;
    const fallback = buildFallbackEnrichment(input);

    const seoTitle = String(parsed.seoTitle || "").trim().slice(0, 90) || fallback.seoTitle;
    const seoDescription = String(parsed.seoDescription || "").trim().slice(0, 170) || fallback.seoDescription;
    const seoSummary = String(parsed.seoSummary || "").trim().slice(0, 900) || fallback.seoSummary;
    const seoBackground = String(parsed.seoBackground || "").trim().slice(0, 900);
    const seoKeywords = sanitizeKeywords(parsed.seoKeywords, input.tags);

    return {
      seoTitle,
      seoDescription,
      seoSummary,
      seoBackground,
      seoKeywords: seoKeywords.length > 0 ? seoKeywords : fallback.seoKeywords,
    };
  } catch (err) {
    console.error("generateSeoEnrichment error:", err);
    console.warn('[seo-enrichment] Gemini failed or key missing, using fallback:', err);
    return buildFallbackEnrichment(input);
  }
}

export async function enrichPostById(postId: string, force = false): Promise<boolean> {
  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: {
      id: true,
      title: true,
      body: true,
      url: true,
      tags: true,
      isSpam: true,
      seoEnrichedAt: true,
      board: { select: { name: true, slug: true } },
    },
  });

  if (!post || post.isSpam) return false;
  if (post.seoEnrichedAt && !force) return false;

  const enriched = await generateSeoEnrichment({
    title: post.title,
    body: post.body,
    url: post.url,
    tags: post.tags,
    boardName: post.board.name,
    boardSlug: post.board.slug,
  });

  const mergedTags = Array.from(
    new Set([
      ...String(post.tags || "")
        .split(",")
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean),
      ...enriched.seoKeywords,
    ])
  )
    .slice(0, 10)
    .join(",");

  await prisma.post.update({
    where: { id: post.id },
    data: {
      seoTitle: enriched.seoTitle,
      seoDescription: enriched.seoDescription,
      seoSummary: enriched.seoSummary,
      seoBackground: enriched.seoBackground || null,
      seoKeywords: enriched.seoKeywords.join(", "),
      tags: mergedTags || post.tags,
      seoEnrichedAt: new Date(),
    },
  });

  return true;
}

export async function enrichPendingPostsBatch(limit = 15, force = false): Promise<{
  processed: number;
  enriched: number;
}> {
  const candidates = await prisma.post.findMany({
    where: {
      isSpam: false,
      ...(force ? {} : { seoEnrichedAt: null }),
    },
    select: { id: true },
    orderBy: { createdAt: "desc" },
    take: Math.max(1, Math.min(limit, 50)),
  });

  let enrichedCount = 0;
  for (const item of candidates) {
    const ok = await enrichPostById(item.id, force);
    if (ok) enrichedCount += 1;
  }

  return { processed: candidates.length, enriched: enrichedCount };
}