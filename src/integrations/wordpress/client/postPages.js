// WordPress exposes X-WP-TotalPages to the site through CORS. Keep explicit
// limits (e.g. a three-card row or a single article) to one request.
export async function fetchPostPages(url, {allPages = true} = {}) {
  const request = new URL(url);
  const posts = new Map();
  let pages = 1;
  for (let page = 1; page <= pages; page++) {
    if (page > 1) request.searchParams.set("page", String(page));
    const response = await fetch(request.href, {headers: {Accept: "application/json"}});
    if (!response.ok) throw new Error(`WordPress posts page ${page} failed: ${response.status}`);
    if (page === 1 && allPages) {
      const total = Number(response.headers.get("X-WP-TotalPages"));
      if (Number.isSafeInteger(total) && total > 1) pages = total;
    }
    for (const post of await response.json()) {
      // A new post can shift the boundary while the next page is in flight.
      const key = post.id ?? post.slug;
      if (!posts.has(key)) posts.set(key, post);
    }
  }
  return [...posts.values()];
}
