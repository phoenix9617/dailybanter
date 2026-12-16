import { renderSitemapIndexXml, xmlResponse } from "@/lib/sitemap-xml";


const CHILD_SITEMAPS = [
  "/sitemap-posts.xml",
  "/sitemap-news.xml",
  "/sitemap-sports.xml",
  "/sitemap-finance.xml",
  "/sitemap-communities.xml",
  "/sitemap-discussions.xml",
  "/sitemap-users.xml",
];

export async function GET() {
  const xml = renderSitemapIndexXml(CHILD_SITEMAPS);
  return xmlResponse(xml, 1800);
}