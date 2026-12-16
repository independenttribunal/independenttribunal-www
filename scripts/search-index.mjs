// Builds /search-index.json from the exported HTML, after the site is built.
// One record per anchored block (section, article, heading with an id), so a result links
// straight to the paragraph that matched. The browser fetches this file only when a reader
// opens search; pages themselves stay as they are.
import { readFile, readdir, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { renderSiteHeader, renderSiteFooter } from "../shared/site-shell.mjs";

const root = new URL("..", import.meta.url).pathname;
const out = join(root, "dist/client");

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", hellip: "…", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", pound: "£", sect: "§", middot: "·", times: "×", eacute: "é" };
const decode = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, c) => {
  if (c[0] === "#") return String.fromCodePoint(c[1] === "x" || c[1] === "X" ? parseInt(c.slice(2), 16) : Number(c.slice(1)));
  return ENTITIES[c.toLowerCase()] ?? m;
});
const clean = (s) => decode(s.replace(/<\/t[dh]>/gi, " · ").replace(/<\/tr>/gi, " ; ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").replace(/ · ;/g, ";").replace(/(?: [·;])+$/, "").trim();

async function htmlFiles(dir) {
  const files = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...await htmlFiles(path));
    else if (entry.name.endsWith(".html")) files.push(path);
  }
  return files;
}

const urlOf = (file) => {
  const rel = relative(out, file).split("\\").join("/");
  if (rel === "index.html") return "/";
  if (rel.endsWith("/index.html")) return `/${rel.slice(0, -"index.html".length)}`;
  return `/${rel.replace(/\.html$/, "")}`;
};

// Parts of a page that are chrome, not content.
const STRIP = /<(script|style|svg|noscript|template|nav|button|select|form)\b[\s\S]*?<\/\1>/gi;
const BLOCK_ID = /<(section|article|h[1-4]|li|div|tr|figure|aside|dt)\b[^>]*\bid="([^"]+)"[^>]*>/gi;

export function recordsFor(html, url) {
  const title = clean(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? "").replace(/\s*[|·–—-]\s*Independent Tribunal\s*$/i, "") || url;
  const start = html.indexOf('id="main-content"');
  if (start < 0) return [];
  let body = html.slice(html.indexOf(">", start) + 1);
  const end = body.search(/<div class="global-footer-surface"|<\/main>/);
  if (end >= 0) body = body.slice(0, end);
  body = body.replace(/<!--[\s\S]*?-->/g, "").replace(STRIP, " ");

  // Cut the page at every anchored block; text before the first anchor belongs to the page top.
  const cuts = [{ at: 0, id: "", tag: "" }];
  for (const m of body.matchAll(BLOCK_ID)) cuts.push({ at: m.index, id: m[2], tag: m[1].toLowerCase() });
  const records = [];
  let heading = "";
  for (let i = 0; i < cuts.length; i++) {
    const chunk = body.slice(cuts[i].at, cuts[i + 1]?.at ?? body.length);
    const h = chunk.match(/<h[1-4]\b[^>]*>([\s\S]*?)<\/h[1-4]>/i);
    if (h) heading = clean(h[1]);
    const text = clean(chunk);
    if (!text) continue;
    const prev = records.at(-1);
    // Tiny fragments (a lone heading, a table row label) join the block before them.
    if (prev && text.length < 60 && !/^h[1-4]$/.test(cuts[i].tag)) { prev.t += ` ${text}`; continue; }
    records.push({ u: cuts[i].id ? `${url}#${cuts[i].id}` : url, p: title, h: heading && heading !== title ? heading : "", t: text });
  }
  return records;
}

export async function buildSearchIndex() {
  const seen = new Set();
  const records = [];
  for (const file of (await htmlFiles(out)).sort()) {
    const url = urlOf(file);
    if (url === "/404" || seen.has(url.replace(/\/$/, ""))) continue;
    seen.add(url.replace(/\/$/, ""));
    records.push(...recordsFor(await readFile(file, "utf8"), url));
  }
  const index = { built: new Date().toISOString().slice(0, 10), records };
  await writeFile(join(out, "search-index.json"), JSON.stringify(index));
  return index;
}


/** GitHub Pages serves the root 404.html on missing routes, including deep links.
 * Generate it after export, without relying on the framework's default error view.
 * Use the homepage's maintained featured IDs instead of duplicating the selection.
 */
const escapeHtml = (value) => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const dataJson = async (path) => JSON.parse(await readFile(join(root, path), "utf8"));

export async function buildNotFound() {
  const [home, tileData, navigation, site] = await Promise.all([
    dataJson("data/home-sections.json"), dataJson("public/data/tiles.json"),
    dataJson("data/navigation.json"), dataJson("data/site.json"),
  ]);
  const byId = new Map(tileData.tiles.map((tile) => [tile.id, tile]));
  const highlights = [...new Set(home.featured)].map((id) => byId.get(id)).filter(Boolean);
  const links = highlights.map((tile) => `<li><a href="${escapeHtml(tile.href)}"${tile.external ? ' target="_blank" rel="noopener noreferrer"' : ""}>${escapeHtml(tile.title.replace(/\*/g, ""))}<span aria-hidden="true">→</span></a></li>`).join("");
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>404 — Page not found | Independent Tribunal</title>
<link rel="icon" href="/favicon.svg">
<link rel="stylesheet" href="/site-shell.css">
<style>
body{background:var(--it-paper);color:var(--it-ink);font:400 18px/1.65 var(--it-sans)}
.error-page{box-sizing:border-box;width:min(1120px,calc(100% - 48px));margin:0 auto;padding:clamp(36px,6vw,90px) 0 64px}
.error-page *{box-sizing:border-box}
.error-kicker{font:500 12px/1.5 var(--it-mono);text-transform:uppercase;letter-spacing:.05em;color:var(--it-accent-ink);display:flex;align-items:center;gap:10px;margin:0 0 18px}
.error-kicker::before{content:"";width:10px;height:10px;background:var(--it-accent)}
.error-page h1{font-size:clamp(34px,6vw,70px);line-height:1.06;letter-spacing:-.045em;font-weight:800;max-width:850px;margin:0 0 20px;text-wrap:balance}
.error-page h1 em{font-style:normal;background:var(--it-mark);box-decoration-break:clone;-webkit-box-decoration-break:clone}
.error-page p:not(.error-kicker){max-width:650px;margin:0 0 22px;color:var(--it-ink-2)}
.error-actions{display:flex;flex-wrap:wrap;gap:12px;margin:0 0 48px}
.error-actions a{display:inline-block;padding:10px 18px;border:1px solid var(--it-ink);border-radius:var(--it-r);color:var(--it-ink);text-decoration:none;font-weight:700}
.error-actions a:first-child{background:var(--it-ink);color:var(--it-paper)}
.error-actions a:hover{background:var(--it-mark);color:var(--it-ink)}
.error-highlights{border-top:2px solid var(--it-ink);padding-top:18px}
.error-related{margin-top:40px}
.error-highlights h2{font-size:clamp(24px,3vw,34px);line-height:1.2;letter-spacing:-.025em;margin:0 0 20px}
.error-links{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));list-style:none;margin:0;padding:0;gap:10px}
.error-links li{display:flex;min-width:0}
.error-links a{display:flex;flex:1;justify-content:space-between;align-items:center;gap:12px;padding:15px 18px;border:1px solid var(--it-ink);border-radius:var(--it-r);color:var(--it-ink);text-decoration:none;font-weight:650;overflow-wrap:anywhere}
.error-links a:hover{background:var(--it-mark)}
.error-links a span{flex-shrink:0;color:var(--it-accent-ink)}
.error-page a:focus-visible{outline:2px solid var(--it-focus);outline-offset:3px}
@media(max-width:700px){.error-page{width:calc(100% - 32px)}.error-links{grid-template-columns:1fr}.error-actions{margin-bottom:36px}}
</style>
</head>
<body id="top">
${renderSiteHeader({ navigation, path: "/404" })}
<main id="main-content" class="error-page">
<p class="error-kicker">404 · Page not found</p>
<h1>The page is missing. <em>The record is not.</em></h1>
<p>This address may have changed, or the page may not exist. Search the site or explore the cases and research that define what Independent Tribunal does.</p>
<div class="error-actions"><a href="/">Back to home</a><a href="/research/">Browse all research</a></div>
<section class="error-highlights" aria-labelledby="highlights-heading">
<h2 id="highlights-heading">Highlights from Independent Tribunal</h2>
<ul class="error-links">${links}</ul>
</section>
<section class="error-highlights error-related" aria-labelledby="related-heading">
<h2 id="related-heading">Related projects</h2>
<ul class="error-links"><li><a href="https://planetarycouncil.org/">Planetary Council<span aria-hidden="true">↗</span></a></li><li><a href="https://warcrimes.planetarycouncil.org/">War Crimes documentation<span aria-hidden="true">↗</span></a></li></ul>
</section>
</main>
${renderSiteFooter({ navigation, site })}
</body>
</html>
`;
  await writeFile(join(out, "404.html"), html);
  console.log(`404.html: ${highlights.length} featured links`);
  return html;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await buildNotFound();
  const { records } = await buildSearchIndex();
  const pages = new Set(records.map((r) => r.u.split("#")[0])).size;
  console.log(`search-index.json: ${records.length} blocks from ${pages} pages`);
}
