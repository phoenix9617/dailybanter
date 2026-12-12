export function slugifyTitle(title: string): string {
  const slug = String(title || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
  return slug || "post";
}

export function getPostPath(params: {
  id: string;
  boardSlug: string;
  title: string;
}): string {
  const safeBoard = encodeURIComponent((params.boardSlug || "general").toLowerCase());
  const safeId = encodeURIComponent(params.id);
  const safeSlug = encodeURIComponent(slugifyTitle(params.title));
  return `/r/${safeBoard}/comments/${safeId}/${safeSlug}`;
}