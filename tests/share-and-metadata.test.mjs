import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import test from "node:test";
import sharp from "sharp";

const dist = new URL("../dist/client/", import.meta.url);
const read = (path) => readFile(new URL(path, dist), "utf8");
const SITE = "https://independenttribunal.org";
const sitemap = await read("sitemap.xml");
const entries = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>(?:<lastmod>([^<]+)<\/lastmod>)?/g)].map(([, url, date]) => ({ path: url.slice(SITE.length), date }));
const fileFor = (path) => (path === "/" ? "index.html" : path.endsWith("/") ? `${path.slice(1)}index.html` : `${path.slice(1)}.html`);
// The home and about pages are only written as files by the GitHub Pages build.
// `npm test` renders them on a server instead, so there they are left out here.
const REACT = new Set(["/", "/about"]);
const pages = (await Promise.all(entries.map(async (entry) => {
  const html = await read(fileFor(entry.path)).catch((error) => { if (REACT.has(entry.path)) return null; throw error; });
  return { ...entry, html };
}))).filter((page) => page.html !== null);
const all = (html, re) => [...html.matchAll(re)].map((m) => m[1]);

test("the sitemap covers the site and never claims a future or missing date", () => {
  assert.ok(pages.length > 130);
  const today = new Date().toISOString().slice(0, 10);
  const dates = entries.map((e) => e.date).filter(Boolean);
  for (const date of dates) assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today, date);
  assert.ok(new Set(dates).size > 10, "dates come from the data, not from the build");
});

test("every page has one title, one canonical address and a description", () => {
  const seen = new Map();
  for (const { path, html } of pages) {
    const head = html.slice(0, html.indexOf("</head>"));
    assert.equal(all(head, /<title>([^<]+)<\/title>/g).length, 1, path);
    const canonical = all(html, /<link rel="canonical" href="([^"]+)"/g);
    assert.equal(canonical.length, 1, path);
    assert.equal(canonical[0].replace(/\/$/, ""), `${SITE}${path}`.replace(/\/$/, ""), path);
    const description = all(html, /<meta name="description" content="([^"]+)"/g);
    assert.equal(description.length, 1, path);
    assert.ok(!seen.has(description[0]), `${path} has the same description as ${seen.get(description[0])}`);
    seen.set(description[0], path);
  }
});

test("every page has a JPEG share preview that exists and is wide enough", async () => {
  await Promise.all(pages.map(async ({ path, html }) => {
    const images = all(html, /<meta property="og:image" content="([^"]+)"/g);
    assert.equal(images.length, 1, path);
    assert.ok(images[0].startsWith(`${SITE}/`) && images[0].endsWith(".jpg"), `${path}: ${images[0]}`);
    const meta = await sharp(await readFile(new URL(images[0].slice(SITE.length + 1), dist))).metadata();
    assert.equal(meta.format, "jpeg", path);
    assert.ok(meta.width >= 1200 && meta.width / meta.height > 1.6, `${path}: ${meta.width}x${meta.height}`);
    assert.match(html, /<meta name="twitter:card" content="summary_large_image"/, path);
    assert.ok(all(html, /<meta property="og:image:alt" content="([^"]+)"/g)[0], path);
  }));
});

test("structured data parses and names the publisher", () => {
  for (const { path, html } of pages) {
    if (path === "/about") continue;
    const blocks = all(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g);
    assert.equal(blocks.length, 1, path);
    const graph = JSON.parse(blocks[0])["@graph"];
    assert.ok(graph.some((x) => x["@type"] === "Organization" && x.name === "Independent Tribunal"), path);
  }
});

test("each linked Markdown copy exists and points back to its page", async () => {
  let copies = 0;
  await Promise.all(pages.map(async ({ path, html }) => {
    for (const href of all(html, /<link rel="alternate" type="text\/markdown" href="([^"]+)"/g)) {
      assert.ok((await stat(new URL(href.slice(1), dist))).size > 200, href);
      if (!href.endsWith("/index.md")) continue;
      copies++;
      assert.ok((await read(href.slice(1))).includes(`Canonical page: ${SITE}${path}\n`), path);
    }
  }));
  assert.ok(copies > 100);
});

test("the footer of every page says what we are building", () => {
  for (const { path, html } of pages) assert.match(html, /<a href="\/new-system\/">We are not complicit in the old system\. We are building the new one\.<\/a>/, path);
});
