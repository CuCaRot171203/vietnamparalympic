type DatedPost = {
  id: string;
  createdAt: string;
  publishedAt?: string | null;
};

type NewsPage<T> = { data: T[]; meta: { total: number } };

// The upstream API paginates newest first. Read all matching articles before
// sorting, so older articles cannot be hidden on a later upstream page.
export async function readOldestNews<T extends DatedPost>(
  filters: URLSearchParams,
  readPage: (params: URLSearchParams) => Promise<NewsPage<T>>
): Promise<NewsPage<T>> {
  const batchSize = 100;
  const visibleLimit = Number(filters.get("limit")) || 6;
  const articles = new Map<string, T>();
  let total = 0;
  for (let page = 1; ; page++) {
    const params = new URLSearchParams(filters);
    params.set("page", String(page));
    params.set("limit", String(batchSize));
    params.delete("sort");
    const result = await readPage(params);
    total = result.meta.total;
    for (const post of result.data) articles.set(post.id, post);
    if (page * batchSize >= total || result.data.length === 0) break;
  }
  const date = (post: T) => Date.parse(post.publishedAt || post.createdAt);
  const ordered = [...articles.values()].sort(
    (a, b) =>
      date(a) - date(b) ||
      Date.parse(a.createdAt) - Date.parse(b.createdAt) ||
      a.id.localeCompare(b.id)
  );
  return { data: ordered.slice(0, visibleLimit), meta: { total } };
}
