export interface FreeFeedItem {
  title: string;
  body: string;
  url: string;
  imageUrl: string | null;
  tags: string;
  boardSlug: string;
}

const FETCH_TIMEOUT_MS = 8000;

async function fetchJsonWithTimeout<T>(url: string, init?: RequestInit): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        "User-Agent": "DailyBanterBot/1.0 (+https://dailybanter.site)",
        Accept: "application/json",
        ...(init?.headers || {}),
      },
    });
    if (!res.ok) return null;
    const text = await res.text();
    try {
      return JSON.parse(text) as T;
    } catch {
      return null;
    }
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function cleanText(input: string | null | undefined, maxLen = 400): string {
  return String(input || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

// 1. GDELT (International news & events)
export async function fetchGdeltItems(limit = 12): Promise<FreeFeedItem[]> {
  const query = encodeURIComponent("(technology OR business OR science OR policy) sourcelang:eng");
  const url = `https://api.gdeltproject.org/api/v2/doc/doc?query=${query}&mode=ArtList&maxrecords=${limit}&format=json`;
  const data = await fetchJsonWithTimeout<{
    articles?: Array<{
      title?: string;
      url?: string;
      domain?: string;
      seendate?: string;
      socialimage?: string;
    }>;
  }>(url);

  const articles = Array.isArray(data?.articles) ? data.articles : [];
  const out: FreeFeedItem[] = [];
  for (const a of articles) {
    const title = cleanText(a.title, 240);
    const link = String(a.url || "").trim();
    if (!title || !/^https?:\/\//i.test(link)) continue;
    const domain = cleanText(a.domain, 80) || "GDELT";
    out.push({
      title,
      body: `Source: ${domain}${a.seendate ? ` · ${cleanText(a.seendate, 40)}` : ""}`,
      url: link,
      imageUrl: a.socialimage && /^https?:\/\//i.test(a.socialimage) ? a.socialimage : null,
      tags: "gdelt,world-news",
      boardSlug: "news",
    });
  }
  return out;
}

// 2. Hacker News (Tech stories & discussions)
export async function fetchHackerNewsItems(limit = 12): Promise<FreeFeedItem[]> {
  const ids = await fetchJsonWithTimeout<number[]>(
    "https://hacker-news.firebaseio.com/v0/topstories.json"
  );
  if (!Array.isArray(ids) || ids.length === 0) return [];

  const sliceIds = ids.slice(0, Math.min(limit * 2, 24));
  const items = await Promise.all(
    sliceIds.map((id) =>
      fetchJsonWithTimeout<{
        id: number;
        title?: string;
        url?: string;
        score?: number;
        descendants?: number;
        by?: string;
      }>(`https://hacker-news.firebaseio.com/v0/item/${id}.json`)
    )
  );

  const out: FreeFeedItem[] = [];
  for (const item of items) {
    if (!item || !item.title) continue;
    const title = cleanText(item.title, 240);
    const link =
      item.url && /^https?:\/\//i.test(item.url)
        ? item.url.trim()
        : `https://news.ycombinator.com/item?id=${item.id}`;
    const score = typeof item.score === "number" ? item.score : 0;
    const comments = typeof item.descendants === "number" ? item.descendants : 0;
    out.push({
      title,
      body: `Hacker News · ${score} points · ${comments} comments · Discussion: https://news.ycombinator.com/item?id=${item.id}`,
      url: link,
      imageUrl: null,
      tags: "hacker-news,tech",
      boardSlug: "tech",
    });
    if (out.length >= limit) break;
  }
  return out;
}

// 3. GitHub (Public repositories & releases)
export async function fetchGitHubTrendingRepos(limit = 10): Promise<FreeFeedItem[]> {
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const url = `https://api.github.com/search/repositories?q=created:>=${since}&sort=stars&order=desc&per_page=${limit}`;
  const data = await fetchJsonWithTimeout<{
    items?: Array<{
      full_name?: string;
      html_url?: string;
      description?: string;
      stargazers_count?: number;
      language?: string | null;
    }>;
  }>(url, {
    headers: { Accept: "application/vnd.github+json" },
  });

  const repos = Array.isArray(data?.items) ? data.items : [];
  const out: FreeFeedItem[] = [];
  for (const r of repos) {
    if (!r.full_name || !r.html_url) continue;
    const desc = cleanText(r.description, 260) || "Newly created public repository";
    const stars = typeof r.stargazers_count === "number" ? r.stargazers_count : 0;
    const lang = r.language ? ` · ${r.language}` : "";
    out.push({
      title: cleanText(`${r.full_name}: ${desc}`, 240),
      body: `GitHub Repository (${r.full_name})${lang} · ${stars} stars`,
      url: r.html_url,
      imageUrl: null,
      tags: "github,open-source,dev",
      boardSlug: "tech",
    });
  }
  return out;
}

// 4. NVD (Cybersecurity vulnerability information)
export async function fetchNvdRecentCves(limit = 8): Promise<FreeFeedItem[]> {
  const url = `https://services.nvd.nist.gov/rest/json/cves/2.0?resultsPerPage=${limit}`;
  const data = await fetchJsonWithTimeout<{
    vulnerabilities?: Array<{
      cve?: {
        id?: string;
        descriptions?: Array<{ lang?: string; value?: string }>;
      };
    }>;
  }>(url);

  const vulns = Array.isArray(data?.vulnerabilities) ? data.vulnerabilities : [];
  const out: FreeFeedItem[] = [];
  for (const v of vulns) {
    const cveId = v.cve?.id;
    if (!cveId) continue;
    const enDesc =
      v.cve?.descriptions?.find((d) => d.lang === "en")?.value ||
      v.cve?.descriptions?.[0]?.value ||
      "Vulnerability advisory published on NVD.";
    out.push({
      title: cleanText(`${cveId}: ${enDesc}`, 240),
      body: `NVD CVE Advisory (${cveId}) — ${cleanText(enDesc, 500)}`,
      url: `https://nvd.nist.gov/vuln/detail/${encodeURIComponent(cveId)}`,
      imageUrl: null,
      tags: "nvd,cve,security",
      boardSlug: "tech",
    });
  }
  return out;
}

// 5. Steam (Public gaming data via SteamSpy)
export async function fetchSteamTopGames(limit = 8): Promise<FreeFeedItem[]> {
  const data = await fetchJsonWithTimeout<
    Record<
      string,
      {
        appid?: number;
        name?: string;
        developer?: string;
        positive?: number;
        negative?: number;
        owners?: string;
      }
    >
  >("https://steamspy.com/api.php?request=top100in2weeks");

  if (!data || typeof data !== "object") return [];
  const entries = Object.values(data)
    .filter((g) => g && g.appid && g.name)
    .slice(0, limit);

  return entries.map((g) => {
    const dev = cleanText(g.developer, 100);
    const owners = cleanText(g.owners, 40);
    const pos = typeof g.positive === "number" ? g.positive : 0;
    const neg = typeof g.negative === "number" ? g.negative : 0;
    return {
      title: cleanText(`${g.name} — Trending on Steam (2-Week Activity)`, 240),
      body: `SteamSpy 2-week activity${dev ? ` · Dev: ${dev}` : ""}${owners ? ` · Est. owners: ${owners}` : ""} · ${pos} positive / ${neg} negative reviews`,
      url: `https://store.steampowered.com/app/${g.appid}/`,
      imageUrl: `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${g.appid}/header.jpg`,
      tags: "steam,gaming",
      boardSlug: "gaming",
    };
  });
}

// 6. NHTSA (Automotive information and recalls)
export async function fetchNhtsaRecalls(
  make = "Toyota",
  model = "Camry",
  modelYear = "2024",
  limit = 8
): Promise<FreeFeedItem[]> {
  const url = `https://api.nhtsa.gov/recalls/recallsByVehicle?make=${encodeURIComponent(
    make
  )}&model=${encodeURIComponent(model)}&modelYear=${encodeURIComponent(modelYear)}`;
  const data = await fetchJsonWithTimeout<{
    results?: Array<{
      NHTSACampaignNumber?: string;
      Component?: string;
      Summary?: string;
      ModelYear?: string | number;
      Make?: string;
      Model?: string;
    }>;
  }>(url);

  const results = Array.isArray(data?.results) ? data.results.slice(0, limit) : [];
  const out: FreeFeedItem[] = [];
  for (const r of results) {
    const camp = cleanText(r.NHTSACampaignNumber, 40) || "NHTSA-RECALL";
    const comp = cleanText(r.Component, 120) || "Vehicle Component";
    const summary = cleanText(r.Summary, 450);
    out.push({
      title: cleanText(`NHTSA Recall (${camp}): ${r.ModelYear || modelYear} ${r.Make || make} ${r.Model || model} — ${comp}`, 240),
      body: summary || `NHTSA recall campaign ${camp} affecting ${comp}.`,
      url: `https://www.nhtsa.gov/recalls?nhtsaId=${encodeURIComponent(camp)}`,
      imageUrl: null,
      tags: "nhtsa,recalls,automotive",
      boardSlug: "news",
    });
  }
  return out;
}

// 7. PubMed (Research publications via NCBI E-utilities)
export async function fetchPubMedArticles(
  query = "artificial intelligence OR clinical trial",
  limit = 8
): Promise<FreeFeedItem[]> {
  const searchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&term=${encodeURIComponent(
    query
  )}&retmax=${limit}&sort=date&retmode=json&tool=dailybanter`;
  const searchData = await fetchJsonWithTimeout<{
    esearchresult?: { idlist?: string[] };
  }>(searchUrl);

  const pmids = searchData?.esearchresult?.idlist;
  if (!Array.isArray(pmids) || pmids.length === 0) return [];

  const summaryUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&id=${pmids.join(
    ","
  )}&retmode=json&tool=dailybanter`;
  const summaryData = await fetchJsonWithTimeout<{
    result?: Record<
      string,
      {
        title?: string;
        source?: string;
        pubdate?: string;
        authors?: Array<{ name?: string }>;
      }
    >;
  }>(summaryUrl);

  if (!summaryData?.result) return [];
  const out: FreeFeedItem[] = [];
  for (const pmid of pmids) {
    const rec = summaryData.result[pmid];
    if (!rec || !rec.title) continue;
    const title = cleanText(rec.title.replace(/\.$/, ""), 240);
    const journal = cleanText(rec.source, 100);
    const pubdate = cleanText(rec.pubdate, 40);
    const leadAuthor = rec.authors?.[0]?.name ? cleanText(rec.authors[0].name, 80) : "";
    out.push({
      title,
      body: `PubMed (PMID ${pmid})${journal ? ` · ${journal}` : ""}${pubdate ? ` · ${pubdate}` : ""}${leadAuthor ? ` · Lead: ${leadAuthor}` : ""}`,
      url: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
      imageUrl: null,
      tags: "pubmed,research,science",
      boardSlug: "news",
    });
  }
  return out;
}

export async function fetchAllFreeFeedItems(): Promise<FreeFeedItem[]> {
  const results = await Promise.allSettled([
    fetchGdeltItems(25),
    fetchHackerNewsItems(25),
    fetchGitHubTrendingRepos(12),
    fetchNvdRecentCves(15),
    fetchSteamTopGames(10),
    fetchNhtsaRecalls("Toyota", "Camry", "2024", 8),
    fetchPubMedArticles("artificial intelligence OR medicine", 15),
  ]);

  const combined: FreeFeedItem[] = [];
  for (const r of results) {
    if (r.status === "fulfilled" && Array.isArray(r.value)) {
      combined.push(...r.value);
    }
  }
  return combined;
}
