// Builds /search-index.json from the exported HTML, after the site is built.
// One record per anchored block (section, article, heading with an id), so a result links
// straight to the paragraph that matched. The browser fetches this file only when a reader
// opens search; pages themselves stay as they are.
import { readFile, readdir, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";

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

if (import.meta.url === `file://${process.argv[1]}`) {
  const { records } = await buildSearchIndex();
  const pages = new Set(records.map((r) => r.u.split("#")[0])).size;
  console.log(`search-index.json: ${records.length} blocks from ${pages} pages`);
}
