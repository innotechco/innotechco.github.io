import assert from "node:assert/strict";
import test from "node:test";
import {fetchPostPages} from "../src/integrations/wordpress/client/postPages.js";

const url = new URL("https://example.test/wp-json/wp/v2/posts?lang=ar&per_page=50&_embed=1");

test("archive reads every WordPress page in order and deduplicates overlaps", async (t) => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (href) => {
    const params = new URL(href).searchParams;
    for (const [key, value] of url.searchParams) assert.equal(params.get(key), value);
    const page = Number(params.get("page") ?? 1);
    calls.push(page);
    const ids = [[5, 4], [4, 3], [2, 1]][page - 1];
    return Response.json(ids.map((id) => ({id})), {headers: {"X-WP-TotalPages": "3"}});
  });
  const result = await fetchPostPages(url);
  assert.deepEqual(calls, [1, 2, 3]);
  assert.deepEqual(result.map((x) => x.id), [5, 4, 3, 2, 1]);
  assert.equal(url.searchParams.has("page"), false);
});

test("limited feeds request just the first page", async (t) => {
  const request = t.mock.method(globalThis, "fetch", async () =>
    Response.json([{slug: "one"}], {headers: {"X-WP-TotalPages": "8"}}));
  await fetchPostPages(url, {allPages: false});
  assert.equal(request.mock.callCount(), 1);
});

test("failed subsequent pages do not become a successful partial archive", async (t) => {
  t.mock.method(globalThis, "fetch", async (href) =>
    new URL(href).searchParams.has("page")
      ? new Response("", {status: 503})
      : Response.json([{id: 1}], {headers: {"X-WP-TotalPages": "2"}}));
  await assert.rejects(fetchPostPages(url), /page 2 failed: 503/);
});
