import { classifyPostVertical, fetchPublicPosts, postsToEntries, renderUrlSetXml, xmlResponse } from "@/lib/sitemap-xml";


export async function GET() {
  const posts = await fetchPublicPosts(25000);
  const newsPosts = posts.filter((p) => classifyPostVertical(p) === "news");
  const xml = renderUrlSetXml(postsToEntries(newsPosts, "hourly", 0.8));
  return xmlResponse(xml, 900);
}