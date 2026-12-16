import { classifyPostVertical, fetchPublicPosts, postsToEntries, renderUrlSetXml, xmlResponse } from "@/lib/sitemap-xml";


export async function GET() {
  const posts = await fetchPublicPosts(25000);
  const sportsPosts = posts.filter((p) => classifyPostVertical(p) === "sports");
  const xml = renderUrlSetXml(postsToEntries(sportsPosts, "daily", 0.7));
  return xmlResponse(xml, 1800);
}