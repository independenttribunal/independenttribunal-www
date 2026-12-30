// Builds the data-first parts of the site from /data into /public.
//
// /data is the source of truth (JSON + Markdown, edited by hand or by agents).
// This script validates it, then generates:
//   public/data/**            machine-readable JSON (sources resolved inline)
//   public/uk-timeline/       the timeline page, from templates/uk-timeline.html
//   public/legal/**           policy pages (HTML) + their raw Markdown
//   public/legal-structures/** hub, jurisdiction pages, type pages
//   public/nuances/**         one page per legal nuance + an index
//   public/independent-tribunals/**  one page per people's tribunal + an index
//   public/data/tiles.json    the homepage grid (nuances, tribunals, timelines)
//   public/llms.txt           guide for AI agents (llmstxt.org)
//   public/llms-full.txt      everything above as plain text, one fetch
//   public/latest-changes/   the last 100 git commits (see scripts/changelog.mjs)
//   public/robots.txt, public/sitemap.xml
//
// Zero dependencies. Run: node scripts/build-data.mjs  (also runs before dev/build).

import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadResearch, publishResearch, researchText, researchUpdatesText } from "./research.mjs";
import { loadProfiles, publishProfiles, profileText, profilePath, isBiography } from "./profiles.mjs";
import { loadCategories, validateCategory, publishCategory, categoryText } from "./categories.mjs";
import { loadCommentary, publishCommentary, commentaryText } from "./commentary.mjs";
import { renderSiteHeader, renderSiteFooter } from "../shared/site-shell.mjs";
import { tweetEmbedHtml, tweetStatusId } from "../shared/tweet-embed.mjs";
import { loadCaseMap, validateCaseMap, caseMapFor } from "./case-map.mjs";
import { loadPalestineAction, publishPalestineAction, palestineActionTile } from "./palestine-action.mjs";
import { loadNewSystem, newSystemPage, newSystemPath } from "./new-system.mjs";
import { shareCards } from "./share-cards.mjs";
import { loadIllustrations, outlineIllustration, illustrationCss, inlineIllustration } from "./illustrations.mjs";
import { pageHead } from "./page-head.mjs";
import { loadLegalStructures, publishLegalStructures, legalStructurePaths, legalStructureTiles, hubPath as legalStructuresPath } from "./legal-structures.mjs";
import { loadForensics, publishForensics, forensicTile, forensicText, forensicPath } from "./forensics.mjs";
import { publishChangelog } from "./changelog.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = join(root, "data");
const publicDir = join(root, "public");
const GENERATED = ["illustrations", "data", "legal", "nuances", "independent-tribunals", "research", "people", "speech-offences", "forensics", "uk-timeline", "new-system", "legal-structures", "latest-changes", "llms.txt", "llms-full.txt", "robots.txt", "sitemap.xml"];

const REFERENCE_TYPES = new Set(["legislation", "judgment", "official", "report", "article", "organisation", "dataset"]);
const DATE = /^\d{4}(-\d{2}(-\d{2})?)?$/;
const errors = [];
const fail = (where, msg) => errors.push(`${where}: ${msg}`);

const readJson = async (path) => JSON.parse(await readFile(path, "utf8"));

// ---------- tiny Markdown (the subset our policies use) ----------

const escapeHtml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Links to sibling policies are written as `slug.md` so they also work on GitHub.
const policyHref = (href) => href.replace(/^(?:\.\/)?([a-z0-9-]+)\.md(#.*)?$/, "/legal/$1/$2");

function inline(text) {
  let s = escapeHtml(text);
  s = s.replace(/`([^`]+)`/g, "<code>$1</code>");
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => {
    const url = policyHref(href);
    const external = /^https?:\/\//.test(url);
    return `<a href="${url}"${external ? ' rel="noopener"' : ""}>${label}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  return s;
}

function markdown(md) {
  const out = [];
  let para = [];
  let list = null;
  const flushPara = () => { if (para.length) out.push(`<p>${inline(para.join(" "))}</p>`); para = []; };
  const flushList = () => { if (list) out.push(`<${list.tag}>${list.items.map((i) => `<li>${inline(i)}</li>`).join("")}</${list.tag}>`); list = null; };
  for (const raw of md.split("\n")) {
    const line = raw.trimEnd();
    let m;
    if (!line.trim()) { flushPara(); flushList(); continue; }
    if ((m = line.match(/^!\[tweet\]\((https:\/\/x\.com\/[A-Za-z0-9_]+\/status\/\d+) "([^"]+)"\)$/))) {
      flushPara(); flushList();
      if (!tweetStatusId(m[1])) fail("policies", `tweet embed URL is not a status URL: ${m[1]}`);
      out.push(tweetEmbedHtml({ url: m[1], title: m[2] }, escapeHtml));
      continue;
    }
    if ((m = line.match(/^(#{2,4})\s+(.*)$/))) {
      flushPara(); flushList();
      const level = m[1].length;
      const id = m[2].toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      out.push(`<h${level} id="${id}">${inline(m[2])}</h${level}>`);
      continue;
    }
    if ((m = line.match(/^\s*(-|\d+\.)\s+(.*)$/))) {
      flushPara();
      const tag = m[1] === "-" ? "ul" : "ol";
      if (!list || list.tag !== tag) { flushList(); list = { tag, items: [] }; }
      list.items.push(m[2]);
      continue;
    }
    if (list && /^\s{2,}\S/.test(line)) { list.items[list.items.length - 1] += ` ${line.trim()}`; continue; }
    flushList();
    para.push(line.trim());
  }
  flushPara(); flushList();
  return out.join("\n");
}

const plain = (s) => String(s).replace(/\*\*([^*]+)\*\*/g, "$1").replace(/\*([^*]+)\*/g, "$1");

function frontMatter(text, where) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) { fail(where, "missing front matter"); return { meta: {}, body: text }; }
  const meta = Object.fromEntries(m[1].split("\n").map((l) => {
    const i = l.indexOf(":");
    return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
  }));
  return { meta, body: m[2].trim() + "\n" };
}

// ---------- load + validate ----------

const site = await readJson(join(dataDir, "site.json"));
const { references } = await readJson(join(dataDir, "references.json"));
const refById = new Map();
for (const r of references) {
  const where = `references.json#${r.id ?? "?"}`;
  for (const k of ["id", "title", "publisher", "date", "url", "type", "jurisdiction", "summary", "checked"]) if (!r[k]) fail(where, `missing ${k}`);
  if (refById.has(r.id)) fail(where, "duplicate id");
  if (r.url && !/^https:\/\//.test(r.url)) fail(where, "url must be https");
  if (r.type && !REFERENCE_TYPES.has(r.type)) fail(where, `unknown type "${r.type}"`);
  if (r.date && !DATE.test(r.date)) fail(where, `date "${r.date}" must be YYYY, YYYY-MM or YYYY-MM-DD`);
  if (r.checked && !/^\d{4}-\d{2}-\d{2}$/.test(r.checked)) fail(where, "checked must be YYYY-MM-DD");
  refById.set(r.id, r);
}

const timelineFiles = (await readdir(join(dataDir, "timelines"))).filter((f) => f.endsWith(".json")).sort();
const timelines = [];
for (const file of timelineFiles) {
  const t = await readJson(join(dataDir, "timelines", file));
  const ids = new Set();
  const checkSources = (where, sources) => {
    if (!Array.isArray(sources)) return fail(where, "sources must be an array");
    for (const s of sources) if (!refById.has(s)) fail(where, `unknown source "${s}"`);
  };
  for (const section of t.sections) {
    if (section.type === "explainer") { checkSources(`${file}#${section.id}`, section.sources); ids.add(section.id); continue; }
    for (const e of section.entries) {
      const where = `${file}#${e.id ?? "?"}`;
      for (const k of ["id", "date", "date_label", "kind", "title", "body"]) if (!e[k]) fail(where, `missing ${k}`);
      if (ids.has(e.id)) fail(where, "duplicate id");
      ids.add(e.id);
      if (!t.kinds[e.kind]) fail(where, `unknown kind "${e.kind}"`);
      if (!DATE.test(e.date)) fail(where, `date "${e.date}" must be YYYY, YYYY-MM or YYYY-MM-DD`);
      checkSources(where, e.sources);
    }
  }
  timelines.push(t);
}

const timelineEntryIds = new Set(timelines.flatMap((t) => t.sections.flatMap((s) => s.type === "explainer" ? [s.id] : s.entries.map((e) => e.id))));
const nuanceFiles = (await readdir(join(dataDir, "nuances"))).filter((f) => f.endsWith(".json")).sort();
const nuances = [];
for (const file of nuanceFiles) {
  const n = await readJson(join(dataDir, "nuances", file));
  const where = `nuances/${file}`;
  if (file !== `${n.id}.json`) fail(where, "file name must match id");
  for (const k of ["id", "title", "label", "jurisdiction", "summary", "rule", "nuance", "why_it_matters", "history", "sources", "checked"]) if (!n[k]) fail(where, `missing ${k}`);
  if (!Array.isArray(n.nuance) || !n.nuance.length) fail(where, "nuance must be a non-empty array of paragraphs");
  for (const id of n.sources ?? []) if (!refById.has(id)) fail(where, `unknown source "${id}"`);
  for (const h of n.history ?? []) {
    if (!DATE.test(h.date)) fail(where, `history date "${h.date}" must be YYYY, YYYY-MM or YYYY-MM-DD`);
    for (const id of h.sources ?? []) if (!refById.has(id)) fail(where, `unknown history source "${id}"`);
  }
  for (const id of n.related?.timeline ?? []) if (!timelineEntryIds.has(id)) fail(where, `unknown timeline entry "${id}"`);
  for (const s of n.sections ?? []) {
    if (!s.id || !s.title) fail(where, "each section needs id and title");
    for (const sub of s.subsections ?? []) if (!sub.id || !sub.title) fail(where, `section ${s.id} has a subsection without id or title`);
  }
  for (const page of n.related?.pages ?? []) if (!page.title || !page.href) fail(where, "related.pages needs title and href");
  if (n.archived !== undefined && n.archived !== true) fail(where, "archived must be true when set");
  if (n.archived && n.featured) fail(where, "a nuance cannot be both featured and archived");
  if (n.superseded_by) {
    if (!n.archived) fail(where, "superseded_by is only for archived nuances");
    if (!n.superseded_by.title || !n.superseded_by.href) fail(where, "superseded_by needs title and href");
  }
  nuances.push(n);
}
nuances.sort((a, b) => (a.order ?? 99) - (b.order ?? 99));

const tribunalFiles = (await readdir(join(dataDir, "tribunals"))).filter((f) => f.endsWith(".json")).sort();
const tribunals = [];
for (const file of tribunalFiles) {
  const t = await readJson(join(dataDir, "tribunals", file));
  const where = `tribunals/${file}`;
  if (file !== `${t.id}.json`) fail(where, "file name must match id");
  for (const k of ["id", "name", "tags", "status", "convened_by", "question", "summary", "sat", "findings", "nuance", "legal_status", "sources", "checked"]) if (!t[k]) fail(where, `missing ${k}`);
  for (const id of t.sources ?? []) if (!refById.has(id)) fail(where, `unknown source "${id}"`);
  for (const e of [...(t.sat ?? []), ...(t.aftermath ?? []), ...(t.responses ?? [])]) {
    if (!DATE.test(e.date)) fail(where, `date "${e.date}" must be YYYY, YYYY-MM or YYYY-MM-DD`);
    for (const id of e.sources ?? []) if (!refById.has(id)) fail(where, `unknown source "${id}"`);
  }
  tribunals.push(t);
}
for (const t of tribunals) for (const id of t.related_tribunals ?? []) if (!tribunals.some((x) => x.id === id)) fail(`tribunals/${t.id}.json`, `unknown related tribunal "${id}"`);
// UK first (we are in the UK), then everything else; stable by name.
const ukFirst = (x) => (/UK|United Kingdom|England/.test(x.jurisdiction ?? (x.tags?.includes("uk") ? "UK" : "")) ? 0 : 1);
tribunals.sort((a, b) => ukFirst(a) - ukFirst(b) || a.name.localeCompare(b.name));

const policyFiles = (await readdir(join(dataDir, "policies"))).filter((f) => f.endsWith(".md")).sort();
const policies = [];
for (const file of policyFiles) {
  const where = `policies/${file}`;
  const { meta, body } = frontMatter(await readFile(join(dataDir, "policies", file), "utf8"), where);
  for (const k of ["title", "summary", "updated"]) if (!meta[k]) fail(where, `missing ${k}`);
  policies.push({ slug: file.replace(/\.md$/, ""), ...meta, order: Number(meta.order ?? 99), body });
}
policies.sort((a, b) => a.order - b.order);

const research = await loadResearch(dataDir, fail);
const palestineAction = await loadPalestineAction(dataDir);
const illustrations = await loadIllustrations(dataDir, fail);
const profiles = await loadProfiles(dataDir, fail, illustrations);
const forensics = await loadForensics(dataDir);
const legalStructures = await loadLegalStructures(dataDir, fail);
const newSystem = await loadNewSystem(dataDir);
for (const p of profiles) for (const related of p.research_links ?? []) {
  if (![...research.map((r) => r.id), palestineActionTile.id].includes(related.id)) fail(`profiles/${p.id}`, `missing related research ${related.id}`);
}
const commentary = await loadCommentary(dataDir, fail);
const petitions = await readJson(join(dataDir, "petitions.json"));
const petitionIds = new Set();
const SIGN_URL = /^https:\/\/petition\.parliament\.uk\/petitions\/\d+\/sponsors\/new\?token=[A-Za-z0-9_-]+$/;
for (const p of petitions) {
  const where = `petitions/${p.id}`;
  if (!/^[a-z0-9-]+$/.test(p.id) || petitionIds.has(p.id)) fail(where, "unique safe id required");
  petitionIds.add(p.id);
  for (const key of ["title", "label", "summary"]) if (!p[key]?.trim()) fail(where, `missing ${key}`);
  if (p.page === undefined) {
    // A published petition on petition.parliament.uk: the tile opens it in a new tab.
    if (!/^https:\/\/petition\.parliament\.uk\/petitions\/\d+$/.test(p.href)) fail(where, "official petition URL required");
  } else {
    // A petition we describe on our own page (for example one still gathering its first supporters).
    // The tile opens that page. signUrl is the one place the sponsor link goes: null until it is known.
    const page = profiles.find((x) => x.id === p.page);
    if (!page) fail(where, `page ${p.page} must be a profile`);
    else if (page.petition_id !== p.id) fail(where, `profile ${p.page} must set petition_id to ${p.id}`);
    if (p.href !== `/research/${p.page}/`) fail(where, "href must be the page address");
    for (const key of ["action", "details", "status", "stage"]) if (!p[key]?.trim()) fail(where, `missing ${key}`);
    // submitted is null while the petition is a draft. A draft cannot have a sign link or a number.
    if (p.submitted !== null && !/^\d{4}-\d{2}-\d{2}$/.test(p.submitted)) fail(where, "submitted must be a date, or null for a draft");
    if (p.submitted === null && (p.signUrl || p.petitionNumber)) fail(where, "a draft petition cannot have a signUrl or petitionNumber");
    if (p.signUrl === undefined || (p.signUrl !== null && !SIGN_URL.test(p.signUrl))) fail(where, "signUrl must be null or a petition.parliament.uk sponsors/new?token= link");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.checked) || !Array.isArray(p.tags) || !p.tags.length) fail(where, "checked date and tags required");
  if (!/^\/images\/[a-z0-9-]+\.(png|webp)$/.test(p.image?.src) || !p.image?.alt?.trim() || ![p.image?.width, p.image?.height].every((n) => Number.isInteger(n) && n > 0)) fail(where, "local image, alt text and dimensions required");
}
for (const p of profiles) if (p.petition_id !== undefined && !petitions.some((x) => x.id === p.petition_id && x.page === p.id)) fail(`profiles/${p.id}`, `petition ${p.petition_id} must exist in petitions.json with page ${p.id}`);
for (const p of commentary) if ([...research, ...profiles].some((r) => r.id === p.id)) fail(`commentary/${p.id}`, "commentary id conflicts with a research page");
for (const p of profiles) if (research.some((r) => r.id === p.id)) fail(`profiles/${p.id}`, "profile id conflicts with a research dossier");

// Categories only link to pages that exist, and to anchors that exist on them.
const categories = await loadCategories(dataDir);
const linkTargets = new Map([["/research/", new Set()], ["/people/", new Set()], ["/nuances/", new Set()], ["/legal/", new Set()], [palestineActionTile.href, new Set()]]);
for (const p of profiles) linkTargets.set(profilePath(p), new Set(["sources", "related", ...p.sections.flatMap((s) => [s.id, ...s.entries.map((e) => e.id)])]));
for (const r of [...research, ...commentary]) linkTargets.set(`/research/${r.id}/`, new Set());
for (const n of nuances) linkTargets.set(`/nuances/${n.id}/`, new Set());
for (const t of timelines) linkTargets.set(t.path, new Set(t.sections.flatMap((s) => [s.id, ...(s.entries ?? []).map((e) => e.id)])));
for (const p of policies) linkTargets.set(`/legal/${p.slug}/`, new Set());
for (const t of tribunals) linkTargets.set(`/independent-tribunals/${t.id}/`, new Set());
linkTargets.set("/independent-tribunals/", new Set());
for (const path of legalStructurePaths(legalStructures)) linkTargets.set(path, new Set());
for (const c of categories) linkTargets.set(c.path, new Set());
for (const c of categories) validateCategory(c, linkTargets, fail);
const caseMap = await loadCaseMap(dataDir);
validateCaseMap(caseMap, linkTargets, fail);

if (errors.length) {
  console.error(`✗ data validation failed (${errors.length}):\n  ${errors.join("\n  ")}`);
  process.exit(1);
}

// ---------- write ----------

const built = new Date().toISOString();
const builtDay = built.slice(0, 10);
const abs = (path) => new URL(path, site.url).href;

for (const c of categories) if (!GENERATED.includes(c.id)) GENERATED.push(c.id);
for (const name of GENERATED) await rm(join(publicDir, name), { recursive: true, force: true });
const newest = (dates) => dates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d ?? "")).sort().at(-1);
const cards = shareCards({ publicDir, abs });
const head = pageHead({ site, abs, cards, escapeHtml });
const put = async (path, content) => {
  const full = join(publicDir, path);
  await mkdir(dirname(full), { recursive: true });
  await writeFile(full, typeof content === "string" || Buffer.isBuffer(content) ? content : JSON.stringify(content, null, 2) + "\n");
};

const resolve = (ids) => ids.map((id) => {
  const r = refById.get(id);
  return { id, title: r.title, url: r.url, type: r.type };
});

// JSON for agents: timelines with sources resolved, so one fetch is enough.
const timelinesOut = timelines.map((t) => ({
  ...t,
  url: abs(t.path),
  sections: t.sections.map((s) => s.type === "explainer"
    ? { ...s, sources: resolve(s.sources) }
    : { ...s, entries: s.entries.map((e) => ({ ...e, url: abs(`${t.path}#${e.id}`), sources: resolve(e.sources) })) }),
}));
const allEntries = timelines.flatMap((t) => t.sections.flatMap((s) => s.entries ?? []));
const unsourced = allEntries.filter((e) => e.sources.length === 0).map((e) => e.id);

for (const t of timelinesOut) await put(`data/timelines/${t.id}.json`, t);
await put("data/references.json", { generated: built, license: site.license, references });
const timelineOf = (id) => timelines.find((t) => t.sections.some((s) => s.id === id || (s.entries ?? []).some((e) => e.id === id)));
const nuancesOut = nuances.map((n) => ({
  ...n,
  url: abs(`/nuances/${n.id}/`),
  sources: resolve(n.sources),
  history: n.history.map((h) => ({ ...h, sources: resolve(h.sources ?? []) })),
  related: { ...n.related, timeline: (n.related?.timeline ?? []).map((id) => abs(`${timelineOf(id).path}#${id}`)) },
}));
await put("data/nuances.json", { generated: built, license: site.license, about: "Legal nuances: what the rule says, the point most people miss, and the dated history behind it. Each claim links to primary sources.", nuances: nuancesOut });

const tribunalsOut = tribunals.map((t) => ({
  ...t,
  url: abs(`/independent-tribunals/${t.id}/`),
  sources: resolve(t.sources),
  sat: t.sat.map((e) => ({ ...e, sources: resolve(e.sources ?? []) })),
  aftermath: (t.aftermath ?? []).map((e) => ({ ...e, sources: resolve(e.sources ?? []) })),
  responses: (t.responses ?? []).map((e) => ({ ...e, sources: resolve(e.sources ?? []) })),
}));
await put("data/tribunals.json", { generated: built, license: site.license, about: "People's and independent tribunals: who convened them, what they asked, what they found (attributed to them), their legal status, and the primary record. A tribunal's findings are its own, not a court's and not ours.", tribunals: tribunalsOut });

const profilesOut = profiles.map((p) => ({
  ...p,
  url: abs(profilePath(p)),
  ...(p.related ? { related: p.related.map((r) => ({ ...r, href: profilePath(profiles.find((x) => x.id === r.id) || { id: r.id }) })) } : {}),
  ...(p.petition_id ? { petition: petitions.find((x) => x.id === p.petition_id) } : {}),
  sections: p.sections.map((s) => ({ ...s, entries: s.entries.map((entry) => ({ ...entry, paragraphs: entry.paragraphs.map((para) => ({
    ...para, sources: para.sources.map((ref) => ({ ...p.sources.find((source) => source.id === ref.id), ...(ref.locator ? { locator: ref.locator } : {}) })),
  })) })) })),
}));
await put("data/profiles.json", { generated: built, about: "Selected public-record profiles and legal studies (category: legal-study), not a judges database or complete criminal records. Preserve source types, attributed accounts, review dates and coverage limits. Analysis is distinguished from court findings.", profiles: profilesOut });
for (const p of profilesOut) await put(`data/profiles/${p.id}.json`, p);
const commentaryOut = commentary.map((p) => ({ ...p, url: abs(`/research/${p.id}/`) }));
await put("data/commentary.json", { generated: built, about: "Labelled commentary and research questions. Preserve satire labels, anecdote provenance, source scopes and unknown values. Not findings of misconduct or clinical assessments.", commentary: commentaryOut });
for (const p of commentaryOut) await put(`data/commentary/${p.id}.json`, p);

const elbit = {
  kind: "commentary", id: "elbit-systems", title: "Elbit Systems Ltd. — Shocking Level Three",
  label: "Personal statement · Mars Robertson", href: "/research/elbit-systems/", uk: true,
  summary: "Mars Robertson on corporate responsibility, Gaza and the Home Office briefing prepared for a meeting with Elbit UK.",
  tags: ["uk", "palestine-action", "accountability"],
};
const elbitDate = "2026-12-30";
const tiles = [
  forensicTile(forensics),
  ...petitions.map(({ action, details, status, stage, submitted, signUrl, page, petitionNumber, ...p }) => ({ ...p, kind: "petition", external: page === undefined, uk: p.tags.includes("uk") })),
  palestineActionTile,
  elbit,
  ...legalStructureTiles(legalStructures),
  ...commentary.map((p) => ({ kind: "commentary", id: p.id, title: p.title, label: p.genre, summary: p.summary, tags: p.tags, href: `/research/${p.id}/`, uk: p.tags.includes("uk") })),
  // A page that belongs to a petition is listed once, as the petition's tile.
  ...profiles.filter((p) => !p.archived && !p.petition_id && !p.path).map((p) => ({ kind: p.category === "legal-study" ? "study" : "profile", id: p.id, title: p.title, label: p.subtitle, summary: p.summary, tags: p.category === "legal-study" ? p.tags : [...new Set(["people", ...p.tags])], href: profilePath(p), uk: p.tags.includes("uk"), ...(p.pinned ? { pinned: true } : {}) })),
  ...research.map((r) => ({ kind: "research", id: r.id, title: r.title, label: `${r.jurisdiction} · ${r.updates?.length ? "case update available" : "historical dossier"}`, summary: r.summary, tags: [...r.tags, "research"], href: `/research/${r.id}/`, uk: r.tags.includes("uk") })),
  ...nuancesOut.filter((n) => !n.archived).map((n) => ({ kind: "nuance", id: n.id, title: n.title, label: n.label, summary: plain(n.summary), tags: n.tags ?? [], href: `/nuances/${n.id}/`, uk: true })),
  ...timelinesOut.map((t) => ({ kind: "timeline", id: t.id, title: t.title, label: t.kicker, summary: plain(t.description), tags: ["protest", "timeline"], href: t.path, uk: true })),
  ...tribunalsOut.map((t) => ({ kind: "tribunal", id: t.id, title: t.name, label: `Independent tribunal · ${t.status}`, summary: plain(t.summary), tags: t.tags, href: `/independent-tribunals/${t.id}/`, uk: t.tags.includes("uk") })),
].sort((a, b) => Number(b.pinned ?? false) - Number(a.pinned ?? false) || Number(b.uk) - Number(a.uk));
await put("data/tiles.json", { generated: built, tiles });

const researchOut = research.map((r) => ({ ...r, url: abs(`/research/${r.id}/`), body_text: researchText(r.body_html) }));
await put("data/research.json", { generated: built, about: "Independent Tribunal research dossiers and source material. Read any separately sourced updates before the historical body and supplementary commentary. Each update has its own event date, checked date and sources; it does not verify the rest of the dossier. Original source annotations are commentary; imported links have not all been rechecked.", research: researchOut });
for (const r of researchOut) await put(`data/research/${r.id}.json`, r);

await put("data/petitions.json", { generated: built, petitions });
await put("data/policies.json", {
  generated: built,
  policies: policies.map(({ slug, title, summary, updated }) => ({ slug, title, summary, updated, url: abs(`/legal/${slug}/`), markdown: abs(`/legal/${slug}.md`) })),
});
const dataIndex = {
  name: site.name,
  url: site.url,
  summary: site.summary,
  generated: built,
  license: site.license,
  source_repo: site.source_repo,
  how_to_cite: "Cite the primary source each entry links to (sources[].url), and this site as the compiler.",
  datasets: [
    { id: "sovereign-ai-forensics", url: abs("/data/forensics/sovereign-ai.json"), page: abs(forensicPath), count: forensics.changes.length + forensics.december.changes.length, description: "Two successive comparisons across three procurement guidance PDFs, with source excerpts, metadata and file hashes." },
    { id: "palestine-action", url: abs("/data/collections/palestine-action.json"), page: abs(palestineActionTile.href), count: palestineAction.cases.length, description: "One chronological collection of case and campaign records, integrated source accounts, targeted corrections and explicit data-quality limitations. Includes actions before 7 October 2023. Not a verified list of convictions." },
    { id: "commentary", url: abs("/data/commentary.json"), page: abs("/research/"), count: commentary.length, description: "Labelled commentary, with anecdote provenance, dated figures, primary sources and explicit unknowns." },
    { id: "profiles", url: abs("/data/profiles.json"), page: abs("/research/"), count: profiles.length, description: "Selected public-record profiles and legal studies, with paragraph-level sources and explicit coverage limits; not a judges database." },
    { id: "research", url: abs("/data/research.json"), page: abs("/research/"), count: research.length, description: "Six historical research dossiers, with original annotations, provenance and explicit pending-verification status." },
    { id: "references", url: abs("/data/references.json"), count: references.length, description: "Primary and official sources cited across the site." },
    { id: "petitions", url: abs("/data/petitions.json"), count: petitions.length, description: "Official petitions tracked for law reform and public oversight." },
    ...timelinesOut.map((t) => ({ id: t.id, url: abs(`/data/timelines/${t.id}.json`), page: t.url, count: t.sections.flatMap((s) => s.entries ?? []).length, description: t.description, genre: t.genre })),
    { id: "nuances", url: abs("/data/nuances.json"), page: abs("/nuances/"), count: nuances.length, description: "Legal nuances: rule, the point most people miss, and dated history with sources." },
    { id: "legal-structures", url: abs("/data/legal-structures.json"), page: abs(legalStructuresPath), count: legalStructures.structures.length, description: "Legal structures in the UK and eight offshore jurisdictions: personality, liability, governing law, register, source and source type." },
    { id: "tribunals", url: abs("/data/tribunals.json"), page: abs("/independent-tribunals/"), count: tribunals.length, description: "People's and independent tribunals, documented from their own records and primary sources." },
    { id: "policies", url: abs("/data/policies.json"), count: policies.length, description: "Editorial, moderation, terrorism and privacy policies." },
  ],
  coverage: { entries: allEntries.length, entries_without_sources: unsourced, research_pending_review: research.map((r) => r.id) },
};

// Timeline page.
const template = await readFile(join(root, "templates", "uk-timeline.html"), "utf8");
const navigation = JSON.parse(await readFile(join(dataDir, "navigation.json"), "utf8"));
for (const t of timelines) {
  const siteHeader = renderSiteHeader({ navigation, path: t.path });
  const sourcesHtml = (ids) => ids.length
    ? `<ul class="sources"><li class="src-label">Sources</li>${ids.map((id) => {
        const r = refById.get(id);
        return `<li><a href="${escapeHtml(r.url)}" rel="noopener">${escapeHtml(r.title)}</a></li>`;
      }).join("")}</ul>`
    : "";
  const epi = refById.get(t.epigraph.source);
  const pageHeadHtml = head({
    title: t.title, fullTitle: t.seo_title, description: `${t.description} ${t.og_description}`, path: t.path,
    seo: { type: "Article", date: newest(t.sections.flatMap((x) => (x.entries ?? []).flatMap((y) => y.sources.map((id) => refById.get(id).checked)))), json: `/data/timelines/${t.id}.json`, markdown: `${t.path}index.md` },
    card: { kicker: "Timeline", title: "How dissent became a crime in Britain", takeaway: "Forty years of law and policing, one act, one clause and one sentence at a time.", facts: [{ label: "Covers", value: "1986 to 2026" }, { label: "Entries", value: String(t.sections.flatMap((x) => x.entries ?? []).length) }, { label: "Genre", value: "Sourced commentary" }] },
  });
  const featuredLinks = (t.featured_links ?? []).map((l) => `<p class="hero-nuance"><a href="${escapeHtml(l.href)}">${inline(l.label)}</a>${l.title ? ` — ${inline(l.title)}` : ""}</p>`).join("\n    ");
  const hero = `<header class="hero">
  <div class="wrap">
    <div class="kicker">${escapeHtml(t.kicker)}</div>
    ${featuredLinks}
    <h1>${escapeHtml(t.title)}</h1>
    <p class="standfirst">${inline(t.standfirst)}</p>
    <p class="cumulative">${inline(t.cumulative)}</p>
    <blockquote class="epigraph">
      ${inline(t.epigraph.text)}
      <cite>— <a href="${escapeHtml(epi.url)}">${escapeHtml(epi.title)}</a>, ${escapeHtml(t.epigraph.cite.split(", ").pop())}</cite>
    </blockquote>
    <div class="hero-note">Scroll. The page darkens as the law tightens. ↓</div>
  </div>
</header>`;
  const usedKinds = new Set(allEntries.map((e) => e.kind));
  const chipLabels = { statute: "Statutes", sentence: "Sentences", event: "On the ground", pushback: "Courts push back", ruling: "Rulings" };
  const filters = `<nav class="filters" aria-label="Filter timeline entries">
  <div class="wrap">
    <button class="chip" aria-pressed="true" data-filter="all">All entries</button>
${Object.keys(t.kinds).filter((k) => usedKinds.has(k)).map((k) => `    <button class="chip" aria-pressed="false" data-filter="${k}">${escapeHtml(chipLabels[k] ?? t.kinds[k])}</button>`).join("\n")}
  </div>
</nav>`;
  const sections = t.sections.map((s) => {
    if (s.type === "explainer") {
      return `<section class="mechanism" id="${s.id}" data-era="${s.era}">
  <div class="wrap">
    <div class="mech-label">${escapeHtml(s.label)}</div>
    <h2>${escapeHtml(s.title)}</h2>
    <div class="mech-panel">
      <p class="mech-def">${inline(s.definition)}</p>
      <ul class="mech-tests">
${s.tests.map((x, i) => `        <li><span class="n">${i + 1}</span><span>${inline(x)}</span></li>`).join("\n")}
      </ul>
      <p class="mech-verdict">${inline(s.verdict)}</p>
      <p class="mech-note">${inline(s.note)}</p>
      ${sourcesHtml(s.sources)}
    </div>
  </div>
</section>`;
    }
    return `<section class="era" data-era="${s.era}">
  <div class="wrap">
    <div class="era-head">
      <div class="era-num">${escapeHtml(s.label)}</div>
      <h2>${escapeHtml(s.title)}</h2>
      <p class="era-sub">${inline(s.subtitle)}</p>
    </div>
    <div class="spine">
${s.entries.map((e) => `
      <article class="entry" id="${e.id}" data-kind="${e.kind}">
        <div class="date"><time datetime="${e.date}">${escapeHtml(e.date_label)}</time></div>
        <h3>${inline(e.title)}</h3>
        <p>${inline(e.body)}</p>
        <span class="tag">${escapeHtml(t.kinds[e.kind])}</span>
        ${sourcesHtml(e.sources)}
      </article>`).join("\n")}

    </div>
  </div>
</section>`;
  }).join("\n\n");
  await put(`${t.path.replace(/^\/|\/$/g, "")}/index.html`, template
    .replace("{{HEAD}}", () => pageHeadHtml).replace("{{SITE_HEADER}}", siteHeader).replace("{{HERO}}", hero).replace("{{FILTERS}}", filters)
    .replace("{{SITE_FOOTER}}", renderSiteFooter({ navigation, site }))
    .replace("{{SECTIONS}}", sections).replace("{{BUILT}}", builtDay));
}

// Policy pages.
const legalPage = ({ title, description, path, body, updated, meta, image, seo, card, canonical, robots, headExtra }) => `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${head({ title, description, path, image, seo: { ...(updated ? { date: updated } : {}), ...seo }, card, canonical, robots, extra: headExtra })}
<style>
  /* Article template. Tokens live in /site-shell.css; rules in DESIGN.md. */
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--it-paper); color: var(--it-ink); font: 400 18px/1.65 var(--it-sans); font-feature-settings: "ss01"; -webkit-font-smoothing: antialiased; }
  a { color: inherit; text-decoration: underline; text-decoration-color: var(--it-accent); text-decoration-thickness: 1.5px; text-underline-offset: 3px; }
  a:hover { color: var(--it-accent-ink); }
  main { width: min(46rem, calc(100% - 32px)); margin: 0 auto; padding: 3.5rem 0 1rem; }
  p, li { color: var(--it-ink-2); }
  strong { color: var(--it-ink); font-weight: 700; }
  .kicker { display: inline-flex; align-items: center; gap: .55rem; font: 500 12px/1 var(--it-mono); letter-spacing: .06em; text-transform: uppercase; color: var(--it-accent-ink); }
  .kicker::before { content: ""; width: .6rem; height: .6rem; background: var(--it-accent); }
  .kicker a, a.kicker { text-decoration: none; }
  a.kicker:hover { color: var(--it-ink); }
  h1 { font: 760 clamp(2.15rem, 5.6vw, 3.5rem)/1.03 var(--it-sans); letter-spacing: -.032em; color: var(--it-ink); margin: 1rem 0 1.1rem; text-wrap: balance; }
  h2 { font: 720 clamp(1.4rem, 3vw, 1.75rem)/1.15 var(--it-sans); letter-spacing: -.018em; color: var(--it-ink); margin: 3.2rem 0 .8rem; padding-top: .9rem; border-top: 1px solid var(--it-ink); text-wrap: balance; }
  h3 { font: 700 1.15rem/1.3 var(--it-sans); letter-spacing: -.008em; color: var(--it-ink); margin: 2rem 0 .45rem; }
  .lede { color: var(--it-ink-2); font-size: 1.2rem; line-height: 1.55; }
  .meta { font: 400 12.5px/1.6 var(--it-mono); color: var(--it-muted); }
  .meta a { text-decoration-color: var(--it-accent); }
  li { margin: .4rem 0; }
  li::marker { color: var(--it-accent); }
  code { font: .88em var(--it-mono); background: var(--it-paper-2); padding: .08em .3em; }
  .policy-list { list-style: none; padding: 0; }
  .policy-list li { padding: 1rem 0; border-top: 1px solid var(--it-line); }
  .policy-list a { font-weight: 700; }
  .rule { border-left: 3px solid var(--it-accent); padding: .2rem 0 .2rem 1.1rem; }
  .why { background: var(--it-paper-2); border-left: 3px solid var(--it-ink); padding: 1rem 1.2rem; }
  .history { list-style: none; padding: 0; border-left: 1px solid var(--it-ink); margin-left: .3rem; }
  .history li { padding: 0 0 1.1rem 1.4rem; position: relative; }
  .history li::before { content: ""; position: absolute; left: -5px; top: .6rem; width: 9px; height: 9px; background: var(--it-accent); }
  .history time { display: block; font: 500 12px/1.4 var(--it-mono); letter-spacing: .03em; color: var(--it-muted); }
  .src { font: 400 12.5px/1.55 var(--it-mono); color: var(--it-muted); }
  .facts { display: grid; grid-template-columns: 9rem 1fr; gap: .55rem 1rem; margin: 1.5rem 0; padding: 1rem 0; border-top: 1px solid var(--it-ink); border-bottom: 1px solid var(--it-line); }
  .facts dt { font: 500 11.5px/1.7 var(--it-mono); letter-spacing: .04em; text-transform: uppercase; color: var(--it-muted); }
  .facts dd { margin: 0; }
  @media (max-width: 560px) { .facts { grid-template-columns: 1fr; } .facts dd { margin-bottom: .6rem; } }
  .tags { display: flex; flex-wrap: wrap; gap: .4rem; padding: 0; list-style: none; }
  .tags li { margin: 0; }
  .tags a { display: inline-block; font: 400 12px/1 var(--it-mono); padding: .45rem .6rem; border: 1px solid var(--it-line); border-radius: var(--it-r); text-decoration: none; color: var(--it-ink-2); }
  .tags a:hover { border-color: var(--it-ink); color: var(--it-ink); }
  .attributed { font-size: .9rem; color: var(--it-muted); }
  .profile-archived { margin: 0 0 1.2rem; padding: 1rem 1.2rem; border-left: 3px solid var(--it-accent); background: var(--it-paper-2); }
  .profile-archived p { margin: 0; }
  .case-line { font: 400 13px/1.6 var(--it-mono); color: var(--it-muted); margin: 0 0 1rem; }
  .source-quote { margin: 1.4rem 0; padding: .1rem 0 .1rem 1.2rem; border-left: 3px solid var(--it-accent); }
  .source-quote p { margin: 0 0 .45rem; font-size: 1.1rem; line-height: 1.55; color: var(--it-ink); }
  .source-quote cite { display: block; font: 400 12px/1.5 var(--it-mono); font-style: normal; color: var(--it-muted); }
  .tweet-embed { margin: 1.25rem 0; max-width: min(550px, 100%); }
  .tweet-embed iframe { display: block; width: 100%; height: 32rem; border: 1px solid var(--it-line); background: var(--it-paper); }
  .tweet-embed figcaption { margin: .65rem 0 0; color: var(--it-muted); font: 12px/1.6 var(--it-sans); }
  .table-wrap { overflow-x: auto; margin: 1rem 0 1.6rem; border-top: 2px solid var(--it-ink); }
  .nuance-table { width: 100%; border-collapse: collapse; font-size: .92rem; line-height: 1.5; }
  .nuance-table th, .nuance-table td { border-bottom: 1px solid var(--it-line); padding: .6rem .7rem .6rem 0; text-align: left; vertical-align: top; }
  .nuance-table th { font: 500 11.5px/1.4 var(--it-mono); letter-spacing: .04em; text-transform: uppercase; color: var(--it-muted); border-bottom-color: var(--it-ink); }
  .research-q { margin: 0 0 1.2rem; }
  .research-q h3 { margin-top: 1.2rem; }
  .case-map { margin: -1.9rem 0 2.2rem; border: 1px solid var(--it-ink); }
  .case-map summary, .case-map-jump a { display: block; padding: .7rem .9rem; font: 500 12px/1.6 var(--it-mono); color: var(--it-ink); text-decoration: none; cursor: pointer; }
  .case-map summary::after { content: " +"; }
  .case-map details[open] > summary::after { content: " –"; }
  .case-map summary::-webkit-details-marker { display: none; }
  .case-map summary { list-style: none; }
  .case-map summary strong, .case-map-jump strong { display: block; font: 700 1rem/1.35 var(--it-sans); }
  .case-map summary:hover, .case-map-jump a:hover { background: var(--it-mark); color: var(--it-ink); }
  .case-map summary:focus-visible, .case-map a:focus-visible { outline: 3px solid var(--it-focus); outline-offset: 2px; }
  .case-map-note { margin: 0; padding: .8rem .9rem; border-top: 1px solid var(--it-line); font-size: .88rem; line-height: 1.5; }
  .case-map-groups { display: grid; grid-template-columns: 1fr 1fr; gap: 1.2rem 1.6rem; padding: .3rem .9rem 1.1rem; }
  .case-map-title { margin: 0 0 .2rem; font: 500 12px/1.5 var(--it-mono); letter-spacing: .05em; text-transform: uppercase; color: var(--it-muted); }
  .case-map ul { margin: 0; padding: 0; list-style: none; }
  .case-map li { margin: 0; padding: .3rem 0; font-size: .95rem; line-height: 1.4; }
  .case-map li span { font: 500 12px/1.4 var(--it-mono); color: var(--it-muted); white-space: nowrap; }
  .case-map a[aria-current] { background: var(--it-mark); color: var(--it-ink); font-weight: 700; text-decoration: none; }
  .case-map-open { margin: 3.2rem 0 1.6rem; border: 0; }
  .case-map-open h2 { margin-top: 0; }
  .case-map-open .case-map-note { padding: 0 0 1rem; border: 0; }
  .case-map-open .case-map-groups { padding: 0; }
  @media (max-width: 560px) { .case-map-groups { grid-template-columns: 1fr; } }
  @media print { .case-map { display: none; } }
</style>
<link rel="stylesheet" href="/site-shell.css">
</head>
<body>
${renderSiteHeader({ navigation, path })}
<main id="main-content">
${caseMapFor(caseMap, path, escapeHtml).top}${body}
${caseMapFor(caseMap, path, escapeHtml).bottom}${meta ?? (updated ? `<p class="meta">Last updated ${escapeHtml(updated)} · <a href="/legal/${path.split("/")[2]}.md">Markdown source</a> · <a href="${site.source_repo}/commits/main/data/policies">change history</a></p>` : "")}
</main>
${renderSiteFooter({ navigation, site })}
</body>
</html>
`;

for (const p of policies) {
  await put(`legal/${p.slug}.md`, `# ${p.title}\n\n> ${p.summary}\n\nLast updated: ${p.updated}\n\n${p.body}`);
  await put(`legal/${p.slug}/index.html`, legalPage({
    title: p.title, description: p.summary, path: `/legal/${p.slug}/`, updated: p.updated,
    seo: { type: "Article", markdown: `/legal/${p.slug}.md` }, card: { kicker: "Our rules", stamp: `Updated ${p.updated}` },
    body: `<div class="kicker">Legal</div>\n<h1>${escapeHtml(p.title)}</h1>\n<p class="lede">${inline(p.summary)}</p>\n${markdown(p.body)}`,
  }));
}
await put("legal/index.html", legalPage({
  title: "Legal", description: "Independent Tribunal's editorial, publish-first, moderation, terrorism and privacy policies.", path: "/legal/", card: { kicker: "Our rules", title: "How we work" },
  body: `<div class="kicker">Independent Tribunal</div>
<h1>Legal</h1>
<p class="lede">How we analyse evidence from first principles, reference our claims, and make our reasoning open to scrutiny.</p>
<ul class="policy-list">${policies.map((p) => `<li><a href="/legal/${p.slug}/">${escapeHtml(p.title)}</a><br>${inline(p.summary)} <span class="meta">· updated ${escapeHtml(p.updated)}</span></li>`).join("")}</ul>`,
}));

// Nuance pages.
const renderQuote = (quote) => {
  if (!quote) return "";
  const q = typeof quote === "string" ? { text: quote } : quote;
  return `<blockquote class="source-quote"><p>${inline(q.text)}</p>${q.cite ? `<cite>${inline(q.cite)}</cite>` : ""}</blockquote>`;
};
const renderTable = (table) => {
  if (!table) return "";
  return `<div class="table-wrap"><table class="nuance-table"><thead><tr>${table.columns.map((c) => `<th>${inline(c)}</th>`).join("")}</tr></thead><tbody>${table.rows.map((row) => `<tr>${row.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
};
const renderBlocks = (block) => [
  ...(block.paragraphs ?? []).map((para) => `<p>${inline(para)}</p>`),
  renderQuote(block.quote),
  block.list ? `<ul>${block.list.map((item) => `<li>${inline(item)}</li>`).join("")}</ul>` : "",
  renderTable(block.table),
].filter(Boolean).join("\n");
const renderNuanceSections = (sections = []) => sections.map((s) => {
  const subs = (s.subsections ?? []).map((sub) => `<h3 id="${escapeHtml(sub.id)}">${inline(sub.title)}</h3>\n${renderBlocks(sub)}`).join("\n");
  return `<h2 id="${escapeHtml(s.id)}">${inline(s.title)}</h2>\n${renderBlocks(s)}\n${subs}`;
}).join("\n");
const renderResearchQuestions = (rq) => {
  if (!rq) return "";
  const groups = (rq.groups ?? []).map((g) => `<h3>${inline(g.title)}</h3>\n<ol>${(g.questions ?? []).map((q) => `<li>${inline(q)}</li>`).join("")}</ol>`).join("\n");
  return `<h2 id="further-research">Questions for further Independent Tribunal research</h2>\n${rq.intro ? `<p>${inline(rq.intro)}</p>` : ""}\n<div class="research-q">${groups}</div>`;
};
const srcLinks = (ids) => ids.length ? `<span class="src">Sources: ${ids.map((id) => `<a href="${escapeHtml(refById.get(id).url)}" rel="noopener">${escapeHtml(refById.get(id).title)}</a>`).join(" · ")}</span>` : "";
const nuanceMeta = (n) => `<p class="meta">Checked ${escapeHtml(n.checked)} · <a href="/data/nuances.json">JSON</a> · <a href="${site.source_repo}/blob/main/data/nuances/${n.id}.json">source file</a> · <a href="${site.source_repo}/commits/main/data/nuances/${n.id}.json">change history</a></p>`;
for (const n of nuancesOut) {
  const raw = nuances.find((x) => x.id === n.id);
  const archivedBanner = raw.archived ? `<aside class="profile-archived" role="note"><p><strong>Archived note.</strong> This page stays at this address.${raw.superseded_by ? ` Its account has been incorporated into <a href="${escapeHtml(raw.superseded_by.href)}">${escapeHtml(raw.superseded_by.title)}</a>, which is the fuller study.` : ""} It is not shown on the homepage.</p></aside>` : "";
  await put(`nuances/${n.id}/index.html`, legalPage({
    title: n.title, description: plain(n.summary), path: `/nuances/${n.id}/`, meta: nuanceMeta(n),
    seo: { type: "Article", date: raw.updated ?? n.checked, sources: raw.sources.map((id) => refById.get(id)), markdown: `/nuances/${n.id}/index.md` },
    card: { kicker: "Legal nuance", title: plain(n.title), takeaway: raw.card?.takeaway ?? plain(n.summary) },
    body: `<div class="kicker">${escapeHtml(n.label)} · ${escapeHtml(n.jurisdiction)}</div>
<h1>${escapeHtml(n.title)}</h1>
${archivedBanner}
${raw.case_line ? `<p class="case-line">${inline(raw.case_line)}</p>` : ""}
<p class="lede">${inline(n.summary)}</p>
<h2 id="the-rule">The rule</h2>
<p class="rule">${inline(n.rule)}</p>
<h2 id="the-nuance">The nuance</h2>
${n.nuance.map((p) => `<p>${inline(p)}</p>`).join("\n")}
<h2 id="why-it-matters">Why it matters</h2>
<p class="why">${inline(n.why_it_matters)}</p>
${renderNuanceSections(raw.sections ?? [])}
${renderResearchQuestions(raw.research_questions)}
<h2 id="history">Complete chronological timeline</h2>
<ol class="history">${raw.history.map((h) => `<li><time datetime="${h.date}">${escapeHtml(h.date_label)}</time>${inline(h.text)}<br>${srcLinks(h.sources ?? [])}</li>`).join("")}</ol>
<h2 id="sources">Primary sources</h2>
<ul>${raw.sources.map((id) => { const r = refById.get(id); return `<li><a href="${escapeHtml(r.url)}" rel="noopener">${escapeHtml(r.title)}</a> — ${escapeHtml(r.summary)}</li>`; }).join("")}</ul>
${n.related.timeline.length ? `<h2 id="in-the-timeline">In the timeline</h2><ul>${n.related.timeline.map((url) => { const id = url.split("#")[1]; const e = allEntries.find((x) => x.id === id); return `<li><a href="${new URL(url).pathname}#${id}">${e ? `${escapeHtml(e.date_label)} — ${inline(e.title)}` : "How it works"}</a></li>`; }).join("")}</ul>` : ""}
${(raw.related?.pages ?? []).length ? `<h2 id="related-pages">Related pages</h2><ul>${raw.related.pages.map((x) => `<li><a href="${escapeHtml(x.href)}">${escapeHtml(x.title)}</a></li>`).join("")}</ul>` : ""}
<p class="src">Not legal advice. Laws change; check the primary sources and speak to a lawyer about your own situation.</p>`,
  }));
}
await put("nuances/index.html", legalPage({
  title: "Legal nuances", description: "The points of law most people miss, with the dated history and primary sources behind each.", path: "/nuances/", seo: { type: "CollectionPage", date: newest(nuances.map((n) => n.checked)) }, card: { kicker: "Law, explained", takeaway: "What the rule says, the point most people miss, and how it got that way." },
  meta: `<p class="meta">Also as <a href="/data/nuances.json">JSON</a> · <a href="/llms.txt">llms.txt</a></p>`,
  body: `<div class="kicker">Independent Tribunal · Legal affairs</div>
<h1>Legal nuances</h1>
<p class="lede">What the rule says, the point most people miss, and how it got that way. Every claim links to the primary record.</p>
${(() => {
    const live = nuancesOut.filter((n) => !n.archived);
    const archived = nuancesOut.filter((n) => n.archived);
    const item = (n) => `<li><span class="src">${escapeHtml(n.label)}</span><br><a href="/nuances/${n.id}/">${escapeHtml(n.title)}</a><br>${inline(n.summary)}</li>`;
    return `<ul class="policy-list">${live.map(item).join("")}</ul>` + (archived.length ? `<h2 id="archive">Archive</h2><p>Short notes kept at their original addresses, but not listed on the homepage.</p><ul class="policy-list">${archived.map(item).join("")}</ul>` : "");
  })()}`,
}));

// Tribunal pages.
const tagChips = (tags) => `<ul class="tags">${tags.map((t) => `<li><a href="/?tag=${encodeURIComponent(t)}">#${escapeHtml(t)}</a></li>`).join("")}</ul>`;
for (const t of tribunals) {
  const events = [...t.sat, ...(t.aftermath ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  const related = (t.related_tribunals ?? []).map((id) => tribunals.find((x) => x.id === id));
  await put(`independent-tribunals/${t.id}/index.html`, legalPage({
    title: t.name, description: plain(t.summary), path: `/independent-tribunals/${t.id}/`,
    seo: { type: "Article", date: t.checked, sources: t.sources.map((id) => refById.get(id)), keywords: t.tags, markdown: `/independent-tribunals/${t.id}/index.md` },
    card: { kicker: `People’s tribunal · ${t.status}` },
    meta: `<p class="meta">Checked ${escapeHtml(t.checked)} · <a href="/data/tribunals.json">JSON</a> · <a href="${site.source_repo}/blob/main/data/tribunals/${t.id}.json">source file</a> · <a href="${site.source_repo}/commits/main/data/tribunals/${t.id}.json">change history</a></p>`,
    body: `<div class="kicker">Independent tribunals · ${escapeHtml(t.status)}</div>
<h1>${escapeHtml(t.name)}</h1>
<p class="lede">${inline(t.summary)}</p>
<dl class="facts">
<dt>Convened by</dt><dd>${inline(t.convened_by)}</dd>
${t.panel ? `<dt>Panel</dt><dd>${inline(t.panel)}</dd>` : ""}
<dt>Question</dt><dd>${inline(t.question)}</dd>
<dt>Legal status</dt><dd>${inline(t.legal_status)}</dd>
${t.website ? `<dt>Website</dt><dd><a href="${escapeHtml(t.website)}" rel="noopener">${escapeHtml(new URL(t.website).hostname)}</a></dd>` : ""}
</dl>
${tagChips(t.tags)}
<h2 id="findings">What it found</h2>
<p class="attributed">As stated by the tribunal itself. These are its findings, not a court's, and not ours.</p>
<ul>${t.findings.map((f) => `<li>${inline(f)}</li>`).join("")}</ul>
<h2 id="the-nuance">The nuance</h2>
${t.nuance.map((p) => `<p>${inline(p)}</p>`).join("\n")}
<h2 id="timeline">Timeline</h2>
<ol class="history">${events.map((h) => `<li><time datetime="${h.date}">${escapeHtml(h.date_label)}</time>${inline(h.text)}<br>${srcLinks(h.sources ?? [])}</li>`).join("")}</ol>
${(t.responses ?? []).length ? `<h2 id="responses">Responses</h2><ul>${t.responses.map((r) => `<li><strong>${escapeHtml(r.by)}</strong> (${escapeHtml(r.date_label)}): ${inline(r.text)} ${srcLinks(r.sources ?? [])}</li>`).join("")}</ul>` : ""}
${related.length ? `<h2 id="related">Related tribunals</h2><ul>${related.map((r) => `<li><a href="/independent-tribunals/${r.id}/">${escapeHtml(r.name)}</a> — ${inline(r.summary)}</li>`).join("")}</ul>` : ""}
<h2 id="sources">Primary sources</h2>
<ul>${t.sources.map((id) => { const r = refById.get(id); return `<li><a href="${escapeHtml(r.url)}" rel="noopener">${escapeHtml(r.title)}</a> — ${escapeHtml(r.summary)}</li>`; }).join("")}</ul>`,
  }));
}
await put("independent-tribunals/index.html", legalPage({
  title: "Independent tribunals", description: "People's and independent tribunals, documented from their own records: who convened them, what they asked, what they found, and their legal status.", path: "/independent-tribunals/", seo: { type: "CollectionPage", date: newest(tribunals.map((t) => t.checked)) }, card: { kicker: "The record" },
  meta: `<p class="meta">Also as <a href="/data/tribunals.json">JSON</a> · <a href="/llms.txt">llms.txt</a></p>`,
  body: `<div class="kicker">Independent Tribunal · The record</div>
<h1>Independent tribunals</h1>
<p class="lede">When official institutions will not examine a question, citizens sometimes convene their own tribunal. They have no legal power. Their weight comes from evidence, openness and the people who sit on them. Several, including the Belmarsh and Gaza tribunals, trace their lineage to the Russell–Sartre Tribunal of 1966 on the Vietnam War.</p>
<p>Each record below sets out who convened the tribunal, what it asked, what it found, and its legal status. Findings are attributed to the tribunal and linked to its own published words.</p>
<ul class="policy-list">${tribunals.map((t) => `<li><span class="src">${escapeHtml(t.status)} · ${t.tags.map((x) => `#${escapeHtml(x)}`).join(" ")}</span><br><a href="/independent-tribunals/${t.id}/">${escapeHtml(t.name)}</a><br>${inline(t.summary)}</li>`).join("")}</ul>`,
}));

// Dated research imports, with provenance and status separate from verified references.
await publishResearch({ records: research, profiles, commentary, categories, put, page: legalPage, escapeHtml, site });
await put("research/elbit-systems/index.html", legalPage({
  path: elbit.href, title: elbit.title, description: elbit.summary, updated: elbitDate, meta: "",
  image: { src: "/illustrations/elbit-chair.svg", width: 720, height: 608, alt: "The CPS declined to attend. The record lists an Attorney General’s Office attendee." },
  card: { kicker: elbit.label, title: elbit.title, takeaway: "The Home Office briefing used the word “reassure”. Who gets a meeting and who has to file an information request?" },
  headExtra: `<style>
${illustrationCss}
.elbit .records { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,19rem),1fr)); gap: .55rem; }
.elbit .records h2 { grid-column:1/-1; margin:1rem 0 .25rem; }
.elbit .records a { display:flex; align-items:flex-start; gap:.8rem; padding:.85rem; text-decoration:none; border:1px solid var(--it-ink); line-height:1.25; }
.elbit .records a:hover, .elbit .records a:focus-visible { background:var(--it-mark); color:var(--it-ink); }
.elbit .records b, .elbit .records small { display:block; }
.elbit .records b { font-size:1rem; margin:.25rem 0; }
.elbit .records small { font-size:.83rem; color:var(--it-muted); }
.elbit .records time, .elbit .doc-type { font:500 .78rem var(--it-mono); text-transform:uppercase; color:var(--it-accent-ink); }
.elbit .doc-type { position:relative; flex:none; width:2.65rem; text-align:center; padding:1rem 0 .35rem; border:1.5px solid; }
.elbit .doc-type::after { content:""; position:absolute; top:-1px; right:-1px; border:5px solid; border-color:var(--it-paper) var(--it-paper) currentColor currentColor; }
.elbit figure { margin:2rem auto; max-width:32rem; }
.elbit figure > a { display:block; text-decoration:none; }
.elbit figcaption { margin-top:.55rem; font-size:.9rem; color:var(--it-muted); }
.elbit :target { scroll-margin-top:6rem; }
.elbit blockquote p { margin:.6rem 0; }
.elbit blockquote { margin: 1.6rem 0; border-left: 4px solid var(--it-accent); padding-left: 1rem; font-size: 1.22rem; font-weight: 700; line-height: 1.4; }
.elbit .levels { list-style: none; padding: 0; }
.elbit .levels li { border-bottom: 1px solid var(--it-line); padding: .85rem 0; }
.elbit .levels strong { display: block; color: var(--it-accent-ink); }
.elbit aside { background: var(--it-paper-2); padding: 1.3rem; margin: 2rem 0; }
.elbit aside p:last-child { margin-bottom: 0; }
.elbit aside strong { background: var(--it-mark); }
</style>`,
  body: (await readFile(join(dataDir, "elbit-systems.html"), "utf8")).replace(
    /<!-- drawing:([a-z0-9-]+)\|([^>]+?) -->/g,
    (_, id, alt) => inlineIllustration(illustrations.get(id), alt, escapeHtml),
  ),
}));
await publishPalestineAction({ collection: palestineAction, records: research, put, page: legalPage, escapeHtml });
for (const drawing of illustrations.values()) await put(`illustrations/${drawing.id}.svg`, await outlineIllustration(drawing, { fontDir: join(root, "scripts/og-fonts"), shellCss: join(publicDir, "site-shell.css") }));
await publishProfiles({ profiles, petitions, put, page: legalPage, escapeHtml, site, illustrations });
for (const category of categories) {
  const { file, ...data } = category;
  await put(`data/categories/${category.id}.json`, { generated: built, about: "A research category: ordered chapters linking to sourced pages. It contains no findings of its own.", ...data, url: abs(category.path) });
  await publishCategory({ category, put, page: legalPage, escapeHtml });
}
await publishCommentary({ commentary, put, page: legalPage, escapeHtml });
await publishForensics({ record: forensics, dataDir, put, page: legalPage, escapeHtml, site });
const legalStructureTexts = await publishLegalStructures({ data: legalStructures, put, page: legalPage, inline, escapeHtml, site, built });

// The New System: the method behind the tribunal, part of the Planetary Council.
await put("new-system/index.html", newSystemPage({
  ns: newSystem,
  head: `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${head({ title: "The New System", path: newSystemPath, description: "The New System: minimal viable law, built from first principles. Life comes first, ten points, a standard record, open prosecution. Part of the Planetary Council.",
    card: { kicker: "What we are building", title: "The New System", takeaway: "Minimal viable law, built from first principles. We are not complicit in the old system. We are building the new one.", facts: [{ label: "First rule", value: "Life comes first" }, { label: "The law", value: "Ten points" }, { label: "Prosecution", value: "Open" }] } })}`,
  siteHeader: renderSiteHeader({ navigation, path: newSystemPath }),
  siteFooter: renderSiteFooter({ navigation, site }),
}));

// Latest changes: regenerated from git on every data build. Do not hand-edit the page.
const changelog = await publishChangelog({ root, put, page: legalPage, escapeHtml, site, built });
dataIndex.datasets.push({
  id: "changelog",
  url: abs("/data/changelog.json"),
  page: abs("/latest-changes/"),
  count: changelog.commits.length,
  description: "The last 100 public commits on this build. Merge commits and WIP subjects are omitted. A replaced subject is marked as wording corrected.",
});
await put("data/index.json", dataIndex);

// Agent-facing text.
const llms = `# ${site.name}

> ${site.summary}

The Legal affairs section is a research hub: legislation, judgments and official publications, organised and linked, with commentary labelled as commentary. All data is published as JSON and regenerated on every push to ${site.source_repo}. Licence: ${site.license.name} (${site.license.applies_to}).

Every research, nuance and tribunal page has a Markdown copy: add \`index.md\` to its address. Each page also names its sources, date and canonical address in JSON-LD.

When citing, cite the primary source each entry links to (\`sources[].url\`). Facts that can change carry a \`checked\` date.

Public-record profiles are separately researched and are NOT judges-database entries or complete criminal records. Keep defendant/appellant cases distinct from contextual mentions in other judgments. Preserve paragraph-level source types and coverage limitations; reporting and self-description are not court findings. A source review date does not certify current custody or licence conditions.

Research dossiers are an exception: these are historical imports dated 2026-07-28, not verified current reports. Their \`migrated_on\` date is NOT a fact-check date. Preserve \`verification\`, \`review_note\`, corrections and source attribution when using them. Imported source annotations are commentary, including political labels.

Read any \`updates\` before the historical \`body_html\` or \`body_text\`: these are separately sourced developments with their own event and checked dates. An update supersedes conflicting historical claims only within its stated scope; it is not a full re-verification of the dossier. Follow \`related_updates\` to updates in the named dossier.

## Data

- [Sovereign AI document comparison](${abs("/data/forensics/sovereign-ai.json")}): supporting evidence across three PDF versions, with two successive comparisons, file metadata, hashes and source/archive links.
- [Commentary](${abs("/data/commentary.json")}): ${commentary.length === 1 ? "1 essay" : `${commentary.length} essays`} and research notes. Preserve satire labels, anecdote provenance, dated scopes and null (unknown) values; these are not findings of wrongdoing or medical assessments.
- [Data index](${abs("/data/index.json")}): every dataset, with counts and coverage
- [Public-record profiles](${abs("/data/profiles.json")}): ${profiles.length} selected profiles with paragraph-level sources resolved inline
- [Research dossiers](${abs("/data/research.json")}): ${research.length} historical imports with provenance, annotations and pending-verification status
- [References](${abs("/data/references.json")}): ${references.length} primary and official sources
- [Tribunals](${abs("/data/tribunals.json")}): ${tribunals.length} people's tribunals (findings attributed to each tribunal, legal status, primary sources)
- [Homepage tiles](${abs("/data/tiles.json")}): every tile on the homepage with tags
- [Nuances](${abs("/data/nuances.json")}): ${nuances.length} legal nuances (rule, nuance, history, sources resolved inline)
${timelinesOut.map((t) => `- [${t.title}](${abs(`/data/timelines/${t.id}.json`)}): ${t.description} (${t.genre}; sources resolved inline)`).join("\n")}

## Legal nuances

${nuancesOut.map((n) => `- [${n.title}](${n.url}): ${plain(n.summary)}`).join("\n")}

## Independent tribunals

${tribunalsOut.map((t) => `- [${t.name}](${t.url}): ${plain(t.summary)}`).join("\n")}

## Legal structures

${legalStructureTexts.map((p) => `- [${p.title}](${abs(p.path)})`).join("\n")}
- [Legal structures data](${abs("/data/legal-structures.json")}): ${legalStructures.structures.length} entries; read the \`about\` field for what was and was not checked

## Pages

- [forensics](${abs("/forensics/")}): document comparisons and reproducible evidence trails
- [Sovereign AI](${abs(forensicPath)}): supporting evidence — document differences and metadata; reviewed ${forensics.december.checked}
${commentaryOut.map((p) => `- [${p.title}](${p.url}): ${p.genre}; ${p.summary}`).join("\n")}
- [Research library](${abs("/research/")}): Independent Tribunal’s research dossiers and public-record profiles
- [People & public records](${abs("/people/")}): Individual profiles, proceedings, responses and source checks
${categories.map((c) => `- [${c.title}](${abs(c.path)}): ${c.lede} ${c.chapters.length} chapters: ${c.chapters.map((ch) => ch.title).join("; ")}`).join("\n")}
- [Palestine Action collection](${abs(palestineActionTile.href)}): one chronological index of ${palestineAction.cases.length} records, including actions before 7 October 2023. Both inputs are unified, with additional details and seven lobbying accounts attached to the relevant records. A CAGE advocacy report is preserved separately. Only identified fields have received targeted corrections, not a full re-audit. Do not conflate unaffiliated actions with Palestine Action, arrests with convictions, or allegations with findings. [Unified JSON](${abs("/data/collections/palestine-action.json")}) preserves corrections, quality issues and record-level provenance; source dates are not current-status checks.
${profilesOut.map((p) => `- [${p.title}](${p.url}): ${p.subtitle}; sources reviewed ${p.checked}, selected coverage only`).join("\n")}
${researchOut.map((r) => `- [${r.title}](${r.url}): ${r.summary} (historical import; source date ${r.source_as_of}; current review pending)`).join("\n")}

${timelinesOut.map((t) => `- [${t.seo_title}](${t.url})`).join("\n")}
- [The New System](${abs(newSystemPath)}): minimal viable law from first principles, the method behind the tribunal; part of the Planetary Council
- [About](${abs("/about")}): origins of the idea and acknowledgements
- [Latest changes](${abs("/latest-changes/")}): the last ${changelog.commits.length} public commits on this build. Commit subjects are the public lines. Do not treat a subject as a fact-check.

## Policies

${policies.map((p) => `- [${p.title}](${abs(`/legal/${p.slug}.md`)}): ${p.summary}`).join("\n")}

## Optional

- [Everything as one text file](${abs("/llms-full.txt")})
- [Source repository](${site.source_repo})
`;
await put("llms.txt", llms);

const dossierDate = (r) => newest([r.source_as_of, r.migrated_on, r.updated, ...(r.updates ?? []).map((u) => u.checked)]);
const dossierText = (r) => `\n### ${r.title}\n\nURL: ${r.url}\nSource date: ${r.source_as_of}. Migrated: ${r.migrated_on} (not a verification date). Status: ${r.verification}\n${r.review_note}\n\n${r.corrections.map((c) => `Correction (${c.date}): ${c.text} <${c.url}>`).join("\n")}\n\n${researchUpdatesText(r)}\n\nOriginal dossier (historical):\n${r.body_text}\n\n${r.supplementary ? `${r.supplementary.title}\n${r.supplementary.note}\n${researchText(r.supplementary.body_html)}` : ""}\n\nMaintained source: ${site.source_repo}/blob/main/data/research/${r.id}.json\nImported links (not all rechecked):\n${r.links.map((l) => `- ${l.label} <${l.url}>`).join("\n")}\n`;
const tribunalText = (t) => `\n### ${t.name}\n\nURL: ${t.url}\nStatus: ${t.status}. Tags: ${t.tags.join(", ")}. Checked: ${t.checked}\n\n${plain(t.summary)}\n\nConvened by: ${plain(t.convened_by)}\n${t.panel ? `Panel: ${plain(t.panel)}\n` : ""}Question: ${plain(t.question)}\nLegal status: ${plain(t.legal_status)}\n\nFindings (attributed to the tribunal):\n${t.findings.map((f) => `- ${plain(f)}`).join("\n")}\n\nNuance:\n${t.nuance.map((p) => `- ${plain(p)}`).join("\n")}\n\nTimeline:\n${[...t.sat, ...t.aftermath].sort((a, b) => a.date.localeCompare(b.date)).map((h) => `- ${h.date_label}: ${plain(h.text)}${h.sources.length ? ` [${h.sources.map((x) => x.url).join(", ")}]` : ""}`).join("\n")}\n\nSources: ${t.sources.map((x) => `${x.title} <${x.url}>`).join("; ")}\n`;
const nuanceText = (n) => `\n### ${n.title} (${n.label}; ${n.jurisdiction})\n\nURL: ${n.url}\nChecked: ${n.checked}\n\n${plain(n.summary)}\n\nThe rule: ${plain(n.rule)}\n\nThe nuance:\n${n.nuance.map((p) => `- ${plain(p)}`).join("\n")}\n\nWhy it matters: ${plain(n.why_it_matters)}\n${(rawSections => rawSections.length ? `\nStudy:\n${rawSections.map((s) => `## ${plain(s.title)}\n${(s.paragraphs ?? []).map((para) => plain(para)).join("\n\n")}${(s.subsections ?? []).map((sub) => `\n### ${plain(sub.title)}\n${(sub.paragraphs ?? []).map((para) => plain(para)).join("\n\n")}`).join("")}`).join("\n\n")}\n` : "")(nuances.find((x) => x.id === n.id)?.sections ?? [])}\nHistory:\n${n.history.map((h) => `- ${h.date_label}: ${plain(h.text)}${h.sources.length ? ` [${h.sources.map((x) => x.url).join(", ")}]` : ""}`).join("\n")}\n\nSources: ${n.sources.map((x) => `${x.title} <${x.url}>`).join("; ")}\n`;
const timelineText = (t) => [
    `\n## ${t.seo_title}\n\nURL: ${abs(t.path)}\nGenre: ${t.genre}. ${t.note}\n\n${plain(t.standfirst)}\n`,
    ...t.sections.map((s) => s.type === "explainer"
      ? `\n### ${s.label}: ${s.title}\n\n${plain(s.definition)}\n${s.tests.map((x, i) => `${i + 1}. ${plain(x)}`).join("\n")}\n\n${plain(s.verdict)}\n\n${plain(s.note)}\nSources: ${s.sources.map((id) => refById.get(id).url).join(", ")}\n`
      : `\n### ${s.label}: ${s.title}\n\n${plain(s.subtitle)}\n` + s.entries.map((e) =>
          `\n#### ${e.date_label} — ${plain(e.title)} [${t.kinds[e.kind]}]\n\n${plain(e.body)}\n${e.sources.length ? `Sources: ${e.sources.map((id) => `${refById.get(id).title} <${refById.get(id).url}>`).join("; ")}` : "Sources: none yet (needs a primary source)"}\n`).join("")),
  ].join("");

const full = [
  forensicText(forensics, site),
  `# Palestine Action collection\n\n${abs(palestineActionTile.href)}\nOne unified chronological collection, including actions before 7 October 2023. Source accounts with targeted corrections, not a complete re-audit or a list of convictions. Download the structured collection, including integrated details, provenance, corrections, source dates, legal-status sources and data-quality flags: ${abs("/data/collections/palestine-action.json")}\n`,
  `# ${site.name} — full text\n\nGenerated ${built} from ${site.source_repo}. ${site.summary}\n`,
  ...categories.map((c) => `\n${categoryText(c, abs)}\n`),
  ...profilesOut.map(profileText),
  ...commentaryOut.map(commentaryText),
  `\n## Historical research dossiers\n\nImported source narratives and annotations, not newly verified reporting. Political labels belong to the original author. Check primary records before relying on case-status claims.\n`,
  ...researchOut.map(dossierText),
  `\n## Independent tribunals\n\nFindings below are each tribunal's own, not a court's and not ours.\n`,
  ...tribunalsOut.map(tribunalText),
  ...legalStructureTexts.map((p) => `\n# ${p.title}\n\nURL: ${abs(p.path)}\nChecked: ${legalStructures.checked}\n\n${p.text}\n`),
  `\n## Legal nuances\n`,
  ...nuancesOut.map(nuanceText),
  ...timelines.map(timelineText),
  `\n## References\n\n` + references.map((r) => `- ${r.title} (${r.publisher}, ${r.date}) <${r.url}> — ${r.summary} [checked ${r.checked}]`).join("\n") + "\n",
  ...policies.map((p) => `\n## Policy: ${p.title}\n\nURL: ${abs(`/legal/${p.slug}/`)}\nLast updated: ${p.updated}\n\n${p.body.replace(/^## /gm, "### ")}`),
].join("");
await put("llms-full.txt", full);

// lastmod is the date a page's sources were last checked or its text last updated, never the build date.
const profileDate = (p) => p.updated ?? p.checked;
const lastmod = new Map([
  ...categories.map((c) => [c.path, c.checked]),
  ...profiles.map((p) => [profilePath(p), profileDate(p)]),
  ...research.map((r) => [`/research/${r.id}/`, dossierDate(r)]),
  ...commentary.map((p) => [`/research/${p.id}/`, p.checked]),
  ...timelines.map((t) => [t.path, newest(t.sections.flatMap((x) => (x.entries ?? []).flatMap((y) => (y.sources ?? []).map((id) => refById.get(id).checked))))]),
  ...nuances.map((n) => [`/nuances/${n.id}/`, n.updated ?? n.checked]),
  ...tribunals.map((t) => [`/independent-tribunals/${t.id}/`, t.checked]),
  ...policies.map((p) => [`/legal/${p.slug}/`, p.updated]),
  ...legalStructurePaths(legalStructures).map((path) => [path, legalStructures.checked]),
  [forensicPath, forensics.december.checked],
  [palestineActionTile.href, "2026-10-19"],
  [elbit.href, elbitDate],
  ["/latest-changes/", changelog.commits[0].date],
]);
const under = (prefix) => newest([...lastmod].filter(([path]) => path.startsWith(prefix)).map(([, date]) => date));
for (const index of ["/research/", "/nuances/", "/independent-tribunals/", "/legal/", "/forensics/"]) lastmod.set(index, under(index));
lastmod.set("/people/", newest(profiles.filter((p) => isBiography(p) && !p.petition_id && !p.path).map(profileDate)));
lastmod.set("/", newest([...lastmod.values()]));
for (const path of ["/about", "/research/archive/", newSystemPath]) lastmod.set(path, undefined);
// A Markdown copy of each content page, next to its HTML, for agents and anyone who prefers plain text.
const mirror = (path, title, date, text) => put(`${path.replace(/^\//, "")}index.md`, `# ${title}\n\n- Canonical page: ${abs(path)}\n- Publisher: ${site.name}\n- Sources last checked: ${date}\n- Licence for our own text: ${site.license.name}. Cite the primary sources for facts.\n\n${text.trim()}\n`);
for (const p of profilesOut) await mirror(profilePath(p), p.title, p.checked, profileText(p));
for (const n of nuancesOut) await mirror(`/nuances/${n.id}/`, plain(n.title), n.checked, nuanceText(n));
for (const t of tribunalsOut) await mirror(`/independent-tribunals/${t.id}/`, t.name, t.checked, tribunalText(t));
for (const r of researchOut) await mirror(`/research/${r.id}/`, r.title, dossierDate(r), dossierText(r));
for (const p of commentaryOut) await mirror(`/research/${p.id}/`, p.title, p.checked, commentaryText(p));
for (const p of legalStructureTexts) await mirror(p.path, p.title, legalStructures.checked, p.text);
for (const t of timelines) await mirror(t.path, t.title, lastmod.get(t.path), timelineText(t));

await put("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...lastmod].map(([path, date]) => `  <url><loc>${abs(path)}</loc>${date ? `<lastmod>${date}</lastmod>` : ""}</url>`).join("\n")}
</urlset>
`);
await put("robots.txt", `# Humans and AI agents welcome. Start at /llms.txt.
User-agent: *
Allow: /

Sitemap: ${abs("/sitemap.xml")}
`);

// The home and about pages are React; their cards are drawn here with the rest.
cards.forPage({ path: "/", title: site.name, card: { kicker: "Part of the Planetary Council", title: "Build a new system. Help the old one collapse sooner.", takeaway: "Evidence and law, analysed from first principles, with a source behind every claim.", stamp: "Open data · CC BY 4.0", facts: [{ label: "Sourced pages", value: String(lastmod.size) }, { label: "Sources cited", value: `${references.length + profiles.reduce((n, p) => n + p.sources.length, 0)}` }, { label: "Freedom of Information", value: "Requests tracked in public" }] } });
cards.forPage({ path: "/about", title: "Origins of the idea", card: { kicker: "About", title: "Who judges the judges?", takeaway: "Why Independent Tribunal exists, the people’s tribunals we support, and the work that inspires our approach to modern justice." } });
await cards.flush();

console.log(`✓ data: ${references.length} references, ${nuances.length} nuances, ${tribunals.length} tribunals, ${allEntries.length} timeline entries (${unsourced.length} still need a source), ${policies.length} policies → public/`);
