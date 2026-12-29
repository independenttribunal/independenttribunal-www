// Page illustrations: small hand-drawn SVGs in data/illustrations/, one file each.
// They are placed on a page with `artworks: [{ "svg": "<file name>" }]` and drawn inline,
// so they use the site's fonts and design tokens and stay sharp at any size.
// The one marked `og: true` also goes on the page's share preview.
//
// A drawing uses only the classes below: no raw colours, styles, scripts or links.

import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const FILLS = { ink: "--it-ink", "ink-2": "--it-ink-2", paper: "--it-paper", "paper-2": "--it-paper-2", muted: "--it-muted", line: "--it-line", slab: "--it-slab-line", mark: "--it-mark", red: "--it-accent", "red-dark": "--it-accent-dark", "red-ink": "--it-accent-ink" };
// Text voices: h = headline and numbers, b = plain words, m = labels.
export const VOICES = { h: { family: "sans", weight: 800, spacing: -0.02, file: "SchibstedGrotesk-Heavy.ttf" }, b: { family: "sans", weight: 500, spacing: 0, file: "SchibstedGrotesk-Medium.ttf" }, m: { family: "mono", weight: 500, spacing: 0.02, file: "IBMPlexMono-Medium.ttf" } };
export const MIN_TEXT = 22; // at a drawing width of 720, about 11px on a phone

const rules = (scope) => [
  ...Object.entries(FILLS).flatMap(([name, token]) => [`${scope}.f-${name}{fill:var(${token})}`, `${scope}.s-${name}{stroke:var(${token})}`]),
  `${scope}.none{fill:none}`,
].join("");

export const illustrationCss = `.it-ill{display:block;width:100%;max-width:720px;height:auto;margin:0 auto;border:1px solid var(--it-ink);background:var(--it-paper)}${rules(".it-ill ")}${Object.entries(VOICES).map(([name, v]) => `.it-ill .t-${name}{font-family:var(--it-${v.family});font-weight:${v.weight};letter-spacing:${v.spacing}em}`).join("")}`;

const unescapeXml = (s) => s.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&amp;", "&");
const TEXT = /<text\b([^>]*)>([^<]*)<\/text>/g;
const attr = (attrs, name) => attrs.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`))?.[1];

export async function loadIllustrations(dataDir, fail) {
  const drawings = new Map();
  const dir = join(dataDir, "illustrations");
  for (const file of (await readdir(dir)).filter((f) => f.endsWith(".svg"))) {
    const id = file.slice(0, -4);
    const where = `illustrations/${file}`;
    const svg = (await readFile(join(dir, file), "utf8")).trim();
    const box = svg.match(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 (\d+) (\d+)">/);
    if (!/^[a-z0-9-]+$/.test(id) || !box || !svg.endsWith("</svg>")) { fail(where, 'must start with <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 W H">'); continue; }
    if (/<(script|style|foreignObject|image|use|a|animate|set)\b|\son\w+=|\sstyle=|href=|#[0-9a-f]{3,8}\b|url\(|\sid=/i.test(svg)) fail(where, "use only shapes, text and the illustration classes: no scripts, styles, links, ids or raw colours");
    if (Number(box[1]) !== 720) fail(where, "must be 720 wide");
    const tagged = svg.match(/<text\b/g)?.length ?? 0;
    const texts = [...svg.matchAll(TEXT)];
    if (tagged !== texts.length) fail(where, "each <text> holds one line of plain text");
    for (const [, attrs] of texts) if (!/\bt-[hbm]\b/.test(attr(attrs, "class") ?? "") || !(Number(attr(attrs, "font-size")) >= MIN_TEXT)) fail(where, `text needs a class t-h, t-b or t-m and a font-size of at least ${MIN_TEXT}`);
    drawings.set(id, { id, svg, width: Number(box[1]), height: Number(box[2]) });
  }
  return drawings;
}

/** The drawing as page markup. The figure's caption and text equivalent carry the same facts. */
export const inlineIllustration = (drawing, alt, escapeHtml) => drawing.svg.replace("<svg ", `<svg class="it-ill" role="img" aria-label="${escapeHtml(alt)}" `);

/** The drawing with colours resolved and text turned into outlines, for renderers without web fonts. */
export async function outlineIllustration(drawing, { fontDir, shellCss }) {
  const { default: opentype } = await import("@shuding/opentype.js");
  const css = await readFile(shellCss, "utf8");
  const token = (name) => css.match(new RegExp(`${name}:(#[0-9a-f]{6})`, "i"))[1];
  const fonts = {};
  for (const [name, voice] of Object.entries(VOICES)) {
    const file = await readFile(join(fontDir, voice.file));
    fonts[name] = opentype.parse(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
  }
  const outlined = drawing.svg.replace(TEXT, (_, attrs, raw) => {
    const cls = attr(attrs, "class");
    const voice = cls.match(/\bt-([hbm])\b/)[1];
    const size = Number(attr(attrs, "font-size"));
    const font = fonts[voice];
    const gap = VOICES[voice].spacing * size;
    const glyphs = font.stringToGlyphs(unescapeXml(raw));
    const steps = glyphs.map((g, i) => (g.advanceWidth + (glyphs[i + 1] ? font.getKerningValue(g, glyphs[i + 1]) : 0)) * size / font.unitsPerEm + gap);
    const width = steps.reduce((a, b) => a + b, 0);
    const anchor = attr(attrs, "text-anchor");
    let x = Number(attr(attrs, "x") ?? 0) - (anchor === "middle" ? width / 2 : anchor === "end" ? width : 0);
    const y = Number(attr(attrs, "y") ?? 0);
    const d = glyphs.map((g, i) => { const path = g.getPath(x, y, size).toPathData(2); x += steps[i]; return path; }).join("");
    const transform = attr(attrs, "transform");
    return `<path class="${cls}"${transform ? ` transform="${transform}"` : ""} d="${d}"/>`;
  });
  return outlined.replace(/^<svg [^>]*>/, (tag) => `${tag}<style>${rules("").replace(/var\((--[a-z0-9-]+)\)/g, (_, name) => token(name))}</style>`);
}
