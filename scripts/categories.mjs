import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";

// Categories group existing pages into ordered chapters. They hold no facts of
// their own: every chapter links to a sourced page, and every link is checked.
export async function loadCategories(dataDir) {
  const dir = join(dataDir, "categories");
  const files = (await readdir(dir).catch(() => [])).filter((f) => f.endsWith(".json")).sort();
  return Promise.all(files.map(async (file) => ({ file, ...JSON.parse(await readFile(join(dir, file), "utf8")) })));
}

const PETITION_URL = /^https:\/\/petition\.parliament\.uk\/petitions\/\d+$/;
const INSTAGRAM_POST = /^https:\/\/www\.instagram\.com\/p\/[A-Za-z0-9_-]+\/?$/;
const ext = (href) => (PETITION_URL.test(href) || INSTAGRAM_POST.test(href) ? ' target="_blank" rel="noopener noreferrer"' : "");
const imageOk = (image) => /^\/images\/[a-z0-9-]+\.(png|jpg|webp)$/.test(image?.src ?? "") && image.alt?.trim() && [image.width, image.height].every((n) => Number.isInteger(n) && n > 0);

// `targets` maps each internal page path to the set of anchor ids on that page.
export function validateCategory(c, targets, fail) {
  const where = `categories/${c.file}`;
  if (c.file !== `${c.id}.json` || !/^[a-z0-9-]+$/.test(c.id)) fail(where, "file name must match a safe id");
  if (c.path !== `/${c.id}/`) fail(where, "path must be /<id>/");
  for (const key of ["title", "lede", "intro"]) if (typeof c[key] !== "string" || !c[key].trim()) fail(where, `missing ${key}`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(c.checked)) fail(where, "checked date required");
  if (!Array.isArray(c.chapters) || !c.chapters.length) fail(where, "chapters must be a nonempty array");
  const check = (href) => {
    const [path, anchor] = href.split("#");
    if (!targets.has(path)) return fail(where, `unknown page ${href}`);
    if (anchor !== undefined && !targets.get(path).has(anchor)) fail(where, `unknown anchor ${href}`);
  };
  for (const ch of c.chapters ?? []) {
    if (!ch.title?.trim() || !ch.summary?.trim()) fail(where, "chapter requires a title and summary");
    check(ch.href ?? "");
    for (const link of ch.links ?? []) {
      if (!link.label?.trim()) fail(where, `link without label in ${ch.title}`);
      // The only external links allowed are published petitions on the official site.
      if (!PETITION_URL.test(link.href ?? "")) check(link.href ?? "");
    }
  }
  for (const link of c.related ?? []) {
    if (!link.label?.trim()) fail(where, "related link without label");
    check(link.href ?? "");
  }
  for (const link of c.external ?? []) {
    if (!link.label?.trim() || !/^https:\/\/[^\s"<>]+$/.test(link.href ?? "")) fail(where, "external link requires a label and an https URL");
  }
  if (c.image) {
    const image = c.image;
    if (!imageOk(image) || !image.caption?.trim()) fail(where, "category image requires a local image path, alt text, caption and positive integer dimensions");
  }
  for (const image of c.satire ?? []) {
    if (!imageOk(image) || !image.caption?.startsWith("Satire.") || !image.transcript?.trim()) fail(where, "satire requires a local image, alt text, dimensions, a caption that starts with “Satire.” and a transcript");
    if (image.link && (!image.link.text?.trim() || !/^https:\/\/[^\s"<>]+$/.test(image.link.url ?? ""))) fail(where, "satire link requires text and an https URL");
  }
  if (c.lead) {
    const lead = c.lead;
    if (!lead.kicker?.trim() || !lead.title?.trim() || !lead.text?.trim()) fail(where, "lead requires a kicker, title and text");
    check(lead.href ?? "");
    if (!PETITION_URL.test(lead.petition ?? "")) fail(where, "lead petition must be an official petition URL");
    if (!INSTAGRAM_POST.test(lead.instagram ?? "")) fail(where, "lead instagram must be a post URL");
    if (!Array.isArray(lead.figures) || lead.figures.length < 1) fail(where, "lead requires figures");
    for (const image of lead.figures) if (!imageOk(image) || !image.caption?.trim()) fail(where, "lead figure requires a local image path, alt text, caption and positive integer dimensions");
  }
  if (c.position) {
    if (!c.position.kicker?.trim() || !c.position.text?.trim()) fail(where, "position requires a kicker and text");
    if (c.position.more !== undefined && (!Array.isArray(c.position.more) || !c.position.more.length || !c.position.more.every((t) => typeof t === "string" && t.trim()))) fail(where, "position.more must be a nonempty array of paragraphs");
  }
  if (c.parts) {
    if (!Array.isArray(c.parts) || !c.parts.length) fail(where, "parts must be a nonempty array");
    const ids = new Set();
    for (const part of c.parts) {
      if (!/^[a-z0-9-]+$/.test(part.id ?? "") || !part.title?.trim() || !part.text?.trim()) fail(where, "part requires an id, title and text");
      if (ids.has(part.id)) fail(where, `duplicate part ${part.id}`);
      ids.add(part.id);
    }
    for (const ch of c.chapters) if (!ids.has(ch.part)) fail(where, `chapter ${ch.title} is not in a part`);
  }
}

export function categoryText(c, abs) {
  return [
    `## ${c.title} — ${c.lede}\nURL: ${abs(c.path)}\nReviewed: ${c.checked}\n${c.intro}${c.position ? `\n\nPosition: ${[c.position.text, ...(c.position.more ?? [])].join("\n\n")}` : ""}${c.lead ? `\n\nLead: ${c.lead.title} <${abs(c.lead.href)}>\n${c.lead.text}\nInstagram: ${c.lead.instagram}\nPetition: ${c.lead.petition}` : ""}`,
    ...(c.parts ?? []).map((part) => `Part: ${part.title}\n${part.text}`),
    ...c.chapters.map((ch, i) => `${i + 1}. ${ch.title} <${abs(ch.href)}>\n${ch.summary}${(ch.links ?? []).map((l) => `\n   - ${l.label} <${PETITION_URL.test(l.href) ? l.href : abs(l.href)}>`).join("")}`),
    ...(c.external ?? []).map((l) => `Further research: ${l.label} <${l.href}>`),
    ...(c.satire ?? []).map((image) => `${image.caption}\n${image.link ? `${image.link.text} <${image.link.url}>\n` : ""}Text of the image: ${image.transcript}`),
  ].join("\n\n");
}

export async function publishCategory({ category: c, put, page, escapeHtml: e }) {
  const image = c.image;
  const figure = (image) => `<figure class="category-evidence"><a href="${e(image.src)}" target="_blank" rel="noopener noreferrer" aria-label="Open image at full size (opens in a new tab)"><img src="${e(image.src)}" alt="${e(image.alt)}" width="${image.width}" height="${image.height}"></a><figcaption>${e(image.caption)}${image.link ? ` <a href="${e(image.link.url)}" target="_blank" rel="noopener noreferrer">${e(image.link.text)} ↗</a>` : ""}</figcaption>${image.transcript ? `<details class="category-transcript"><summary>Read the image text</summary><p>${e(image.transcript)}</p></details>` : ""}</figure>`;
  const imageHtml = image ? figure(image) : "";
  const lead = c.lead;
  const positionHtml = c.position ? `<aside class="category-position" id="position"><p class="kicker">${e(c.position.kicker)}</p>${[c.position.text, ...(c.position.more ?? [])].map((t) => `<p>${e(t)}</p>`).join("")}</aside>` : "";
  const leadHtml = lead ? `<section class="category-letter" id="letter"><p class="kicker">${e(lead.kicker)}</p><h2><a href="${e(lead.href)}">${e(lead.title)} →</a></h2><div class="category-letter-pages">${lead.figures.map(figure).join("")}</div><p>${e(lead.text)}</p><ul class="chapter-links"><li><a href="${e(lead.instagram)}"${ext(lead.instagram)}>Instagram post</a></li><li><a href="${e(lead.petition)}"${ext(lead.petition)}>Parliament petition</a></li><li><a href="${e(lead.href)}">The letter, transcribed, with the Government reply</a></li></ul></section>` : "";
  const satireHtml = c.satire?.length ? `<section class="category-satire" id="satire"><h2>Satire</h2><div class="category-letter-pages">${c.satire.map(figure).join("")}</div></section>` : "";
  const chapterHtml = (ch) => `<li><h3><a href="${e(ch.href)}">${e(ch.title)} →</a></h3><p>${e(ch.summary)}</p>${ch.links?.length ? `<ul class="chapter-links">${ch.links.map((l) => `<li><a href="${e(l.href)}"${ext(l.href)}>${e(l.label)}</a></li>`).join("")}</ul>` : ""}</li>`;
  const chaptersHtml = c.parts?.length
    ? c.parts.map((part) => `<section class="category-part" id="${e(part.id)}"><h2>${e(part.title)}</h2><p>${e(part.text)}</p><ol class="chapter-list">${c.chapters.filter((ch) => ch.part === part.id).map(chapterHtml).join("")}</ol></section>`).join("")
    : `<ol class="chapter-list">${c.chapters.map((ch) => chapterHtml(ch).replaceAll("<h3>", "<h2>").replaceAll("</h3>", "</h2>")).join("")}</ol>`;
  await put(`${c.id}/index.html`, page({
    title: c.title,
    path: c.path,
    description: `${c.lede} ${c.intro}`,
    image,
    seo: { type: "CollectionPage", date: c.checked, json: `/data/categories/${c.id}.json` },
    card: { kicker: "Collection", takeaway: c.lede, facts: [{ label: "Chapters", value: String(c.chapters.length) }] },
    meta: `<p class="meta">Reviewed ${e(c.checked)} · <a href="/data/categories/${c.id}.json">Download JSON</a></p>`,
    body: `<style>
      .chapter-list { list-style:none; padding:0; margin:2rem 0; counter-reset:chapter; }
      .chapter-list > li { counter-increment:chapter; border-top:1px solid var(--line); padding:1.2rem 0 1.2rem 3.2rem; position:relative; }
      .chapter-list > li::before { content:counter(chapter); position:absolute; left:0; top:1.1rem; width:2.2rem; height:2.2rem; display:grid; place-items:center; border:1px solid var(--gold); color:var(--navy); font:600 14px/1 var(--it-sans); }
      .chapter-list h2, .chapter-list h3 { margin:0 0 .4rem; font-size:1.3rem; letter-spacing:-.02em; }
      .chapter-list p { margin:.3rem 0; }
      .chapter-links { display:flex; flex-wrap:wrap; gap:.3rem 1rem; padding:0; margin:.5rem 0 0; list-style:none; font:600 13px/1.6 var(--it-sans); }
      .category-evidence { margin:1.5rem 0; }
      .category-evidence img { display:block; width:100%; height:auto; border:1px solid var(--line); }
      .category-evidence figcaption { margin-top:.65rem; color:var(--muted); font:12px/1.6 var(--it-sans); }
      .category-position { margin:0 0 1.4rem; padding:1rem 1.1rem; background:var(--it-paper-2); border-left:3px solid var(--it-accent); }
      .category-position p:not(.kicker) { margin:.35rem 0 0; color:var(--it-ink); font-size:1.25rem; line-height:1.35; font-weight:700; letter-spacing:-.02em; }
      .category-letter { margin:0 0 1.6rem; }
      .category-letter h2 { margin:0 0 .6rem; font-size:1.7rem; letter-spacing:-.02em; }
      .category-letter-pages { display:grid; grid-template-columns:1fr 1fr; gap:.8rem; margin:.2rem 0 1rem; }
      .category-letter-pages .category-evidence { margin:0; }
      .category-letter-pages img { width:100%; height:auto; background:var(--it-paper-2); }
      .category-letter-pages { align-items:start; }
      .category-transcript { margin-top:.5rem; font-size:.9rem; }
      .category-transcript summary { cursor:pointer; }
      .category-part { margin-top:2.2rem; }
      .category-part > h2 { margin:0 0 .35rem; font-size:1.7rem; letter-spacing:-.02em; }
      @media(max-width:700px) { .category-letter-pages { grid-template-columns:1fr; } .chapter-list > li { padding-left:2.8rem; } }
    </style>
    ${positionHtml}${leadHtml}
    <p class="kicker">Independent Tribunal · Research category</p><h1>${e(c.title)}</h1><p class="lede">${e(c.lede)}</p>${imageHtml}<p>${e(c.intro)}</p>
    ${chaptersHtml}
    ${satireHtml}
    ${c.related?.length ? `<h2>Related</h2><ul>${c.related.map((l) => `<li><a href="${e(l.href)}">${e(l.label)}</a></li>`).join("")}</ul>` : ""}
    ${c.external?.length ? `<h2>Further research</h2><ul>${c.external.map((l) => `<li><a href="${e(l.href)}" target="_blank" rel="noopener noreferrer">${e(l.label)} ↗</a></li>`).join("")}</ul>` : ""}
    <p><a href="/research/">All research</a></p>`,
  }));
}
