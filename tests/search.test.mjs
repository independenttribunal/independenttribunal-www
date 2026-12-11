import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { renderSiteHeader, renderSiteFooter } from "../shared/site-shell.mjs";
import { recordsFor } from "../scripts/search-index.mjs";

const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const navigation = JSON.parse(await read("data/navigation.json"));
const site = JSON.parse(await read("data/site.json"));

test("every page has the search button and loads the search script", () => {
  assert.match(renderSiteHeader({ navigation }), /<button class="global-search" type="button" aria-label="Search the site" aria-haspopup="dialog"[^>]* hidden>/);
  assert.match(renderSiteFooter({ navigation, site }), /<script src="\/search\.js" defer><\/script>/);
});

test("search runs in the browser against our own index, with no third parties", async () => {
  const js = await read("public/search.js");
  assert.match(js, /fetch\(INDEX_URL\)/);
  assert.match(js, /const INDEX_URL = "\/search-index\.json"/);
  assert.doesNotMatch(js, /https?:\/\//);
  assert.doesNotMatch(js, /innerHTML\s*=\s*(?!`)\S/); // results are built from text nodes only
  assert.match(await read("public/site-shell.css"), /\.ss-dialog/);
});

test("the index has one record per anchored block, linked to its anchor", () => {
  const html = `<title>Example | Independent Tribunal</title><main id="main-content"><h1>Example</h1><p>Intro text about the page.</p>
    <section id="vote"><h2>The vote</h2><p>Ayes 385, Noes 26 (Division 252). A longer paragraph so this block stands on its own.</p></section>
    <nav>skip me</nav><script>skip()</script></main><div class="global-footer-surface">footer</div>`;
  const records = recordsFor(html, "/research/example/");
  assert.equal(records[0].p, "Example");
  const vote = records.find((r) => r.u === "/research/example/#vote");
  assert.ok(vote);
  assert.equal(vote.h, "The vote");
  assert.match(vote.t, /Division 252/);
  assert.doesNotMatch(JSON.stringify(records), /skip me|skip\(\)|footer/);
});

test("the built index covers the site, including the stitch-up page", async () => {
  const { records } = JSON.parse(await read("dist/client/search-index.json"));
  assert.ok(records.length > 1000);
  assert.ok(new Set(records.map((r) => r.u.split("#")[0])).size > 50);
  assert.ok(records.some((r) => r.u === "/research/palestine-action-stitch-up/#division" && /Division 252/.test(r.t)));
});

test("phone search is a visible labelled button and opens a full-screen sheet with a Close button", async () => {
  const css = await read("public/site-shell.css");
  const phone = css.slice(css.indexOf("/* Phone header:"));
  assert.ok(phone.length > 0);
  // The mobile search trigger shows its "Search" label on a solid background, at least 44px tall.
  assert.match(phone, /\.global-header \.global-search \{[^}]*min-height:44px;[^}]*background:var\(--it-ink\); color:#fff;/);
  assert.match(phone, /\.global-header \.global-search span \{ display:inline; \}/);
  // The dialog fills the visible viewport: no side margins, no offset from the top, no width shortfall.
  assert.match(phone, /\.ss-dialog \{ position:fixed; inset:0;[^}]*width:100%; max-width:100%;[^}]*margin:0;/);
  assert.match(phone, /\.ss-dialog \{ height:var\(--ss-vvh,100dvh\)/);
  assert.match(phone, /env\(safe-area-inset-top,0px\)/);
  // 17px input text: iOS Safari does not auto-zoom into inputs of 16px or more.
  const size = Number(phone.match(/\.ss-input \{[^}]*font-size:(\d+)px/)?.[1]);
  assert.ok(size >= 16, `input font-size ${size}`);
  assert.match(phone, /\.ss-close \{ min-width:44px; min-height:48px;/);
  assert.match(phone, /\.ss-results \{[^}]*overscroll-behavior:contain;/);

  const js = await read("public/search.js");
  assert.match(js, /class="ss-close-label" aria-hidden="true"><svg[^>]*>.*<\/svg>Close<\/span>/);
  assert.match(js, /visualViewport/);
  assert.match(js, /dialog\.addEventListener\("close", unlock\)/);
});
