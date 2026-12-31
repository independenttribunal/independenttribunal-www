import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");

test("Palestine Action legal notice keeps the flat flamingo band and loads the 3D band", async () => {
  const html = await read("dist/client/research/palestine-action/index.html");
  const band = html.match(/<div class="pa-band" aria-hidden="true">([\s\S]*?)<\/div>/);
  assert.ok(band, "the flamingo band is on the page");
  assert.equal((band[1].match(/<svg /g) || []).length, 5, "five flat SVG flamingos stay as the fallback");
  assert.match(html, /<script src="\/flamingo-band\.js\?v=walk-1" defer><\/script>/);
  const loader = await read("public/flamingo-band.js");
  assert.match(loader, /import\("\/flamingo-band-3d\.js\?v=walk-1"\)/);
  assert.match(loader, /IntersectionObserver/, "the 3D code loads only when the band nears the screen");
  assert.match(loader, /getContext\("webgl2"\)/, "without WebGL the flat band stays");
  const bundle = await read("public/flamingo-band-3d.js");
  assert.match(bundle, /mountFlamingoBand/);
  assert.match(bundle, /prefers-reduced-motion/);
  assert.match(bundle, /three\.js/);
  assert.ok((await stat(new URL("../public/flamingo-band-3d.js", import.meta.url))).size > 1000);
  const css = await read("public/palestine-action.css");
  assert.match(css, /\.pa-band\.modelled svg \{ visibility:hidden/);
  assert.match(css, /\.pa-band canvas\.pa-band-3d \{ position:absolute/);
});

test("only the Palestine Action collection loads the 3D flamingo band", async () => {
  const { execFileSync } = await import("node:child_process");
  const out = execFileSync("grep", ["-rl", "flamingo-band.js", "dist/client", "--include=*.html"], { cwd: new URL("..", import.meta.url), encoding: "utf8" }).trim().split("\n");
  assert.deepEqual(out, ["dist/client/research/palestine-action/index.html"]);
});

test("3D flamingo feet are aligned with the top of the border while the flat fallback stays in place", async () => {
  const source = await read("scripts/flamingo-band-3d.mjs");
  assert.match(source, /const FOOT_SOLE = 2\.1 - 2;/);
  assert.match(source, /border\.getBoundingClientRect\(\)\.top - rect\.top/);
  assert.match(source, /camera\.top = FOOT_SOLE \+ unitsTall \* ground;/);
  const bundle = await read("public/flamingo-band-3d.js");
  assert.match(bundle, /:scope > \.pa-law-lights/);
  const css = await read("public/palestine-action.css");
  assert.match(css, /\.pa-law \{ --bird:clamp\(56px,11vw,104px\); margin:0 0 2\.5rem; padding-top:calc\(var\(--bird\) \* \.98\)/);
  assert.match(css, /\.pa-band svg \{ width:calc\(var\(--bird\) \* \.89\); height:var\(--bird\); overflow:visible; display:block; \}/);
});

test("flamingos walk from left to right and the legal notice attributes the proscription to the UK government", async () => {
  const source = await read("scripts/flamingo-band-3d.mjs");
  assert.match(source, /const WALK_SPEED = 30;/);
  assert.match(source, /player\(i, time, x - loop\)/);
  assert.match(source, /player\(i, time, x \+ loop\)/);
  assert.match(source, /if \(reduce\.matches && still\) return;/);
  const html = await read("dist/client/research/palestine-action/index.html");
  assert.ok(html.includes("<p><strong>The UK government proscribed Palestine Action.</strong> It did so in July 2025 under the Terrorism Act 2000. Under that Act it is a crime to belong to it, to invite support for it, or to express support for it while being reckless about whether others will be encouraged to support it.</p>"));
  assert.ok(!html.includes("<strong>Palestine Action is a banned organisation.</strong>"));
  assert.ok(html.includes("<strong>This page is research.</strong> It does not support the organisation and does not ask anyone to. Trials are still to come. If you are a juror in one of them, please stop reading here."));
});
