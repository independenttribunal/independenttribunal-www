// Share previews: one 1200×630 JPEG per page, so that posting a link already
// tells people something. Each card carries the title, the main point and up to
// three facts from the page's own data. Nothing here is written by hand: change
// the page's data and the card follows.
//
// Pages with their own landscape artwork keep it. A square or portrait image is
// set beside the title instead of being cropped by the platform.
//
// Rendered cards are cached in public/og by a hash of their content.

import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;
const TEMPLATE_VERSION = 1;
const here = dirname(fileURLToPath(import.meta.url));
// The public docket palette (DESIGN.md, public/site-shell.css).
const C = { paper: "#ffffff", ink: "#0d0d0d", ink2: "#2b2b28", muted: "#5e5e58", line: "#d6d6cf", accent: "#d92d16", mark: "#ffe94a", slabMuted: "#c9c9c2" };

export const cardSlug = (path) => path.replace(/^\/|\/$/g, "").replaceAll("/", "-") || "home";

/** Whole sentences up to `max` characters; failing that, whole words and an ellipsis. */
export function clip(text, max) {
  const t = String(text ?? "").replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  let end = 0;
  for (const m of t.matchAll(/[.!?][”’")]*(?=\s+[“‘"(]?[A-Z0-9£])/g)) {
    const at = m.index + m[0].length;
    if (at > max) break;
    // “No. 2”, “v. Israel” and initials are not sentence ends.
    if (/(?:\b(?:No|Nos|v|vs|Mr|Mrs|Ms|Dr|St|s|ss|para|art|cl|U\.S|U\.K)|\b[A-Z])\.$/.test(t.slice(0, at))) continue;
    end = at;
  }
  if (end >= max * 0.35) return t.slice(0, end);
  const cut = t.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[\s,;:–—-]+$/, "")}…`;
}

// The card fonts cover Latin script only; anything else would render as boxes.
// Arrows and ≈ ≠ are missing too, so they are spelled out.
const drawable = (s) => String(s ?? "").replaceAll("→", "to").replaceAll("≈", "about").replaceAll("≠", "is not").replace(/[^\u0020-\u024f\u2010-\u2027\u2030-\u205e\u20ac]/g, "").replace(/\(\s*\)/g, "").replace(/\s+/g, " ").trim();

const el = (type, style, ...children) => {
  const kids = children.flat().filter((c) => c !== null && c !== undefined && c !== "");
  return { type, props: { style: { display: "flex", ...style }, children: kids.length > 1 ? kids : kids[0] } };
};
const mono = (size, color, extra = {}) => ({ fontFamily: "Mono", fontSize: size, letterSpacing: ".05em", textTransform: "uppercase", color, ...extra });
const clamp = (lines) => ({ display: "block", lineClamp: lines });

const titleSize = (length, narrow) => {
  const steps = narrow ? [[24, 70], [40, 60], [62, 50], [90, 43]] : [[22, 104], [36, 86], [58, 70], [88, 58]];
  return (steps.find(([max]) => length <= max) ?? [0, narrow ? 38 : 50])[1];
};

function markup(spec, picture) {
  const narrow = Boolean(picture);
  const facts = spec.facts.slice(0, narrow ? 2 : 3);
  const size = titleSize(spec.title.length, narrow);
  const cell = (fact, i) => el("div", { flexDirection: "column", flex: "1 1 0", paddingRight: 22, paddingTop: 14, minWidth: 0 },
    el("div", { ...mono(17, C.muted), ...clamp(1), marginBottom: 9 }, fact.label),
    el("div", {}, el("div", { fontFamily: "Heavy", fontSize: fact.value.length > 34 ? 23 : fact.value.length > 20 ? 27 : 33, lineHeight: 1.16, letterSpacing: "-.015em", color: C.ink, ...(i === 0 ? { backgroundColor: C.mark, padding: "1px 8px 4px" } : { padding: "1px 0 4px" }), ...clamp(2) }, fact.value)));
  const left = el("div", { flexDirection: "column", flex: "1 1 0", minWidth: 0, height: "100%", padding: narrow ? "36px 36px 0 44px" : "40px 56px 0" },
    el("div", { alignItems: "center", justifyContent: "space-between", paddingBottom: 18, borderBottom: `2px solid ${C.ink}` },
      el("div", { alignItems: "center" },
        el("div", { width: 18, height: 18, backgroundColor: C.accent, marginRight: 14 }),
        el("div", mono(21, C.ink), spec.kicker)),
      narrow ? null : el("div", mono(19, C.muted, { textTransform: "none", letterSpacing: 0 }), "independenttribunal.org")),
    el("div", { flexDirection: "column", flex: "1 1 0", justifyContent: "center", minHeight: 0 },
      el("div", { fontFamily: "Heavy", fontSize: size, lineHeight: 1.03, letterSpacing: "-.032em", color: C.ink, ...clamp(narrow ? 4 : 3) }, spec.title),
      spec.takeaway ? el("div", { fontFamily: "Medium", fontSize: narrow ? 25 : facts.length ? 28 : 33, lineHeight: 1.38, color: C.ink2, marginTop: 20, ...clamp(narrow ? 4 : facts.length ? 3 : 5) }, spec.takeaway) : null),
    facts.length ? el("div", { borderTop: `1px solid ${C.ink}`, marginBottom: 20, minHeight: 108 }, facts.map(cell)) : null);
  return el("div", { flexDirection: "column", width: "100%", height: "100%", backgroundColor: C.paper },
    el("div", { flex: "1 1 0", minHeight: 0 }, left,
      picture ? el("div", { width: picture.width, height: "100%", borderLeft: `2px solid ${C.ink}`, alignItems: "center", justifyContent: "center", backgroundColor: C.paper }, { type: "img", props: { src: picture.src, width: picture.width - 2, height: picture.height, style: { objectFit: "contain" } } }) : null),
    el("div", { height: 62, flexShrink: 0, backgroundColor: C.ink, alignItems: "center", justifyContent: "space-between", padding: narrow ? "0 44px" : "0 56px" },
      el("div", { alignItems: "center" },
        el("div", { fontFamily: "Heavy", fontSize: 19, color: C.paper, backgroundColor: C.accent, padding: "5px 9px 7px", marginRight: 14 }, "IT"),
        el("div", { fontFamily: "Heavy", fontSize: 25, letterSpacing: "-.015em", color: C.paper }, "Independent Tribunal")),
      el("div", mono(17, C.slabMuted), spec.stamp)));
}

export function shareCards({ publicDir, abs }) {
  const jobs = new Map();
  const dir = join(publicDir, "og");
  const day = (iso) => (/^\d{4}-\d{2}-\d{2}$/.test(iso ?? "") ? new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "");

  /** Returns the image to put in the page's Open Graph tags, and queues the render. */
  function forPage({ path, title, description, image, card = {}, date }) {
    // A forwarding page shares the preview of the page it points to.
    const known = jobs.get(cardSlug(path));
    if (known) return known.share;
    const ratio = image?.src ? image.width / image.height : 0;
    if (ratio >= 1.6 && /\.jpe?g$/.test(image.src)) { jobs.set(cardSlug(path), { own: image.src, share: image }); return image; }
    const slug = cardSlug(path);
    const src = `/og/${slug}.jpg`;
    const facts = (card.facts ?? []).map((f) => ({ label: drawable(f.label), value: drawable(f.value) })).filter((f) => f.label && f.value && f.value.length <= 64);
    const spec = {
      kicker: drawable(card.kicker ?? "Research"),
      title: drawable(card.title ?? title),
      takeaway: drawable(clip(card.takeaway ?? description, facts.length ? 175 : 260)),
      facts,
      stamp: drawable(card.stamp ?? (date ? `Checked ${day(date)}` : "Every claim links to its source")),
      picture: ratio >= 1.6 ? { src: image.src, full: true } : ratio >= 0.6 && ratio <= 1.35 ? { src: image.src } : null,
    };
    const alt = spec.picture?.full ? image.alt : [`${spec.kicker}: ${spec.title}.`, spec.takeaway, ...spec.facts.map((f) => `${f.label}: ${f.value}.`), spec.picture ? image.alt : ""].filter(Boolean).join(" ");
    const share = { src, alt: clip(alt, 420), width: CARD_WIDTH, height: CARD_HEIGHT, type: "image/jpeg" };
    jobs.set(slug, { spec, share });
    return share;
  }

  const pictureFile = (src) => join(publicDir, src.replace(/^\//, ""));

  async function render() {
    const { default: satori } = await import("satori");
    const { default: sharp } = await import("sharp");
    const { initWasm, Resvg } = await import("@resvg/resvg-wasm");
    await initWasm(await readFile(createRequire(import.meta.url).resolve("@resvg/resvg-wasm/index_bg.wasm")));
    const font = async (name, file) => ({ name, data: await readFile(join(here, "og-fonts", file)), weight: 400, style: "normal" });
    const fonts = await Promise.all([
      ["Heavy", "SchibstedGrotesk-Heavy.ttf"], ["Medium", "SchibstedGrotesk-Medium.ttf"], ["Mono", "IBMPlexMono-Medium.ttf"],
      ["Heavy", "SchibstedGrotesk-Heavy-ext.ttf"], ["Medium", "SchibstedGrotesk-Medium-ext.ttf"], ["Mono", "IBMPlexMono-Medium-ext.ttf"],
    ].map(([name, file], i) => font(i < 3 ? name : `${name}Ext`, file)));
    return async (spec) => {
      if (spec.picture?.full) return sharp(pictureFile(spec.picture.src)).resize(CARD_WIDTH, CARD_HEIGHT, { fit: "contain", background: C.paper }).flatten({ background: C.paper }).jpeg({ quality: 84, mozjpeg: true }).toBuffer();
      let picture = null;
      if (spec.picture) {
        const { data, info } = await sharp(pictureFile(spec.picture.src)).resize({ width: 1000, height: 1136, fit: "inside", withoutEnlargement: true }).flatten({ background: C.paper }).jpeg({ quality: 90 }).toBuffer({ resolveWithObject: true });
        const height = CARD_HEIGHT - 62;
        picture = { src: `data:image/jpeg;base64,${data.toString("base64")}`, width: Math.min(500, Math.round(height * info.width / info.height)), height };
      }
      const families = { Heavy: "Heavy, HeavyExt", Medium: "Medium, MediumExt", Mono: "Mono, MonoExt" };
      const tree = JSON.parse(JSON.stringify(markup(spec, picture)), (key, value) => (key === "fontFamily" ? families[value] : value));
      const svg = await satori(tree, { width: CARD_WIDTH, height: CARD_HEIGHT, fonts });
      const png = new Resvg(svg).render().asPng();
      return sharp(png).jpeg({ quality: 86, mozjpeg: true, chromaSubsampling: "4:4:4" }).toBuffer();
    };
  }

  async function flush() {
    await mkdir(dir, { recursive: true });
    const manifestPath = join(dir, "cards.json");
    const before = await readFile(manifestPath, "utf8").then(JSON.parse).catch(() => ({ cards: {} }));
    const cards = {};
    let draw = null;
    let drawn = 0;
    for (const [slug, job] of [...jobs].sort(([a], [b]) => a.localeCompare(b))) {
      if (job.own) { cards[slug] = { image: abs(job.own) }; continue; }
      const picture = job.spec.picture ? createHash("sha256").update(await readFile(pictureFile(job.spec.picture.src))).digest("hex") : "";
      const hash = createHash("sha256").update(JSON.stringify([TEMPLATE_VERSION, job.spec, picture])).digest("hex").slice(0, 16);
      const file = join(dir, `${slug}.jpg`);
      const cached = before.cards?.[slug]?.hash === hash && (await stat(file).catch(() => null))?.size > 0;
      if (!cached) {
        draw ??= await render();
        await writeFile(file, await draw(job.spec));
        drawn += 1;
      }
      cards[slug] = { image: abs(`/og/${slug}.jpg`), hash, ...job.spec };
    }
    for (const file of await readdir(dir)) if (file.endsWith(".jpg") && !cards[file.slice(0, -4)]?.hash) await rm(join(dir, file));
    await writeFile(manifestPath, `${JSON.stringify({ about: "Share previews. Text comes from each page's own data.", cards }, null, 1)}\n`);
    console.log(`✓ share cards: ${jobs.size} pages, ${drawn} drawn, ${jobs.size - drawn} unchanged or using their own artwork`);
  }

  return { forPage, flush, get: (path) => jobs.get(cardSlug(path)) };
}
