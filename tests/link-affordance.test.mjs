import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";

// Links in page content must look clickable: underlined, in the link colour.
// Mars, 16 December 2026: "Make links more obvious that they are clickable".
const root = new URL("..", import.meta.url).pathname;
const read = (f) => readFile(join(root, f), "utf8");

test("profile Related lists are underlined links in the link colour", async () => {
  const src = await read("scripts/profiles.mjs");
  const rule = src.match(/\.profile-related a \{[^}]*\}/)?.[0] ?? "";
  assert.ok(rule, "missing .profile-related a rule");
  assert.doesNotMatch(rule, /text-decoration:\s*none/);
  assert.match(rule, /text-decoration:underline/);
  assert.match(rule, /color:var\(--it-accent-ink\)/);
  const dir = join(root, "public/research");
  let checked = 0;
  for (const slug of await readdir(dir)) {
    let html;
    try { html = await readFile(join(dir, slug, "index.html"), "utf8"); } catch { continue; }
    if (!html.includes('class="profile-related"')) continue;
    assert.match(html, /\.profile-related a \{[^}]*text-decoration:underline/, slug);
    checked++;
  }
  assert.ok(checked > 0, "no built page with a Related section found");
});

test("homepage index and card title links are underlined", async () => {
  const css = await read("app/globals.css");
  assert.match(css, /\.home-index-section li a, \.home-index-section h3 a \{[^}]*text-decoration:underline/);
  assert.doesNotMatch(css, /\.home-card strong a \{ text-decoration:none; \}/);
});

test("the shared shell gives in-content links the link colour and an underline", async () => {
  const css = await read("public/site-shell.css");
  const block = css.slice(css.indexOf("In-content links"));
  assert.ok(block.includes("color:var(--it-accent-ink);") && block.includes("text-decoration-line:underline;"), "shell link rule missing colour or underline");
  assert.ok(css.includes("main a:where(:not([class]"), "shell link rule missing");
  assert.match(css, /:hover \{\s*color:var\(--it-accent-ink\);\s*text-decoration-thickness:2\.5px;/);
});
