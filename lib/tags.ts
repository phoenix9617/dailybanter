export function normalizeTagSlug(raw: string): string {
  return decodeURIComponent(String(raw || ""))
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function parsePostTags(rawTags: string | null | undefined): string[] {
  if (!rawTags) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of String(rawTags).split(",")) {
    const slug = normalizeTagSlug(part);
    if (slug && !seen.has(slug)) {
      seen.add(slug);
      out.push(slug);
    }
  }
  return out;
}
