import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";
import { renderSiteHeader, renderSiteFooter } from "../shared/site-shell.mjs";

const navigation = JSON.parse(await readFile(new URL("../data/navigation.json", import.meta.url), "utf8"));
const site = JSON.parse(await readFile(new URL("../data/site.json", import.meta.url), "utf8"));

async function render(path = "/") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request(`http://localhost${path}`, { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

test("server-renders the information hub homepage", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>Independent Tribunal — The law, shown openly<\/title>/i);
  assert.match(html, /shown openly/);
  assert.match(html, /href="\/research\/"/);
  assert.match(html, /href="\/research\/barclays5\/"/);
  assert.match(html, /href="\/research\/roger-hallam\/"/);
  assert.match(html, /href="\/research\/rajiv-menon-kc\/"/);
  assert.match(html, /Rajiv Menon KC/);
  assert.match(html, /href="\/research\/hamas-deproscription\/"/);
  assert.match(html, /Hamas deproscription/);
  assert.match(html, /Fight the old system/);
  assert.match(html, /id="new-system"/);
  assert.match(html, /href="\/people\/"/);
  assert.match(html, /href="\/forensics\/sovereign-ai\/"/);
  assert.match(html, /The rest of the record: (<!-- -->)?\d+/);
  assert.match(html, /href="\/research\/richard-heart\/"/);
  assert.match(html, />Biographies</);
  assert.match(html, /href="\/research\/mental-health-uk\/"/);
  assert.match(html, /href="\/research\/who-decides-the-defence\/"/);
  assert.match(html, /href="\/research\/frameworks-of-truth\/"/);
  assert.match(html, /Mental health in the UK/);
  assert.match(html, /Freedom of Information requests/);
  assert.match(html, /href="\/research\/prairieland\/"/);
  assert.match(html, /href="\/research\/who-holds-the-conscience\/"/);
  assert.match(html, /href="\/independent-tribunals\/uyghur-tribunal\/"/);
  assert.match(html, /href="\/uk-timeline\/"/);
  for (const title of ["Terrorist connection add-on", "Proscription litigation", "The hunger strikes", "The definition of terrorism", "UK timeline"]) {
    assert.ok(html.includes(title), title);
  }
  assert.doesNotMatch(html, /The Ratchet|The loaded gun|Terrorist Connection Add-on|Proscription Litigation|The Hunger Strikes/);
  assert.match(html, /href="https:\/\/app\.independenttribunal\.org\/"/);
  assert.match(html, /analysed from first principles/);
  assert.match(html, /multiple frontier AI models/);
  assert.doesNotMatch(html, /Independent Tribunal is not a court/);
  // The dispute product lives in the app repo now.
  assert.doesNotMatch(html, /12 independent jurors|applicable local minimum wage/);
});

test("homepage lists every tile once, with safe external links", async () => {
  const html = await (await render()).text();
  const { tiles } = JSON.parse(await readFile(new URL("../public/data/tiles.json", import.meta.url), "utf8"));
  const start = html.slice(html.indexOf('id="start-heading"'), html.indexOf('id="index-heading"'));
  const index = html.slice(html.indexOf('id="index-heading"'));
  const listings = start + index;
  for (const tile of tiles) {
    const href = tile.href.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    assert.match(listings, new RegExp(`href="${href}"`), tile.id);
  }
  const link = start.match(/<a href="https:\/\/petition\.parliament\.uk\/petitions\/778631"[^>]*>/)?.[0];
  assert.ok(link, "petition is linked in Start here");
  assert.match(link, /target="_blank"/);
  assert.match(link, /rel="noopener noreferrer"/);
  assert.match(start, /Create a taskforce to review laws containing the term “reasonable”/);
  const petition = tiles.find((tile) => tile.id === "reasonable-laws-petition");
  assert.equal(petition.kind, "petition");
  assert.ok(petition.tags.includes("uk"));
  assert.equal(petition.external, true);
  const image = await readFile(new URL(`../public${petition.image.src}`, import.meta.url));
  assert.equal(image.readUInt32BE(16), petition.image.width);
  assert.equal(image.readUInt32BE(20), petition.image.height);
});

function listingHrefs(html) {
  const startAt = html.indexOf('id="start-heading"');
  const indexAt = html.indexOf('id="index-heading"');
  const afterIndex = html.indexOf('class="hub-principles');
  assert.ok(startAt >= 0 && indexAt > startAt && afterIndex > indexAt, "homepage listing sections are present");
  const start = html.slice(startAt, indexAt);
  const index = html.slice(indexAt, afterIndex);
  const startBlock = start.match(/class="home-start"[^>]*>([\s\S]*?)<\/div>/)?.[1];
  assert.ok(startBlock, "Start here block is present");
  const startHrefs = startBlock.matchAll(/<a href="([^"]+)"/g);
  const indexHrefs = index.matchAll(/<li>\s*<a href="([^"]+)"/g);
  return {
    start: [...startHrefs].map((m) => m[1]),
    index: [...indexHrefs].map((m) => m[1]),
  };
}

function slugOf(href) {
  try {
    const url = href.startsWith("http") ? new URL(href) : new URL(href, "https://independenttribunal.org/");
    const parts = url.pathname.replace(/\/$/, "").split("/").filter(Boolean);
    return parts.at(-1) ?? href;
  } catch {
    return href;
  }
}

function assertUnique(values, label) {
  const seen = new Map();
  for (const value of values) {
    assert.equal(seen.has(value), false, `${label} duplicated: ${value}`);
    seen.set(value, true);
  }
}

test("homepage article listings have no duplicate links or slugs", async () => {
  const html = await (await render()).text();
  const { tiles } = JSON.parse(await readFile(new URL("../public/data/tiles.json", import.meta.url), "utf8"));
  const home = JSON.parse(await readFile(new URL("../data/home-sections.json", import.meta.url), "utf8"));
  const { start, index } = listingHrefs(html);
  const combined = [...start, ...index];

  assertUnique(tiles.map((t) => t.id), "tiles.json id");
  assertUnique(tiles.map((t) => t.href), "tiles.json href");
  assertUnique(home.featured, "home-sections featured id");
  for (const section of home.sections) assertUnique(section.tiles, `home-sections ${section.id} id`);

  assertUnique(start, "Start here href");
  assertUnique(index, "section list href");
  assertUnique(combined, "Start here + section list href");
  assertUnique(combined.map(slugOf), "Start here + section list slug");
  assert.equal(combined.length, tiles.length, "every tile appears exactly once across Start here and the section lists");

  const tileHrefs = new Set(tiles.map((t) => t.href));
  for (const href of combined) assert.ok(tileHrefs.has(href), `listing href is a tile: ${href}`);
  for (const tile of tiles) assert.ok(combined.includes(tile.href), `tile listed: ${tile.id}`);

  const featuredHrefs = new Set(start);
  for (const href of index) {
    assert.equal(featuredHrefs.has(href), false, `featured tile repeated in the index: ${href}`);
  }
});

test("server-renders the origins and acknowledgements page", async () => {
  const response = await render("/about");
  assert.equal(response.status, 200);

  const html = await response.text();
  assert.match(html, /<title>Origins of the idea — Independent Tribunal<\/title>/i);
  assert.match(html, /Who judges/);
  assert.match(html, /Who is watching the watchers/);
  assert.match(html, /The Gaza Tribunal/);
  assert.match(html, /Uyghur Tribunal/);
  assert.match(html, /The Belmarsh Tribunal/);
  assert.match(html, /Judicial Conduct Investigations Office/);
  assert.match(html, /Credit where/);
  assert.match(html, /Kleros/);
  assert.match(html, /no affiliation or endorsement is implied/i);
});

test("homepage reads its tiles from generated data", async () => {
  const [page, layout, packageJson] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
    readFile(new URL("../package.json", import.meta.url), "utf8"),
  ]);

  assert.match(page, /SiteFrame/);
  assert.match(page, /public\/data\/tiles\.json/);
  assert.match(layout, /site-shell\.css/);
  assert.match(layout, /Independent Tribunal — The law, shown openly/);
  assert.doesNotMatch(packageJson, /react-loading-skeleton/);
  await assert.rejects(access(new URL("../app/_sites-preview", import.meta.url)));
});

test("React pages use the exact shared site header and footer", async () => {
  for (const path of ["/", "/about"]) {
    const html = await (await render(path)).text();
    assert.ok(html.includes(renderSiteHeader({ navigation, path })), `${path} header`);
    assert.ok(html.includes(renderSiteFooter({ navigation, site })), `${path} footer`);
    assert.equal((html.match(/<header class="global-header">/g) ?? []).length, 1);
    assert.equal((html.match(/<footer class="global-footer">/g) ?? []).length, 1);
    assert.match(html, /id="main-content"/);
    assert.doesNotMatch(html, /Rapid peer resolution|Not a court and not legal advice/);
  }
});
