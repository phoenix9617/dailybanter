import { NextRequest, NextResponse } from "next/server";

function isBlockedHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (
    h === "localhost" ||
    h === "0.0.0.0" ||
    h === "::1" ||
    h.endsWith(".local") ||
    h.endsWith(".internal")
  ) {
    return true;
  }
  if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h)) {
    return true;
  }
  const m172 = h.match(/^172\.(\d+)\./);
  if (m172 && Number(m172[1]) >= 16 && Number(m172[1]) <= 31) {
    return true;
  }
  return false;
}

function decodeEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#x27;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .trim();
}

function extractMeta(html: string, keys: string[]): string {
  for (const key of keys) {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const r1 = new RegExp(
      `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]*content=["']([^"']*)["'][^>]*>`,
      "i"
    );
    const r2 = new RegExp(
      `<meta[^>]+content=["']([^"']*)["'][^>]*content_type?[^>]*>`,
      "i"
    );
    const r3 = new RegExp(
      `<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${escaped}["'][^>]*>`,
      "i"
    );
    const match = html.match(r1) || html.match(r3);
    if (match && match[1]) {
      return decodeEntities(match[1]);
    }
    void r2;
  }
  return "";
}

function extractTitle(html: string): string {
  const og = extractMeta(html, ["og:title", "twitter:title"]);
  if (og) return og;
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return match && match[1] ? decodeEntities(match[1].replace(/\s+/g, " ")) : "";
}

export async function GET(req: NextRequest) {
  const rawUrl = req.nextUrl.searchParams.get("url")?.trim() || "";
  if (!rawUrl) {
    return NextResponse.json({ error: "Missing url" }, { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return NextResponse.json({ error: "Invalid url" }, { status: 400 });
  }

  if (!["http:", "https:"].includes(parsed.protocol) || isBlockedHost(parsed.hostname)) {
    return NextResponse.json({ error: "Unsupported host" }, { status: 400 });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);

  try {
    const res = await fetch(parsed.toString(), {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; DailyBanterBot/1.0; +https://dailybanter.local)",
        Accept: "text/html,application/xhtml+xml",
      },
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `Upstream returned ${res.status}` },
        { status: 502 }
      );
    }

    const html = (await res.text()).slice(0, 350_000);
    const title = extractTitle(html);
    const description = extractMeta(html, [
      "og:description",
      "twitter:description",
      "description",
    ]);
    const siteName =
      extractMeta(html, ["og:site_name"]) ||
      parsed.hostname.replace(/^www\./, "");
    const rawImage = extractMeta(html, ["og:image", "twitter:image"]);

    let imageUrl = "";
    if (rawImage) {
      try {
        imageUrl = new URL(rawImage, parsed.toString()).toString();
      } catch {
        imageUrl = "";
      }
    }

    return NextResponse.json({
      url: parsed.toString(),
      title,
      description,
      source: siteName,
      imageUrl,
    });
  } catch {
    return NextResponse.json(
      { error: "Could not unfurl link" },
      { status: 502 }
    );
  } finally {
    clearTimeout(timer);
  }
}
