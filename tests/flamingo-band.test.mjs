import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");

test("Palestine Action legal notice keeps the flat flamingo band and loads the 3D band", async () => {
  const html = await read("dist/client/research/palestine-action/index.html");
  const band = html.match(/<div class="pa-band" id="pa-flamingo-band" aria-hidden="true">([\s\S]*?)<\/div>/);
  assert.ok(band, "the flamingo band is on the page");
  assert.equal((band[1].match(/<svg /g) || []).length, 5, "five flat SVG flamingos stay as the fallback");
  assert.match(html, /<script src="\/flamingo-band\.js\?v=switch-1" defer><\/script>/);
  const loader = await read("public/flamingo-band.js");
  assert.match(loader, /import\("\/flamingo-band-3d\.js\?v=switch-1"\)/);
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

test("the flamingo switch is on by default, hides both bands, stops 3D rendering and saves the choice", async () => {
  const html = await read("dist/client/research/palestine-action/index.html");
  assert.match(html, /<button type="button" class="pa-flamingo-switch" id="pa-flamingo-switch" aria-pressed="true" aria-controls="pa-flamingo-band">/);
  assert.ok(html.includes("In case you think flamingos are not serious, here is an on/off flamingo switch"));
  const css = await read("public/palestine-action.css");
  assert.match(css, /\.pa-band\[hidden\] \{ display:none!important; \}/);
  assert.match(css, /\.pa-flamingo-switch \{[^}]*var\(--it-mono\)/);
  const bundle = await read("public/flamingo-band-3d.js");
  assert.match(bundle, /cancelAnimationFrame/);

  const vm = await import("node:vm");
  const loader = await read("public/flamingo-band.js");
  function page(saved, { blocked = false } = {}) {
    const store = new Map(saved ? [["independent-tribunal.flamingos", saved]] : []);
    const element = () => {
      const classes = new Set(), attrs = new Map(), listeners = new Map();
      return {
        dataset: {}, hidden: false,
        classList: { toggle(c, on) { if (on) classes.add(c); else classes.delete(c); }, contains: (c) => classes.has(c) },
        setAttribute: (k, v) => attrs.set(k, v), getAttribute: (k) => attrs.get(k),
        addEventListener: (k, fn) => listeners.set(k, fn),
        click() { listeners.get("click")?.(); },
        getContext: () => ({}),
      };
    };
    const band = element(), law = element(), control = element(), toggle = element();
    control.hidden = true;
    band.closest = () => law;
    let loads = 0, mounts = 0, stops = 0;
    const nodes = { ".pa-band": band, ".pa-flamingo-control": control, "#pa-flamingo-switch": toggle };
    const context = {
      document: { querySelector: (q) => nodes[q] ?? null, createElement: element },
      window: { WebGL2RenderingContext: function () {}, addEventListener() {} },
      localStorage: {
        getItem(k) { if (blocked) throw new Error("blocked"); return store.get(k) ?? null; },
        setItem(k, v) { if (blocked) throw new Error("blocked"); store.set(k, v); },
      },
      load3d: async () => {
        loads++;
        return { mountFlamingoBand() { mounts++; return { stop() { stops++; } }; } };
      },
    };
    const code = loader.replace('import("/flamingo-band-3d.js?v=switch-1")', "load3d()");
    assert.notEqual(code, loader);
    vm.runInNewContext(code, context);
    return { band, law, control, toggle, store, counts: () => ({ loads, mounts, stops }) };
  }
  const settle = () => new Promise((resolve) => setImmediate(resolve));

  const p = page();
  await settle();
  assert.equal(p.control.hidden, false);
  assert.equal(p.band.hidden, false);
  assert.equal(p.toggle.getAttribute("aria-pressed"), "true");
  assert.deepEqual(p.counts(), { loads: 1, mounts: 1, stops: 0 });
  p.toggle.click();
  assert.equal(p.band.hidden, true);
  assert.equal(p.law.classList.contains("pa-flamingos-off"), true);
  assert.equal(p.toggle.getAttribute("aria-pressed"), "false");
  assert.equal(p.counts().stops, 1);
  assert.equal(p.store.get("independent-tribunal.flamingos"), "off");
  p.toggle.click();
  await settle();
  assert.equal(p.band.hidden, false);
  assert.equal(p.toggle.getAttribute("aria-pressed"), "true");
  assert.deepEqual(p.counts(), { loads: 1, mounts: 2, stops: 1 });
  assert.equal(p.store.get("independent-tribunal.flamingos"), "on");

  const off = page("off");
  await settle();
  assert.equal(off.band.hidden, true);
  assert.equal(off.toggle.getAttribute("aria-pressed"), "false");
  assert.deepEqual(off.counts(), { loads: 0, mounts: 0, stops: 0 });
  off.toggle.click();
  await settle();
  assert.deepEqual(off.counts(), { loads: 1, mounts: 1, stops: 0 });

  const early = page();
  early.toggle.click();
  await settle();
  assert.equal(early.counts().mounts, 0, "switching off while loading prevents the 3D band from mounting");

  const blocked = page(undefined, { blocked: true });
  await settle();
  assert.equal(blocked.band.hidden, false);
  blocked.toggle.click();
  assert.equal(blocked.band.hidden, true);
});
