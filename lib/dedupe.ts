import { prisma } from "@/lib/prisma";

const TRACKING_PARAMS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "oc",
  "ref",
  "source",
  "fbclid",
  "gclid",
  "mc_cid",
  "mc_eid",
]);

export function normalizeUrl(raw?: string | null): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw.trim());
    u.hash = "";
    u.hostname = u.hostname.replace(/^www\./i, "").toLowerCase();
    for (const key of Array.from(u.searchParams.keys())) {
      if (TRACKING_PARAMS.has(key.toLowerCase()) || key.toLowerCase().startsWith("utm_")) {
        u.searchParams.delete(key);
      }
    }
    const cleanPath = u.pathname.replace(/\/+$/, "") || "/";
    u.pathname = cleanPath;
    return `${u.hostname}${u.pathname}${u.search}`;
  } catch {
    return raw.trim().toLowerCase();
  }
}

export function normalizeTitle(raw?: string | null): string {
  if (!raw) return "";
  return raw
    .toLowerCase()
    .replace(/\s+[-|–—]\s+[^-|–—]{2,40}$/, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenSet(normTitle: string): Set<string> {
  return new Set(
    normTitle
      .split(" ")
      .filter((w) => w.length > 2 && !["the", "and", "for", "with", "from", "that", "this"].includes(w))
  );
}

function isNearDuplicateTitle(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  const setA = tokenSet(a);
  const setB = tokenSet(b);
  if (setA.size < 4 || setB.size < 4) return false;

  let overlap = 0;
  for (const w of setA) {
    if (setB.has(w)) overlap += 1;
  }
  const minSize = Math.min(setA.size, setB.size);
  return overlap / minSize >= 0.8;
}

export async function createDedupeIndex(lookbackCount = 800) {
  const recentPosts = await prisma.post.findMany({
    orderBy: { createdAt: "desc" },
    take: lookbackCount,
    select: { title: true, url: true },
  });

  const seenUrls = new Set<string>();
  const seenTitles: string[] = [];

  for (const p of recentPosts) {
    const nu = normalizeUrl(p.url);
    if (nu) seenUrls.add(nu);
    const nt = normalizeTitle(p.title);
    if (nt) seenTitles.push(nt);
  }

  return {
    isDuplicate(candidate: { title: string; url?: string | null }): boolean {
      const nu = normalizeUrl(candidate.url);
      if (nu && seenUrls.has(nu)) return true;

      const nt = normalizeTitle(candidate.title);
      if (!nt) return true;
      for (const existingTitle of seenTitles) {
        if (isNearDuplicateTitle(nt, existingTitle)) return true;
      }
      return false;
    },
    markSeen(candidate: { title: string; url?: string | null }) {
      const nu = normalizeUrl(candidate.url);
      if (nu) seenUrls.add(nu);
      const nt = normalizeTitle(candidate.title);
      if (nt) seenTitles.push(nt);
    },
  };
}
