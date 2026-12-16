import { classifyPostVertical, fetchPublicPosts, postsToEntries, renderUrlSetXml, xmlResponse } from "@/lib/sitemap-xml";


export async function GET() {
  const posts = await fetchPublicPosts(25000);
  const standardPosts = posts.filter((p) => classifyPostVertical(p) === "post");
  const xml = renderUrlSetXml(postsToEntries(standardPosts, "weekly", 0.7));
  return xmlResponse(xml, 1800);
}