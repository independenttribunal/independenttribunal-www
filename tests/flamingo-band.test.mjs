import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");

test("Palestine Action legal notice keeps the flat flamingo band and loads the 3D band", async () => {
  const html = await read("dist/client/research/palestine-action/index.html");
  const band = html.match(/<div class="pa-band" aria-hidden="true">([\s\S]*?)<\/div>/);
  assert.ok(band, "the flamingo band is on the page");
  assert.equal((band[1].match(/<svg /g) || []).length, 5, "five flat SVG flamingos stay as the fallback");
  assert.match(html, /<script src="\/flamingo-band\.js" defer><\/script>/);
  const loader = await read("public/flamingo-band.js");
  assert.match(loader, /import\("\/flamingo-band-3d\.js"\)/);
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
