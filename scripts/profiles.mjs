import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { tweetEmbedHtml, tweetStatusId } from "../shared/tweet-embed.mjs";
import { instagramEmbedHtml, instagramPostId } from "../shared/instagram-embed.mjs";
import { illustrationCss, inlineIllustration } from "./illustrations.mjs";
import { validOwl, wiseOwlCss, wiseOwlHtml, wiseOwlText } from "../shared/wise-owl.mjs";

// Optional per-paragraph evidence levels: how far a claim has been verified, not whether it is true.
export const EVIDENCE_LEVELS = {
  found: { label: "Court finding", note: "A court has decided or recorded it in a judgment, order or official summary." },
  checked: { label: "Checked", note: "Confirmed against a primary or official source in this review. For a quotation, what is checked is that it was said." },
  reported_judicial: { label: "Ruling as reported", note: "A judge’s reasoning known from media quotation; the ruling itself has not been inspected." },
  reported_documentary: { label: "Documents as reported", note: "A journalist reports documents they have seen; the documents have not been inspected here." },
  signed: { label: "Signed claim", note: "A named person or body formally put its name to it: a complaint, letter, submission or statement." },
  supported: { label: "Supported", note: "Comes with cited evidence, but has not been confirmed against the primary record here." },
  asserted: { label: "Asserted", note: "Someone claims it; no evidence is offered." },
};

// Current, individually sourced profiles are separate from the dated research imports.
// A profile may set `path` to live under a category, for example /petitions/wording/.
export function profilePath(p) {
  return p.path ?? `/research/${p.id}/`;
}

// Legal studies carry the satire clause. Records of people killed opt out with
// no_satire_clause: a joke has no place under a list of the dead, or under evidence in a live criminal case.
// A legal study about one person can also be listed under Biography profiles with
// biography: true. It stays a legal study everywhere else (research library, satire clause).
export const isBiography = (p) => p.category !== "legal-study" || p.biography === true;

// A dated copy kept by an independent archive, so a source can still be read if the original changes or goes.
const ARCHIVE_URL = /^https:\/\/(web\.archive\.org\/web\/\d{14}\/https?:\/\/|archive\.(ph|today|is)\/[A-Za-z0-9]+)/;
const archiveName = (url) => (url.startsWith("https://web.archive.org/") ? "Internet Archive" : "archive.today");
export const hasSatireClause = (p) => p.category === "legal-study" && !p.no_satire_clause;

export function validateProfile(p, fail) {
  const safeId = /^[a-z0-9-]+$/;
  const date = /^\d{4}-\d{2}-\d{2}$/;
  for (const key of ["id", "title", "subtitle", "summary", "scope", "status_note", "jurisdiction"]) {
    if (typeof p[key] !== "string" || !p[key].trim()) fail(`missing ${key}`);
  }
  if (!safeId.test(p.id) || !date.test(p.checked)) fail("safe id and checked date required");
  if (p.reader_notice !== undefined && (typeof p.reader_notice !== "string" || !p.reader_notice.trim())) fail("reader notice must be nonempty text");
  if (p.disclaimer !== undefined && (typeof p.disclaimer !== "string" || !p.disclaimer.trim())) fail("disclaimer must be nonempty text");
  if (p.signed_statement !== undefined) {
    const st = p.signed_statement;
    if (!st || typeof st.heading !== "string" || !st.heading.trim() || typeof st.body !== "string" || !st.body.trim()) fail("signed statement requires a heading and body");
  }
  if (p.summary_links !== undefined) {
    if (!Array.isArray(p.summary_links) || !p.summary_links.length) fail("summary_links must be a nonempty array when set");
    const seen = new Set();
    for (const link of p.summary_links) {
      if (!link?.text || typeof link.text !== "string" || !link.text.trim()) fail("each summary link needs visible text");
      if (!p.summary.includes(link.text)) fail("summary link text must appear in the summary");
      if (!/^(https:\/\/|\/)/.test(link.url ?? "")) fail("summary link url must be HTTPS or a site path");
      if (seen.has(link.text)) fail("duplicate summary link text");
      seen.add(link.text);
    }
  }
  if (p.redirect_from !== undefined) {
    if (!Array.isArray(p.redirect_from) || !p.redirect_from.length || !p.redirect_from.every((from) => /^\/research\/[a-z0-9-]+\/$/.test(from) && from !== `/research/${p.id}/`)) fail("redirect_from must list old /research/<slug>/ addresses that differ from this page");
  }
  if (p.petition_id !== undefined && (typeof p.petition_id !== "string" || !safeId.test(p.petition_id))) fail("petition_id must be a safe id");
  if (p.path !== undefined) {
    if (!/^\/petitions\/[a-z0-9-]+\/$/.test(p.path)) fail("path must be a /petitions/<slug>/ address");
    if (p.petition_id) fail("a petition’s own page stays at /research/<id>/; path is for supporting pages");
  }
  if (p.category && p.category !== "legal-study") fail("unknown profile category");
  if (p.pinned !== undefined && p.pinned !== true) fail("pinned must be true when set");
  if (p.archived !== undefined && p.archived !== true) fail("archived must be true when set");
  if (p.biography !== undefined && (p.biography !== true || p.category !== "legal-study")) fail("biography must be true when set, and only on a legal study about a person");
  if (p.no_satire_clause !== undefined && (p.no_satire_clause !== true || p.category !== "legal-study")) fail("no_satire_clause must be true when set, and only on a legal study");
  if (p.archived && p.pinned) fail("a profile cannot be both pinned and archived");
  if (p.artworks !== undefined && !Array.isArray(p.artworks)) fail("artworks must be an array");
  for (const image of [p.evidence_image, ...(p.artworks ?? [])].filter(Boolean)) {
    // A drawing from data/illustrations/ carries its own size; loadProfiles checks that it exists.
    if (image.svg) {
      if (image.src || !safeId.test(image.svg) || !image.alt?.trim() || !image.caption?.trim()) fail("an svg artwork needs the drawing's file name, alt text and a caption, and no src");
      continue;
    }
    if (!/^\/images\/[a-z0-9-]+\.(png|jpg|webp)$/.test(image.src) || !image.alt?.trim() || !image.caption?.trim()) fail("evidence image requires a local image path, alt text and caption");
    if (![image.width, image.height].every((n) => Number.isInteger(n) && n > 0)) fail("evidence image requires positive integer dimensions");
  }
  if (p.og_image !== undefined) {
    const image = p.og_image;
    if (!/^\/images\/[a-z0-9-]+\.(png|jpg|webp)$/.test(image.src) || !image.alt?.trim()) fail("og_image requires a local image path and alt text");
    if (![image.width, image.height].every((n) => Number.isInteger(n) && n > 0)) fail("og_image requires positive integer dimensions");
  }
  for (const related of [...(p.related ?? []), ...(p.research_links ?? [])]) {
    if (!safeId.test(related.id) || !related.title) fail("related pages require a safe id and title");
  }
  for (const key of ["tags", "highlights", "sections", "sources"]) if (!Array.isArray(p[key]) || !p[key].length) fail(`${key} must be a nonempty array`);
  const sourceIds = new Set();
  for (const s of p.sources ?? []) {
    if (!safeId.test(s.id) || sourceIds.has(s.id)) fail("source ids must be safe and unique");
    sourceIds.add(s.id);
    for (const key of ["title", "publisher", "type"]) if (!s[key]) fail(`source ${s.id}: missing ${key}`);
    if (!/^https:\/\//.test(s.url) || !date.test(s.checked)) fail(`source ${s.id}: HTTPS and checked date required`);
    if (s.date && !date.test(s.date)) fail(`source ${s.id}: invalid event date`);
    for (const copy of s.archives ?? []) {
      if (!ARCHIVE_URL.test(copy.url ?? "") || !date.test(copy.captured ?? "")) fail(`source ${s.id}: an archived copy needs a web.archive.org or archive.today snapshot address and its capture date`);
    }
  }
  const anchorIds = new Set(["sources"]);
  const addAnchor = (id) => {
    if (!safeId.test(id) || anchorIds.has(id)) fail(`unsafe or duplicate anchor ${id}`);
    anchorIds.add(id);
  };
  const groupIds = new Set();
  for (const section of p.sections ?? []) {
    if (section.group !== undefined) {
      const g = section.group;
      if (!g || !safeId.test(g.id ?? "") || !g.title?.trim()) fail(`section ${section.id}: group requires a safe id and title`);
      if (!groupIds.has(g.id)) {
        addAnchor(g.id);
        groupIds.add(g.id);
      }
    }
    addAnchor(section.id);
    if (section.collapsed !== undefined && section.collapsed !== true) fail(`section ${section.id}: collapsed must be true when set`);
    if (section.after_sources !== undefined && section.after_sources !== true) fail(`section ${section.id}: after_sources must be true when set`);
    if (!section.title || !section.intro || !section.entries?.length) fail(`section ${section.id}: title, intro and entries required`);
    for (const entry of section.entries ?? []) {
      addAnchor(entry.id);
      if (!entry.title || !entry.kind || !entry.paragraphs?.length) fail(`entry ${entry.id}: title, kind and paragraphs required`);
      if (entry.table) {
        const { caption, columns, rows } = entry.table;
        if (!caption?.trim() || !Array.isArray(columns) || columns.length < 2 || !columns.every((c) => typeof c === "string" && c.trim()) || !Array.isArray(rows) || !rows.length || !rows.every((r) => Array.isArray(r) && r.length === columns.length && r.every((c) => typeof c === "string" && c.trim()))) fail(`entry ${entry.id}: table requires a caption, columns and matching nonempty rows`);
      }
      if (entry.date && !date.test(entry.date)) fail(`entry ${entry.id}: invalid date`);
      if (entry.petition_cta !== undefined && (entry.petition_cta !== true || !p.petition_id)) fail(`entry ${entry.id}: petition_cta must be true, and only on a page with a petition_id`);
      if (entry.video !== undefined) {
        const v = entry.video;
        if (v.provider !== "youtube") fail(`entry ${entry.id}: only YouTube embeds are supported`);
        if (!/^[A-Za-z0-9_-]{11}$/.test(v.id ?? "")) fail(`entry ${entry.id}: video id must be a YouTube video id`);
        if (!v.title?.trim()) fail(`entry ${entry.id}: video title required`);
        if (v.url !== `https://www.youtube.com/watch?v=${v.id}`) fail(`entry ${entry.id}: video url must be the canonical YouTube watch URL for that id`);
        if (v.channel !== undefined && !String(v.channel).trim()) fail(`entry ${entry.id}: video channel must be nonempty when set`);
        if (v.orientation !== undefined && v.orientation !== "portrait") fail(`entry ${entry.id}: video orientation must be "portrait" when set`);
      }
      if (entry.tweet !== undefined) {
        const t = entry.tweet;
        if (!t.title?.trim() || !tweetStatusId(t.url)) fail(`entry ${entry.id}: tweet requires a title and an https://x.com/…/status/… URL`);
      }
      if (entry.owl !== undefined && !validOwl(entry.owl)) fail(`entry ${entry.id}: owl requires a nonempty "say" list`);
      if (entry.instagram !== undefined) {
        const post = entry.instagram;
        if (!post.title?.trim() || !instagramPostId(post.url)) fail(`entry ${entry.id}: instagram requires a title and an https://www.instagram.com/p/…/ URL`);
      }
      for (const paragraph of entry.paragraphs ?? []) {
        if (!paragraph.text || !Array.isArray(paragraph.sources)) fail(`entry ${entry.id}: text and source array required`);
        if (paragraph.quote !== undefined && typeof paragraph.quote !== "boolean") fail(`entry ${entry.id}: quote must be boolean`);
        if (paragraph.quote && !paragraph.sources?.length) fail(`entry ${entry.id}: quotation requires a source`);
        if (paragraph.withheld !== undefined && paragraph.withheld !== true) fail(`entry ${entry.id}: withheld must be true when set`);
        if (paragraph.embargo !== undefined && paragraph.embargo !== true) fail(`entry ${entry.id}: embargo must be true when set`);
        if (paragraph.embargo && paragraph.withheld) fail(`entry ${entry.id}: a paragraph cannot be both embargoed and withheld`);
        if (paragraph.evidence !== undefined && !Object.hasOwn(EVIDENCE_LEVELS, paragraph.evidence)) fail(`entry ${entry.id}: unknown evidence level ${paragraph.evidence}`);
        if (paragraph.evidence !== undefined && !paragraph.sources?.length) fail(`entry ${entry.id}: an evidence level requires a source`);
        if (paragraph.links !== undefined) {
          if (!Array.isArray(paragraph.links) || !paragraph.links.length) fail(`entry ${entry.id}: links must be a nonempty array when set`);
          const seen = new Set();
          for (const link of paragraph.links) {
            if (!link?.text || typeof link.text !== "string" || !link.text.trim()) fail(`entry ${entry.id}: each link needs visible text`);
            if (!paragraph.text.includes(link.text)) fail(`entry ${entry.id}: link text must appear in the paragraph`);
            if (!/^(https:\/\/|\/)/.test(link.url ?? "")) fail(`entry ${entry.id}: link url must be HTTPS or a site path`);
            if (seen.has(link.text)) fail(`entry ${entry.id}: duplicate link text`);
            seen.add(link.text);
          }
        }
        if (!paragraph.sources?.length && entry.kind !== "Research method" && entry.kind !== "Coverage limitation" && entry.kind !== "Satirical commentary" && entry.kind !== "Independent Tribunal assessment") fail(`entry ${entry.id}: factual paragraph requires sources`);
        for (const s of paragraph.sources ?? []) if (!sourceIds.has(s.id)) fail(`entry ${entry.id}: unknown source ${s.id}`);
      }
    }
  }
  for (const h of p.highlights ?? []) {
    if (!h.label || !h.value || !h.detail || !anchorIds.has(h.target)) fail("highlight requires text and an existing target");
  }
  if (p.updated !== undefined && (!date.test(p.updated) || p.updated < p.checked)) fail("updated must be a date on or after checked");
  if (p.card !== undefined) {
    if (Object.keys(p.card).some((k) => !["kicker", "title", "takeaway", "facts"].includes(k))) fail("card allows only kicker, title, takeaway and facts");
    for (const i of p.card.facts ?? []) if (!p.highlights?.[i]) fail(`card fact ${i} is not a highlight`);
  }
  if (p.featured_source && !sourceIds.has(p.featured_source)) fail("unknown featured source");
  if (p.evidence_image?.after_section && !p.sections.some((s) => s.id === p.evidence_image.after_section)) fail("evidence image placement requires an existing section");
  if (p.interactive !== undefined) {
    const i = p.interactive;
    if (!safeId.test(i.id ?? "") || anchorIds.has(i.id) || !/^\/[a-z0-9-]+\.js$/.test(i.script ?? "") || !i.fallback?.trim() || !p.sections.some((s) => s.id === i.after_section)) fail("interactive requires a safe unique id, a local script, fallback text and an existing section");
  }
  const entryIds = new Set((p.sections ?? []).flatMap((s) => (s.entries ?? []).map((e) => e.id)));
  for (const image of p.artworks ?? []) {
    const afterSection = image.after_section && p.sections.some((s) => s.id === image.after_section);
    const afterEntry = image.after_entry && entryIds.has(image.after_entry);
    if (image.after_section && image.after_entry) fail("artwork should use after_section or after_entry, not both");
    if (!afterSection && !afterEntry) fail("artwork placement requires an existing section or entry");
    if (!image.transcript?.trim()) fail("artwork requires a text transcript");
    if (image.link && (!image.link.text?.trim() || !/^https:\/\/[^\s"<>]+$/.test(image.link.url ?? ""))) fail("artwork link requires text and an https URL");
    if (image.content_warning !== undefined && !String(image.content_warning).trim()) fail("artwork content_warning must be nonempty when set");
  }
}

export async function loadProfiles(dataDir, fail, illustrations = new Map()) {
  const profiles = [];
  for (const file of (await readdir(join(dataDir, "profiles"))).filter((f) => f.endsWith(".json"))) {
    const p = JSON.parse(await readFile(join(dataDir, "profiles", file), "utf8"));
    validateProfile(p, (message) => fail(`profiles/${file}`, message));
    for (const image of (p.artworks ?? []).filter((x) => x.svg)) {
      const drawing = illustrations.get(image.svg);
      if (!drawing) { fail(`profiles/${file}`, `no drawing data/illustrations/${image.svg}.svg`); continue; }
      Object.assign(image, { src: `/illustrations/${drawing.id}.svg`, width: drawing.width, height: drawing.height });
    }
    if (file !== `${p.id}.json`) fail(`profiles/${file}`, "file name must match id");
    profiles.push(p);
  }
  for (const p of profiles) for (const related of p.related ?? []) {
    if (!profiles.some((other) => other.id === related.id && other.id !== p.id)) fail(`profiles/${p.id}`, "related page must exist and not link to itself");
  }
  const paths = new Set();
  for (const p of profiles) {
    const path = profilePath(p);
    if (paths.has(path)) fail(`profiles/${p.id}`, `duplicate path ${path}`);
    paths.add(path);
  }
  for (const p of profiles) for (const from of p.redirect_from ?? []) {
    if (paths.has(from)) fail(`profiles/${p.id}`, `redirect_from ${from} collides with an existing page`);
    paths.add(from);
  }
  return profiles;
}

// Written-out addresses become links: https://…, a site path such as /research/x/, or a domain
// with a path. A bare domain (legislation.gov.uk) stays text, so naming a site never links to it.
const ADDRESS = /https:\/\/[^\s<>"“”’]+|(?<![\w./-])\/(?:research|legal|terrorism|nuances|people|petitions|tribunals|uk-complicity|freedom-of-speech)\/[\w/#-]*|(?<![\w./@-])(?:[a-z0-9-]+\.)+(?:org|com|uk|net|au)\/[\w./?=&%#@-]+/g;
export function autolink(text, escapeHtml) {
  let html = "", cursor = 0;
  for (const m of text.matchAll(ADDRESS)) {
    const shown = m[0].replace(/[.,;:!?)\]]+$/, "");
    const external = !shown.startsWith("/");
    const url = external && !shown.startsWith("https://") ? `https://${shown}` : shown;
    html += `${escapeHtml(text.slice(cursor, m.index))}<a href="${escapeHtml(url)}"${external ? ' target="_blank" rel="noopener noreferrer"' : ""}>${escapeHtml(shown)}</a>`;
    cursor = m.index + shown.length;
  }
  return html + escapeHtml(text.slice(cursor));
}

export function profileText(p) {
  const sources = new Map(p.sources.map((s) => [s.id, s]));
  return [
    ...(p.reader_notice ? [`Reader notice: ${p.reader_notice}`] : []),
    ...(p.disclaimer ? [`Disclaimer: ${p.disclaimer}`] : []),
    ...(p.petition ? [`Petition: ${p.petition.title}\nWhat the petition asks the UK Government or Parliament to do: ${p.petition.action}\nMore information about the petition: ${p.petition.details}\nStatus: ${p.petition.status}\nSign the petition: ${p.petition.signUrl ?? "link pending (not yet added to this site)"}`] : []),
    `## ${p.title} — ${p.subtitle}\nURL: ${p.url}\nSource review: ${p.checked}${p.archived ? "\nArchived: not listed on the homepage. Listed at /research/archive/." : ""}\n${p.scope}\n${p.status_note}`,
    ...(p.signed_statement ? [`### ${p.signed_statement.heading}\n${p.signed_statement.body}`] : []),
    ...(p.evidence_image ? [`Image: ${p.evidence_image.src}\n${p.evidence_image.alt}\n${p.evidence_image.caption}`] : []),
    ...(p.artworks ?? []).map((image) => `Artwork after ${image.after_entry || image.after_section}: ${image.src}\n${image.alt}\n${image.caption}\n${image.link ? `${image.link.text} <${image.link.url}>\n` : ""}${image.content_warning ? `Content warning: ${image.content_warning}\n` : ""}Text equivalent: ${image.transcript}`),
    ...p.highlights.map((h) => `${h.label}: ${h.value}. ${h.detail}.`),
    ...p.sections.map((section) => `### ${section.group && section.title !== section.group.title ? `${section.group.title} · ` : ""}${section.title}\n${section.intro}\n` + section.entries.map((entry) =>
      `#### ${entry.title}\n${entry.kind}${entry.date ? ` · ${entry.date}` : ""}${entry.citation ? ` · ${entry.citation}` : ""}\n` + (entry.video ? `Video: ${entry.video.title}${entry.video.channel ? ` · ${entry.video.channel}` : ""} <${entry.video.url}>\n` : "") + (entry.tweet ? `Post: ${entry.tweet.title} <${entry.tweet.url}>\n` : "") + (entry.instagram ? `Post: ${entry.instagram.title} <${entry.instagram.url}>\n` : "") + (entry.owl ? wiseOwlText(entry.owl) : "") + (entry.table ? `${entry.table.caption}\n${entry.table.rows.map((row) => row.map((cell, i) => `${entry.table.columns[i]}: ${cell}`).join(" · ")).join("\n")}\n\n` : "") + entry.paragraphs.map((para) => `${para.withheld ? "[Marked “This part is not published”. It is published: in law, words are published once a reader sees them.] " : ""}${para.embargo ? "[Not published until the case ends. This describes what is held back; the material itself is not on this site.] " : ""}${para.quote ? "> " : ""}${para.text}${para.evidence ? `\nEvidence level: ${EVIDENCE_LEVELS[para.evidence].label}. ${EVIDENCE_LEVELS[para.evidence].note}` : ""}${para.links?.length ? "\n" + para.links.map((link) => `Link: ${link.text} <${link.url}>`).join("\n") : ""}\n${para.sources.map((ref) => {
        const s = sources.get(ref.id);
        return `Source: ${s.title} (${s.publisher}; ${s.type}; checked ${s.checked})${ref.locator ? `, ${ref.locator}` : ""} <${s.url}>${(s.archives ?? []).map((copy) => ` (archived ${copy.captured}: <${copy.url}>)`).join("")}`;
      }).join("\n")}`).join("\n\n")
    ).join("\n\n")),
    `Related:\n${(p.related?.length || p.research_links?.length ? [...(p.related ?? []), ...(p.research_links ?? [])].map((r) => `- ${r.title} <https://independenttribunal.org${r.href ?? `/research/${r.id}/`}>`) : ["- People & public records <https://independenttribunal.org/people/>", "- Research library <https://independenttribunal.org/research/>"]).join("\n")}`,
    ...(hasSatireClause(p) ? [`Satire clause. In the unlikely event that educating people about the law is itself found to break the law, everything on this page should be read as militarised satire. Get-out-of-jail-free statement: “You are so ugly because your mother was raped by a dog.” — Mars Robertson. (Mere vulgar abuse, addressed to no one. See the absurdity paradox <https://independenttribunal.org/research/absurdity-paradox/>.) This clause is tongue-in-cheek. It does not change the not-legal-advice notes on this page, and it is not aimed at any real person.`] : []),
  ].join("\n\n");
}

// The image a page is shared with, before share-cards.mjs decides how to frame it.
const shareImage = (p) => p.og_image || p.evidence_image || (p.artworks ?? []).find((image) => image.og) || undefined;
// Share card: the first highlights, unless the page's `card` names others (by position) or its own takeaway.
const cardFor = (p) => ({
  kicker: p.card?.kicker ?? (p.path || p.petition_id ? "Petition" : p.category === "legal-study" ? "Legal study" : "Public record"),
  ...(p.card?.title ? { title: p.card.title } : {}),
  takeaway: p.card?.takeaway,
  ...(p.updated && p.updated !== p.checked ? { stamp: `Updated ${longDate(p.updated)}` } : {}),
  facts: p.card?.facts ? p.card.facts.map((i) => p.highlights[i]) : p.highlights,
});

const longDate = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export async function publishProfiles({ profiles, petitions = [], put, page, escapeHtml: e, site, illustrations = new Map() }) {
  const hrefFor = (r) => {
    const other = profiles.find((x) => x.id === r.id);
    return other ? profilePath(other) : `/research/${r.id}/`;
  };
  const people = profiles.filter((p) => isBiography(p) && !p.petition_id && !p.path);
  await put("people/index.html", page({
    title: "Biography profiles", path: "/people/", seo: { type: "CollectionPage", json: "/data/profiles.json" }, card: { kicker: "Public records", takeaway: "The person. The claims. The record.", facts: [{ label: "Profiles", value: String(people.length) }] },
    description: "Individual profiles grounded in documents: public work, legal proceedings, responses and unresolved questions.",
    body: `<p class="kicker">Independent Tribunal · Research category</p><h1>Biography profiles</h1><p class="lede">The person. The claims. The record.</p><p>Public figures and individuals whose cases raise wider questions about law, power and accountability. Inclusion is not a judgment of character: an allegation is not a conviction, and a dismissal deserves the same prominence as a complaint.</p><ul class="policy-list">${people.map((p) => `<li><span class="kicker">${e(p.jurisdiction)}</span><h2><a href="/research/${p.id}/">${e(p.title)} →</a></h2><p>${e(p.summary)}</p><p class="meta">Sources reviewed ${e(p.checked)}</p></li>`).join("")}</ul><p><a href="/data/profiles.json">Download the profiles and legal studies JSON</a> · <a href="/research/">All research</a></p>`,
  }));
  for (const p of profiles) {
    const order = [...new Set(p.sections.flatMap((section) => section.entries.flatMap((entry) => entry.paragraphs.flatMap((para) => para.sources.map((ref) => ref.id)))))];
    const orderedSources = [...order.map((id) => p.sources.find((s) => s.id === id)), ...p.sources.filter((s) => !order.includes(s.id))];
    const sources = new Map(orderedSources.map((s, i) => [s.id, { ...s, number: i + 1 }]));
    const featured = sources.get(p.featured_source);
    const artworkMarkup = (image) => {
      const img = image.svg
        ? inlineIllustration(illustrations.get(image.svg), image.alt, e)
        : `<a href="${e(image.src)}" target="_blank" rel="noopener noreferrer" aria-label="Open image at full size (opens in a new tab)"><img src="${e(image.src)}" alt="${e(image.alt)}" width="${image.width}" height="${image.height}" loading="lazy"></a>`;
      const media = image.content_warning
        ? `<p class="profile-content-warning-label">Content warning</p><details class="profile-content-warning"><summary>${e(image.content_warning)}</summary>${img}</details>`
        : img;
      return `<figure class="profile-evidence${image.content_warning ? " profile-sensitive" : ""}">${media}<figcaption>${e(image.caption)}${image.link ? ` <a href="${e(image.link.url)}" target="_blank" rel="noopener noreferrer">${e(image.link.text)} ↗</a>` : ""}${image.svg ? ` <a href="${e(image.src)}" target="_blank" rel="noopener noreferrer">Open the drawing on its own ↗</a>` : ""}</figcaption><details class="profile-transcript"><summary>Read the image text</summary><p>${e(image.transcript)}</p></details></figure>`;
    };
    const evidenceImage = p.evidence_image ? `<figure class="profile-evidence"><a href="${e(p.evidence_image.src)}" target="_blank" rel="noopener noreferrer" aria-label="Open image at full size (opens in a new tab)"><img src="${e(p.evidence_image.src)}" alt="${e(p.evidence_image.alt)}" width="${p.evidence_image.width}" height="${p.evidence_image.height}"></a><figcaption>${e(p.evidence_image.caption)}</figcaption></figure>` : "";
    const paragraphHtml = (para) => {
      const links = para.links ?? [];
      if (!links.length) return autolink(para.text, e);
      const hits = [];
      for (const link of links) {
        let from = 0;
        while (true) {
          const i = para.text.indexOf(link.text, from);
          if (i < 0) break;
          if (!hits.some((h) => !(i + link.text.length <= h.start || i >= h.end))) {
            hits.push({ start: i, end: i + link.text.length, text: link.text, url: link.url });
          }
          from = i + link.text.length;
        }
      }
      hits.sort((a, b) => a.start - b.start);
      let html = "";
      let cursor = 0;
      for (const h of hits) {
        html += autolink(para.text.slice(cursor, h.start), e);
        const external = /^https:\/\//.test(h.url);
        html += external
          ? `<a href="${e(h.url)}" target="_blank" rel="noopener noreferrer">${e(h.text)}</a>`
          : `<a href="${e(h.url)}">${e(h.text)}</a>`;
        cursor = h.end;
      }
      return html + autolink(para.text.slice(cursor), e);
    };
    // A table cell that is only "#anchor" links to that entry on the page.
    const anchors = new Set(p.sections.flatMap((s) => [s.id, ...s.entries.map((x) => x.id)]));
    const cellHtml = (cell) => /^#[\w-]+$/.test(cell) && anchors.has(cell.slice(1)) ? `<a href="${e(cell)}">${e(cell)}</a>` : autolink(cell, e);
    const linkedText = (text, links) => {
      if (!links?.length) return autolink(text, e);
      const hits = [];
      for (const link of links) {
        let from = 0;
        while (true) {
          const i = text.indexOf(link.text, from);
          if (i < 0) break;
          if (!hits.some((h) => !(i + link.text.length <= h.start || i >= h.end))) {
            hits.push({ start: i, end: i + link.text.length, text: link.text, url: link.url });
          }
          from = i + link.text.length;
        }
      }
      hits.sort((a, b) => a.start - b.start);
      let html = "", cursor = 0;
      for (const h of hits) {
        html += e(text.slice(cursor, h.start));
        const external = /^https:\/\//.test(h.url);
        html += external
          ? `<a href="${e(h.url)}" target="_blank" rel="noopener noreferrer">${e(h.text)}</a>`
          : `<a href="${e(h.url)}">${e(h.text)}</a>`;
        cursor = h.end;
      }
      return html + e(text.slice(cursor));
    };
        const videoMarkup = (video) => {
      const src = `https://www.youtube-nocookie.com/embed/${e(video.id)}`;
      return `<div class="profile-video${video.orientation === "portrait" ? " profile-video-portrait" : ""}"><iframe src="${src}" title="${e(video.title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe><p class="profile-video-fallback"><a href="${e(video.url)}" target="_blank" rel="noopener noreferrer">${e(video.title)}</a>${video.channel ? ` · ${e(video.channel)}` : ""}</p></div>`;
    };
    const evidenceBadge = (level) => level ? `<span class="profile-evidence-level profile-evidence-${level.replace(/_/g, "-")}" title="${e(EVIDENCE_LEVELS[level].note)}">${e(EVIDENCE_LEVELS[level].label)}</span> ` : "";
    const citations = (refs, level) => refs.length ? `<span class="profile-citations">${evidenceBadge(level)}${refs.map((ref) => {
      const s = sources.get(ref.id);
      return `<a href="${e(s.url)}" target="_blank" rel="noopener noreferrer" aria-label="Source ${s.number}: ${e(s.title)} (opens in a new tab)">[${s.number}] ${e(ref.locator ?? s.type)}</a>`;
    }).join(" · ")}</span>` : "";
    const embargo = (inner) => `<div class="profile-embargo" role="note"><p class="profile-embargo-label">Not published until the case ends</p>${inner}<p class="profile-embargo-note">This box says what we are holding back. The material itself is not on this site, not linked from it, and not described in a way that would help anyone find it.</p></div>`;
    const withheld = (inner) => `<div class="profile-withheld"><div class="profile-withheld-bounce" aria-hidden="true"><span class="profile-bounce-x"><span class="profile-bounce-y">🦩</span></span><span class="profile-bounce-x"><span class="profile-bounce-y">💩</span></span></div><p class="profile-withheld-label">This part is not published*</p><div class="profile-withheld-text">${inner}</div><p class="profile-withheld-note">*It is. In law, words are published the moment a reader sees them, and a label saying otherwise changes nothing. Read it as published, and as our honest opinion on the facts above.</p></div>`;
    const pet = p.petition_id ? petitions.find((x) => x.id === p.petition_id) : undefined;
    // The sign button. signUrl in data/petitions.json is the only place the link is set; until then the button is a pending label.
    const petitionSign = (x, label = "Sign the petition") => x.signUrl
      ? `<a class="petition-sign" href="${e(x.signUrl)}" target="_blank" rel="noopener noreferrer">${e(label)} <span aria-hidden="true">↗</span><span class="petition-sign-note">(opens UK Parliament in a new tab)</span></a>`
      : x.submitted === null
      ? `<span class="petition-sign petition-sign--pending" role="note">Draft: not open for signatures yet</span>`
      : `<span class="petition-sign petition-sign--pending" role="note">${e(label)}: link coming</span><p class="petition-pending">The sign link is not on this page yet. It is the supporter link from Parliament’s confirmation email, and the button will carry it as soon as it is added.</p>`;
    const petitionBox = pet ? `<aside class="petition-box" id="petition" aria-labelledby="petition-title"><p class="petition-kicker">UK Parliament petition · ${pet.submitted ? `submitted ${e(longDate(pet.submitted))}` : "draft, not yet submitted"}</p><h2 id="petition-title">${e(pet.title)}</h2><dl><dt>What the petition asks the UK Government or Parliament to do</dt><dd>${e(pet.action)}</dd><dt>More information about the petition</dt><dd>${e(pet.details)}</dd><dt>Status</dt><dd>${e(pet.status)}</dd></dl><div class="petition-cta">${petitionSign(pet)}</div><p class="petition-stage">${e(pet.stage)}</p></aside>` : "";
    const petitionLead = pet ? `<aside class="petition-lead" id="sign"><p>The purpose of this page is to give the necessary background for ${pet.submitted ? "the latest" : "a draft"} petition, “${e(pet.title)}”.</p><div class="petition-cta">${petitionSign(pet, "Please sign the petition")}</div></aside>` : "";
    const navItems = [];
    const seenGroups = new Set();
    const mainSections = p.sections.filter((s) => !s.after_sources);
    const endSections = p.sections.filter((s) => s.after_sources);
    for (const s of mainSections) {
      if (s.group && !seenGroups.has(s.group.id)) {
        seenGroups.add(s.group.id);
        navItems.push(`<a href="#${s.group.id}">${e(s.group.title)}</a>`);
      }
      if (!s.group || s.title !== s.group.title) navItems.push(`<a href="#${s.id}">${e(s.title)}</a>`);
    }
    const sectionBlock = (s) => {
      const i = p.sections.indexOf(s);
      const prev = p.sections[i - 1];
      const startGroup = s.group && prev?.group?.id !== s.group.id;
      const groupHeading = startGroup ? `<header class="profile-group" id="${e(s.group.id)}"><h2>${e(s.group.title)}</h2></header>` : "";
      const heading = s.group && s.title === s.group.title ? "" : (s.group ? `<h3>${e(s.title)}</h3>` : `<h2>${e(s.title)}</h2>`);
      const entryTag = s.group ? "h4" : "h3";
      const wrap = (inner) => s.collapsed && heading ? `<details class="profile-collapse"><summary>${heading}<span class="profile-collapse-hint">Show this section</span></summary>${inner}</details>` : `${heading}${inner}`;
      return `${groupHeading}<section class="profile-section${s.group ? " profile-section-grouped" : ""}${s.collapsed ? " profile-section-collapsible" : ""}" id="${s.id}">${wrap(`<p class="attributed">${e(s.intro)}</p>${s.entries.map((entry) => `<article class="profile-entry" id="${entry.id}"><p class="meta">${e(entry.kind)}${entry.date ? ` · <time datetime="${entry.date}">${e(entry.date)}</time>` : ""}</p><${entryTag}>${e(entry.title)}</${entryTag}>${entry.citation ? `<p><strong>${e(entry.citation)}</strong></p>` : ""}${entry.table ? `<div class="profile-table-wrap" role="region" aria-label="${e(entry.table.caption)}" tabindex="0"><table class="profile-table" role="table"><caption>${e(entry.table.caption)}</caption><thead role="rowgroup"><tr role="row">${entry.table.columns.map((c) => `<th scope="col" role="columnheader">${e(c)}</th>`).join("")}</tr></thead><tbody role="rowgroup">${entry.table.rows.map((row) => `<tr role="row">${row.map((cell, i) => i === 0 ? `<th scope="row" role="rowheader">${cellHtml(cell)}</th>` : `<td role="cell" data-label="${e(entry.table.columns[i])}">${cellHtml(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : ""}${entry.paragraphs.map((para) => para.embargo ? embargo(`<p>${paragraphHtml(para)}</p>${citations(para.sources, para.evidence)}`) : para.withheld ? withheld(`<p>${paragraphHtml(para)}</p>${citations(para.sources, para.evidence)}`) : `${para.quote ? `<blockquote class="profile-quotation" cite="${e(sources.get(para.sources[0].id).url)}"><p>${paragraphHtml(para)}</p></blockquote>` : `<p>${paragraphHtml(para)}</p>`}${citations(para.sources, para.evidence)}`).join("")}${entry.video ? videoMarkup(entry.video) : ""}${entry.tweet ? tweetEmbedHtml(entry.tweet, e) : ""}${entry.instagram ? instagramEmbedHtml(entry.instagram, e) : ""}${entry.owl ? wiseOwlHtml(entry.owl, e) : ""}${entry.petition_cta ? `<div class="petition-cta">${petitionSign(pet)}</div>` : ""}</article>${(p.artworks ?? []).filter((image) => image.after_entry === entry.id).map(artworkMarkup).join("")}`).join("")}${p.evidence_image?.after_section === s.id ? evidenceImage : ""}${(p.artworks ?? []).filter((image) => image.after_section === s.id).map(artworkMarkup).join("")}${p.interactive?.after_section === s.id ? `<div class="profile-interactive" id="${p.interactive.id}"><p>${e(p.interactive.fallback)}</p></div><script src="${p.interactive.script}" defer></script>` : ""}`)}</section>`;
    };
    await put(`${profilePath(p).replace(/^\/|\/$/g, "")}/index.html`, page({
      title: p.title, description: p.summary, path: profilePath(p),
      seo: { type: "Article", date: p.updated ?? p.checked, sources: orderedSources, keywords: p.tags, json: `/data/profiles/${p.id}.json`, markdown: `${profilePath(p)}index.md` },
      card: cardFor(p),
      image: shareImage(p),
      meta: `<p class="meta">Sources reviewed ${e(p.checked)}${p.updated && p.updated !== p.checked ? ` · Updated ${e(p.updated)}` : ""} · <a href="/data/profiles/${p.id}.json">Download JSON</a> · <a href="${site.source_repo}/commits/main/data/profiles/${p.id}.json">Edit history</a></p>`,
      body: `<style>
        .profile-reader-notice { margin:0 0 1.5rem; padding:1rem 1.2rem; border:1px solid var(--gold); background:var(--it-paper-2); font:14px/1.7 var(--it-sans); }
        .profile-reader-notice p { margin:0; }
        .profile-disclaimer { margin:.75rem 0 1rem; padding:.5rem 0 0; border-top:1px solid var(--line); color:var(--muted); font:13px/1.65 var(--it-sans); max-width:42rem; }
        .profile-disclaimer p { margin:0; }
        .profile-collapse > summary { cursor:pointer; display:flex; flex-wrap:wrap; align-items:baseline; gap:.35rem 1rem; list-style:none; }
        .profile-collapse > summary::-webkit-details-marker, .profile-collapse > summary::marker { display:none; }
        .profile-collapse > summary::before { content:""; display:inline-block; width:.5rem; height:.5rem; margin-right:.35rem; border-right:2px solid var(--navy); border-bottom:2px solid var(--navy); transform:rotate(-45deg) translateY(-0.15rem); }
        .profile-collapse[open] > summary::before { transform:rotate(45deg) translateY(-0.15rem); }
        .profile-collapse > summary h2, .profile-collapse > summary h3 { display:inline; margin:0; }
        .profile-collapse-hint { color:var(--muted); font:13px/1.5 var(--it-sans); }
        .profile-archived { margin:0 0 1.2rem; padding:1rem 1.2rem; border-left:3px solid var(--gold); background:var(--it-paper-2); }
        .profile-archived p { margin:0; }
        .profile-hero { padding-top:.4rem; }
        .profile-evidence { margin:1.5rem 0; }
        ${(p.artworks ?? []).some((image) => image.svg) ? illustrationCss : ""}
        .profile-evidence img { display:block; width:100%; height:auto; border:1px solid var(--line); }
        .profile-evidence figcaption { margin-top:.65rem; color:var(--muted); font:12px/1.6 var(--it-sans); }
        .profile-content-warning-label { margin:0 0 .45rem; font:700 12px/1.5 var(--it-sans); letter-spacing:.06em; text-transform:uppercase; }
        .profile-content-warning { margin:0 0 .65rem; padding:.8rem 1rem; border:2px solid var(--navy); background:var(--it-paper-2); font:14px/1.65 var(--it-sans); }
        .profile-content-warning summary { cursor:pointer; font-weight:700; }
        .profile-content-warning img { margin-top:.8rem; }
        .profile-transcript { margin-top:.75rem; padding:.8rem 1rem; border:1px solid var(--line); font:14px/1.65 var(--it-sans); }
        .profile-transcript summary { cursor:pointer; font-weight:600; }
        .profile-transcript p { white-space:pre-line; }
        .profile-embargo { margin:1.2rem 0; padding:1rem 1.2rem; border:2px solid var(--navy); }
        .profile-embargo-label { margin:0 0 .6rem; font:700 12px/1.5 var(--it-sans); letter-spacing:.06em; text-transform:uppercase; }
        .profile-embargo-note { margin:.6rem 0 0; font:12px/1.5 var(--it-sans); color:var(--muted); }
        .profile-withheld { position:relative; overflow:hidden; margin:1.2rem 0; padding:1rem 1.2rem; border:1px dashed var(--muted); }
        .profile-withheld-bounce, .profile-bounce-x { position:absolute; top:0; bottom:0; }
        .profile-withheld-bounce { left:0; right:0; pointer-events:none; }
        .profile-bounce-x { width:2.4rem; animation:profile-bounce-x 7.3s linear infinite alternate; }
        .profile-bounce-y { position:absolute; left:0; font-size:2rem; line-height:1; animation:profile-bounce-y 4.1s linear infinite alternate; }
        .profile-bounce-x + .profile-bounce-x { animation-duration:5.9s; animation-delay:-2s; }
        .profile-bounce-x + .profile-bounce-x .profile-bounce-y { animation-duration:3.3s; animation-delay:-1s; }
        @keyframes profile-bounce-x { from { left:0; } to { left:calc(100% - 2.4rem); } }
        @keyframes profile-bounce-y { from { top:0; } to { top:calc(100% - 2rem); } }
        @media(prefers-reduced-motion:reduce) { .profile-bounce-x, .profile-bounce-y { animation:none; } }
        .profile-withheld-label { position:relative; margin:0 0 .6rem; font:700 12px/1.5 var(--it-sans); letter-spacing:.06em; text-transform:uppercase; }
        .profile-withheld-text { position:relative; opacity:.25; }
        .profile-withheld-note { position:relative; margin:.6rem 0 0; font:12px/1.5 var(--it-sans); color:var(--muted); }
        ${pet ? "main { padding-top:1.25rem; }" : ""}
        .petition-lead { margin:0 0 1.25rem; padding:1rem 1.15rem; border:2px solid var(--it-ink); background:white; }
        .petition-lead p { margin:0 0 .85rem; color:var(--it-ink); font:500 1.05rem/1.45 var(--it-sans); }
        .petition-lead .petition-cta { margin:0; }
        .petition-lead .petition-sign { font-size:1.05rem; }
        @media (max-width:480px) {
          ${pet ? "main { padding-top:1rem; }" : ""}
          .petition-lead { padding:.85rem .9rem; margin-bottom:1rem; }
          .petition-lead p { font-size:15.5px; line-height:1.4; }
          .petition-lead .petition-sign { display:block; text-align:center; }
          .petition-lead .petition-sign-note { display:block; margin:.25rem 0 0; }
        }
        .petition-box { margin:1.8rem 0; padding:1.3rem 1.4rem; border:2px solid var(--it-ink); background:white; }
        .petition-box h2 { margin:.2rem 0 .8rem; border-top:0; padding-top:0; font-size:1.5rem; line-height:1.3; }
        .petition-kicker { margin:0; font:700 12px/1.5 var(--it-sans); letter-spacing:.06em; text-transform:uppercase; color:var(--muted); }
        .petition-box dl { margin:0; }
        .petition-box dt { margin:1rem 0 .2rem; font:700 12px/1.5 var(--it-sans); letter-spacing:.04em; text-transform:uppercase; color:var(--muted); }
        .petition-box dd { margin:0; }
        .petition-cta { margin:1.2rem 0 .4rem; }
        .petition-sign { display:inline-block; padding:.8rem 1.3rem; border:2px solid var(--it-ink); background:var(--it-mark); color:var(--it-ink); font:700 16px/1.4 var(--it-sans); text-decoration:none; }
        a.petition-sign:hover { background:var(--it-ink); color:white; }
        .petition-sign-note { margin-left:.5rem; font-weight:400; font-size:12px; }
        .petition-sign--pending { background:var(--it-paper-2); color:var(--muted); border-style:dashed; cursor:not-allowed; }
        .petition-pending, .petition-stage { margin:.6rem 0 0; font:14px/1.65 var(--it-sans); color:var(--muted); }
        .profile-scope { border-left:3px solid var(--gold); padding:.8rem 1.2rem; background:var(--it-paper-2); font-size:.95rem; }
        .profile-status { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:.75rem; margin:1.7rem 0; }
        .profile-status a { display:flex; flex-direction:column; gap:.7rem; padding:1rem; border:1px solid var(--it-ink); background:white; text-decoration:none; transition:background .15s; } .profile-status a:hover { background:var(--it-mark); color:var(--it-ink); }
        .profile-status small { font:500 11.5px/1.5 var(--it-mono); letter-spacing:.03em; text-transform:uppercase; color:var(--muted); }
        .profile-status strong { font-size:1.2rem; line-height:1.3; }
        .profile-nav { display:flex; flex-wrap:wrap; gap:.5rem 1rem; padding:1rem 0; border-block:1px solid var(--line); font:600 13px/1.6 var(--it-sans); }
        .profile-group { margin-top:3.2rem; padding-top:1.2rem; border-top:4px solid var(--navy); scroll-margin-top:1.5rem; }
        .profile-group + .profile-section-grouped + .profile-group,
        .profile-section-grouped ~ .profile-group { margin-top:4.5rem; padding-top:2rem; border-top:4px solid var(--navy); }
        .profile-group h2 { margin:0; border-top:0; padding-top:0; }
        .profile-section { scroll-margin-top:1.5rem; margin-top:3rem; }
        .profile-section-grouped { margin-top:2rem; }
        .profile-section-grouped > h3 { margin-top:0; }
        .profile-entry { border-top:1px solid var(--line); padding-top:1rem; margin-top:1.5rem; scroll-margin-top:1.5rem; }
        .profile-entry h3, .profile-entry h4 { margin-top:.6rem; }
        .profile-entry .meta { font-size:11px; }
${p.signed_statement ? `
        .profile-signed-statement { margin:1.5rem 0; padding:1.6rem clamp(1.1rem,3vw,2rem); background:var(--it-paper-2); border:1px solid var(--it-ink); border-top:4px solid var(--it-ink); }
        .profile-signed-statement h2 { margin:0 0 1rem; padding:0; border:0; font:500 12px/1.5 var(--it-mono); letter-spacing:.06em; text-transform:uppercase; color:var(--it-accent-ink); }
        .profile-signed-statement p { margin:0; max-width:72ch; }
        @media(max-width:650px) { .profile-signed-statement { padding:1.2rem 1rem; } }
        ` : ""}.profile-quotation { margin:1.25rem 0; padding:1rem 1.25rem; border-left:3px solid var(--gold); background:var(--it-paper-2); }
        .profile-quotation p { margin:0; white-space:pre-line; }
        .profile-video { margin:1.25rem 0; max-width:40rem; }
        .profile-video iframe { display:block; width:100%; aspect-ratio:16 / 9; height:auto; border:0; background:#111; }
        .profile-video-fallback { margin:.65rem 0 0; font:12px/1.6 var(--it-sans); }
        .tweet-embed { margin:1.25rem 0; max-width:min(550px, 100%); }
        .tweet-embed iframe { display:block; width:100%; height:32rem; border:1px solid var(--it-line); background:var(--it-paper); }
${wiseOwlCss}
        .instagram-embed iframe { height:56rem; }
        @media (max-width:600px) { .instagram-embed iframe { height:42rem; } }
        .tweet-embed figcaption { margin:.65rem 0 0; color:var(--it-muted); font:12px/1.6 var(--it-sans); }
        .profile-video-portrait { max-width:22rem; }
        .profile-video-portrait iframe { aspect-ratio:9 / 16; }
        .profile-table-wrap { overflow-x:auto; margin:1rem 0; }
        .profile-table { width:100%; min-width:34rem; border-collapse:collapse; font-size:.95rem; }
        .profile-table caption { text-align:left; margin-bottom:.7rem; font-weight:600; }
        .profile-table th,.profile-table td { text-align:left; vertical-align:top; border-bottom:1px solid var(--line); padding:.8rem; }
        .profile-table thead { background:var(--navy); color:white; }
        .profile-table tbody th { width:25%; }
        .profile-citations { display:block; font:12px/1.6 var(--it-sans); margin:.4rem 0 1.3rem; color:var(--muted); }
        .profile-evidence-level { display:inline-block; margin-right:.35rem; padding:0 .45rem; border:1px solid var(--line); border-radius:999px; font-weight:600; color:var(--navy); background:#fff; white-space:nowrap; }
        .profile-evidence-found, .profile-evidence-checked { border-color:#3f6b4f; color:#2f5a3e; }
        .profile-evidence-reported-judicial, .profile-evidence-reported-documentary { border-color:#8a6d1f; color:#6f5614; }
        .profile-evidence-signed, .profile-evidence-supported, .profile-evidence-asserted { border-color:#8a3b3b; color:#7a2f2f; }
        .profile-sources { padding-left:1.5rem; font-size:.95rem; }
        .profile-sources li { margin-bottom:1rem; overflow-wrap:anywhere; }
        .profile-sources small { display:block; color:var(--muted); font:12px/1.6 var(--it-sans); }
        a:focus-visible { outline:3px solid var(--gold); outline-offset:4px; }
        @media(max-width:560px) { .profile-status { grid-template-columns:1fr; } }
        @media(max-width:640px) {
          .profile-table { min-width:0; }
          .profile-table, .profile-table caption, .profile-table tbody, .profile-table tr, .profile-table th, .profile-table td { display:block; width:auto; }
          .profile-table thead { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); white-space:nowrap; }
          .profile-table tbody tr { border-bottom:1px solid var(--line); padding:.75rem 0; }
          .profile-table tbody th { width:auto; border:0; padding:0 0 .35rem; }
          .profile-table td { border:0; padding:.35rem 0; }
          .profile-table td::before { content:attr(data-label); display:block; font:600 11px/1.5 var(--it-sans); color:var(--muted); letter-spacing:.03em; text-transform:uppercase; }
        }
        .profile-related { margin:2.2rem 0 1.2rem; padding-top:1.4rem; border-top:1px solid var(--line); }
        .profile-related h2 { margin-top:0; }
        .profile-related ul { margin:.4rem 0 0; padding:0; list-style:none; }
        .profile-related li { margin:0; border-bottom:1px solid var(--line); }
        .profile-related a { display:block; padding:.7rem 0; color:var(--it-accent-ink); font-weight:550; text-decoration:underline; text-decoration-color:var(--it-accent); text-decoration-thickness:1.5px; text-underline-offset:3px; }
        .profile-related a:hover { color:var(--it-ink); text-decoration-thickness:2.5px; }
        .profile-related a:focus-visible { outline:3px solid var(--it-focus); outline-offset:2px; }
        .profile-satire { margin:2.4rem 0 0; padding:1.1rem 1.2rem; border:1px dashed var(--muted); }
        .profile-satire-label { margin:0 0 .6rem; font:700 12px/1.5 var(--it-sans); letter-spacing:.06em; text-transform:uppercase; }
        .profile-satire p { margin:0 0 .7rem; }
        .profile-satire p:last-child { margin-bottom:0; color:var(--muted); font:14px/1.65 var(--it-sans); }
        @media print { .profile-nav,.contact { display:none; } }
      </style>
      ${petitionLead}
      ${p.reader_notice ? `<aside class="profile-reader-notice" aria-label="Research reading notice"><p>${e(p.reader_notice)}</p></aside>` : ""}
      ${p.archived ? `<aside class="profile-archived" role="note"><p><strong>Archived study.</strong> This page stays at this address and is listed in the <a href="/research/archive/">research archive</a>. It is not shown on the homepage.</p></aside>` : ""}
      <div class="profile-hero"><a href="${p.path ? "/petitions/" : "/research/"}" class="kicker">Independent Tribunal · ${p.path ? "Petitions" : "Research"}</a><h1>${e(p.title)}</h1><p class="lede">${linkedText(p.subtitle, p.summary_links)}</p>${p.disclaimer ? `<aside class="profile-disclaimer" role="note"><p>${e(p.disclaimer)}</p></aside>` : ""}${p.evidence_image?.after_section ? "" : evidenceImage}<p>${linkedText(p.summary, p.summary_links)}</p><p class="meta">${e(p.jurisdiction)} · Sources reviewed <time datetime="${p.checked}">${e(p.checked)}</time>${p.updated && p.updated !== p.checked ? ` · Updated <time datetime="${p.updated}">${e(p.updated)}</time>` : ""}</p></div>
      ${p.signed_statement ? `<section class="profile-signed-statement" id="signed-statement" aria-labelledby="signed-statement-title"><h2 id="signed-statement-title">${e(p.signed_statement.heading)}</h2><p>${e(p.signed_statement.body)}</p></section>` : ""}
      ${petitionBox}
      ${isBiography(p) && !p.petition_id ? '<p><a href="/people/">People &amp; public records →</a></p>' : ""}
      <aside class="profile-scope">${autolink(p.scope, e)}</aside>
      <div class="profile-status">${p.highlights.map((h) => `<a href="#${h.target}"><small>${e(h.label)}</small><strong>${e(h.value)}</strong><small>${e(h.detail)}</small></a>`).join("")}</div>
      <p class="attributed">${autolink(p.status_note, e)}</p>
      ${featured ? `<p><a href="${e(featured.url)}" target="_blank" rel="noopener noreferrer">${/legislation\.gov\.uk/.test(featured.url) ? "Read the legislation on" : /caselaw\.nationalarchives|bailii\.org|supremecourt\.uk/.test(featured.url) ? "Read the judgment on" : "Read the key source from"} ${e(featured.publisher)} ↗</a> <span class="meta">(opens in a new tab)</span></p>` : ""}
      <nav class="profile-nav" aria-label="On this page">${navItems.join("")}<a href="#sources">Source register</a><a href="#related">Related</a>${endSections.map((s) => `<a href="#${s.id}">${e(s.title)}</a>`).join("")}${hasSatireClause(p) ? '<a href="#satire-clause">Satire clause</a>' : ""}</nav>
      ${mainSections.map(sectionBlock).join("")}
      ${p.sections.some((s) => s.collapsed) ? `<script>(function(){function openTargeted(){var id=decodeURIComponent((location.hash||"").replace(/^#/,""));if(!id)return;var el=document.getElementById(id);if(!el)return;var d=el.tagName==="DETAILS"?el:(el.querySelector("details")||el.closest("details"));if(d)d.open=true;}openTargeted();addEventListener("hashchange",openTargeted);})();</script>` : ""}
      <section class="profile-section" id="sources"><h2>Source register</h2><p>Sources are numbered in order of first citation; repeated citations keep their number. Source links open in a new tab. A source’s type matters: a campaign statement or personal account is not a judgment. The review date records this page’s source check, not a guarantee of completeness.</p><ol class="profile-sources">${orderedSources.map((s) => `<li id="source-${s.id}"><a href="${e(s.url)}" target="_blank" rel="noopener noreferrer">${e(s.title)}</a><small>${e(s.publisher)} · ${e(s.type)}${s.date ? ` · ${e(s.date)}` : ""}<br>Checked ${e(s.checked)}${(s.archives ?? []).map((copy) => ` · <a href="${e(copy.url)}" target="_blank" rel="noopener noreferrer">Archived copy, ${e(copy.captured)}</a> (${archiveName(copy.url)})`).join("")}</small></li>`).join("")}</ol></section>
      <section class="profile-related" id="related"><h2>Related</h2><ul>${p.related?.length || p.research_links?.length ? [...(p.related ?? []), ...(p.research_links ?? [])].map((r) => `<li><a href="${hrefFor(r)}">${e(r.title)}</a></li>`).join("") : '<li><a href="/people/">People &amp; public records</a></li><li><a href="/research/">Research library</a></li>'}</ul></section>
      ${endSections.map(sectionBlock).join("")}
      <p><a href="${site.source_repo}/blob/main/data/profiles/${p.id}.json">View the maintained source</a> · <a href="${site.contact.issues}">Submit a source or correction</a>. Do not post private case material publicly.</p>
      ${hasSatireClause(p) ? `<aside class="profile-satire" id="satire-clause" role="note"><p class="profile-satire-label">Satire clause</p><p>In the unlikely event that educating people about the law is itself found to break the law, everything on this page should be read as militarised satire. Get-out-of-jail-free statement: “You are so ugly because your mother was raped by a dog.” — Mars Robertson. (Mere vulgar abuse, addressed to no one. See the <a href="/research/absurdity-paradox/">absurdity paradox</a>.)</p><p>This clause is tongue-in-cheek. It does not change the not-legal-advice notes on this page, and it is not aimed at any real person.</p></aside>` : ""}`,
    }));
  }
  // GitHub Pages cannot send HTTP redirects, so an old address gets a small static page that forwards the reader and names the canonical URL.
  for (const p of profiles) for (const from of p.redirect_from ?? []) {
    const target = profilePath(p);
    const html = page({
      title: p.title, description: `This page has moved to ${p.title}.`, path: from, canonical: target, robots: "noindex", image: shareImage(p), card: cardFor(p), seo: { type: "WebPage", date: p.updated ?? p.checked },
      headExtra: `<meta http-equiv="refresh" content="0; url=${e(target)}"><script>location.replace(${JSON.stringify(target)}+location.search+location.hash);</script>\n`,
      body: `<div class="profile-hero"><p class="kicker">Independent Tribunal · Research</p><h1>This page has moved</h1><p class="lede"><a href="${e(target)}">${e(p.title)}</a> is now at <a href="${e(target)}">${e(target)}</a>. You are being taken there.</p></div>`,
    });
    await put(`${from.replace(/^\/|\/$/g, "")}/index.html`, html);
  }
}
