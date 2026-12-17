import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const dist = join(import.meta.dirname, "..", "public");

const PEER_SLUGS = [
  "michelle-mone",
  "ian-botham",
  "charlotte-owen",
  "jo-johnson",
  "michael-spencer",
  "anthony-bamford",
  "conrad-black",
  "jeffrey-archer",
];

const EXISTING_LORDS_SLUGS = [
  "house-of-lords-appointments-commission",
  "cash-for-honours-inquiry",
  "peter-cruddas",
  "evgeny-lebedev-peerage-and-media-ownership",
  "tom-watson",
];

test("House of Lords category page renders with all institutional and peer chapters", async () => {
  const html = await readFile(join(dist, "house-of-lords", "index.html"), "utf8");
  assert.match(html, /House of Lords/);
  assert.match(html, /This page draws only on publicly available sources and media reporting\./);
  for (const slug of [...EXISTING_LORDS_SLUGS, ...PEER_SLUGS]) {
    assert.ok(html.includes(`/research/${slug}/`), `category missing link to /research/${slug}/`);
  }
});

for (const slug of PEER_SLUGS) {
  test(`Peer biography /research/${slug}/ renders with disclaimer, sources, and Lords category link`, async () => {
    const html = await readFile(join(dist, "research", slug, "index.html"), "utf8");
    assert.match(html, /This page draws only on publicly available sources and media reporting\./);
    assert.match(html, /href="\/house-of-lords\/"/);
    assert.match(html, /id="sources"/);
    assert.doesNotMatch(html, /Independent Tribunal view/i);
  });
}
