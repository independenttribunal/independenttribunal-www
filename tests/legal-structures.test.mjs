import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const json = async (path) => JSON.parse(await read(path));
const { structures } = await json("data/legal-structures/structures.json");
const { jurisdictions } = await json("data/legal-structures/jurisdictions.json");
const { topics } = await json("data/legal-structures/topics.json");
const slugs = ["", ...jurisdictions.map((j) => `${j.id}/`), ...topics.map((t) => `${t.id}/`)];
const pages = await Promise.all(slugs.map(async (slug) => ({ path: `/legal-structures/${slug}`, html: await read(`public/legal-structures/${slug}index.html`) })));

test("every structure has an anchored entry with its source on its jurisdiction page", async () => {
  for (const s of structures) {
    const { html } = pages.find((p) => p.path === `/legal-structures/${s.jurisdiction}/`);
    const entry = html.split(`<section class="ls-entry" id="${s.id}">`)[1]?.split("</section>")[0];
    assert.ok(entry, `${s.jurisdiction}#${s.id}`);
    assert.ok(entry.includes(`href="${s.source.replaceAll("&", "&amp;")}"`), `${s.id} links its source`);
  }
});

test("each page has one h1, no skipped heading levels, unique ids and a search-length title and description", () => {
  for (const { path, html } of pages) {
    const main = html.slice(html.indexOf('id="main-content"'), html.indexOf("</main>"));
    const levels = [...main.matchAll(/<h([1-6])\b/g)].map((m) => Number(m[1]));
    assert.equal(levels.filter((n) => n === 1).length, 1, path);
    levels.reduce((previous, level) => { assert.ok(level <= previous + 1, `${path}: h${previous} to h${level}`); return level; }, 0);
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(ids).size, ids.length, `${path} repeats an id`);
    assert.ok(html.match(/<title>([^<]+)</)[1].length <= 100, path);
    const description = html.match(/<meta name="description" content="([^"]+)"/)[1];
    assert.ok(description.length >= 70 && description.length <= 165, `${path}: ${description.length}`);
  }
});

test("links between legal structure pages reach a real page and anchor", () => {
  const byPath = new Map(pages.map((p) => [p.path, p.html]));
  for (const { path, html } of pages) for (const [, href] of html.matchAll(/href="((?:\/legal-structures\/[^"#]*)?(?:#[^"]*)?)"/g)) {
    if (href.endsWith(".md")) continue;
    const [target, anchor] = href.split("#");
    const page = byPath.get(target || path);
    assert.ok(page, `${path} links to ${href}`);
    if (anchor) assert.ok(page.includes(`id="${anchor}"`), `${path} links to ${href}`);
  }
});

test("the unchecked columns are disclosed and a form that does not exist is not counted", async () => {
  for (const { path, html } of pages) assert.match(html, /we have not yet checked line by line/, path);
  const bvi = pages.find((p) => p.path.endsWith("/british-virgin-islands/")).html;
  assert.match(bvi, /Foundation: does not exist/);
  assert.match(bvi, /<h1>[^<]*: 9 types compared<\/h1>/);
  const sitemap = await read("public/sitemap.xml");
  for (const { path } of pages) assert.ok(sitemap.includes(`independenttribunal.org${path}<`), path);
});

test("the hub lists every structure and Sark is covered", () => {
  const hub = pages[0].html;
  const list = hub.slice(hub.indexOf('id="all"'), hub.indexOf('id="what"'));
  for (const s of structures) assert.ok(list.includes(`<th scope="row"><a href="/legal-structures/${s.jurisdiction}/#${s.id}">`), `${s.jurisdiction}#${s.id}`);
  assert.equal(list.match(/<th scope="row">/g).length, structures.length);
  assert.match(pages.find((p) => p.path.endsWith("/sark/")).html, /Company: does not exist/);
});
