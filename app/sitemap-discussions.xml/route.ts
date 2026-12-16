import { classifyPostVertical, fetchPublicPosts, postsToEntries, renderUrlSetXml, xmlResponse } from "@/lib/sitemap-xml";


export async function GET() {
  const posts = await fetchPublicPosts(25000);
  const discussionPosts = posts.filter((p) => classifyPostVertical(p) === "discussions");
  const xml = renderUrlSetXml(postsToEntries(discussionPosts, "daily", 0.7));
  return xmlResponse(xml, 1800);
}