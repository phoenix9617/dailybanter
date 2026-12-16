import { classifyPostVertical, fetchPublicPosts, postsToEntries, renderUrlSetXml, xmlResponse } from "@/lib/sitemap-xml";


export async function GET() {
  const posts = await fetchPublicPosts(25000);
  const financePosts = posts.filter((p) => classifyPostVertical(p) === "finance");
  const xml = renderUrlSetXml(postsToEntries(financePosts, "daily", 0.7));
  return xmlResponse(xml, 1800);
}