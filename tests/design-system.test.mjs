import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";

// Guards the "public docket" design system described in DESIGN.md.
const root = new URL("..", import.meta.url).pathname;
const list = async (dir, re) => (await readdir(join(root, dir))).filter((f) => re.test(f)).map((f) => join(dir, f));
const sources = async () => [
  ...(await list("app", /\.(css|tsx)$/)), ...(await list("scripts", /\.mjs$/)), ...(await list("shared", /\.mjs$/)),
  ...(await list("public", /\.(css|js)$/)), ...(await list("templates", /\.html$/)),
];

test("the shell defines every design token and self-hosts its fonts", async () => {
  const css = await readFile(join(root, "public/site-shell.css"), "utf8");
  for (const t of ["paper", "paper-2", "ink", "ink-2", "muted", "faint", "line", "accent", "accent-ink", "accent-dark", "mark", "focus", "sans", "mono", "r"]) {
    assert.match(css, new RegExp(`--it-${t}:`), `missing token --it-${t}`);
  }
  for (const m of css.matchAll(/url\((\/fonts\/[^)]+)\)/g)) await readFile(join(root, "public", m[1]));
  assert.doesNotMatch(css, /fonts\.googleapis|fonts\.gstatic/);
});

test("no page source brings back the old palette, serif stacks or CDN fonts", async () => {
  const banned = /#(10263e|14213d|162b40|183650|aa8237|b08d3c|8a671f|ddbc77|f5f7f9|faf9f5|efe8d8|4b32d9|2e1d9e|d9d2ff)\b|\bGeorgia\b|\bDidot\b|"Charter"|DM_Sans|DM Sans|Instrument[_ ]Serif|fonts\.googleapis|next\/font\/google/i;
  for (const file of await sources()) {
    const text = await readFile(join(root, file), "utf8");
    const hit = text.match(banned);
    assert.equal(hit, null, `${file} uses ${hit?.[0]}; see DESIGN.md`);
  }
});

test("the favicon is the brand square, not the template icon", async () => {
  const svg = await readFile(join(root, "public/favicon.svg"), "utf8");
  assert.match(svg, /#d92d16/i);
});
