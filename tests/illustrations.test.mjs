import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadIllustrations } from "../scripts/illustrations.mjs";

const root = new URL("..", import.meta.url).pathname;
const json = async (path) => JSON.parse(await readFile(join(root, path), "utf8"));

test("every drawing is used on a page, drawn inline, and saved with outlined text", async () => {
  const used = new Map();
  for (const file of (await readdir(join(root, "data/profiles"))).filter((f) => f.endsWith(".json"))) {
    const p = await json(`data/profiles/${file}`);
    for (const a of p.artworks ?? []) if (a.svg) used.set(a.svg, { page: p.path ?? `/research/${p.id}/`, ...a });
  }
  const statement = await readFile(join(root, "data/elbit-systems.html"), "utf8");
  for (const [, id] of statement.matchAll(/<!-- drawing:([a-z0-9-]+)\|/g)) {
    used.set(id, { page: "/research/elbit-systems/" });
  }
  for (const [id] of await loadIllustrations(join(root, "data"), (where, why) => assert.fail(`${where}: ${why}`))) {
    const a = used.get(id);
    assert.ok(a, `${id} is not placed on any page`);
    const html = await readFile(join(root, `public${a.page}index.html`), "utf8");
    assert.ok(html.includes(`/illustrations/${id}.svg`), id);
    assert.ok(html.includes('<svg class="it-ill" role="img"'), id);
    const saved = await readFile(join(root, `public/illustrations/${id}.svg`), "utf8");
    assert.doesNotMatch(saved, /<text|var\(--/, id);
    assert.doesNotMatch(saved, /NaN|undefined/, id);
  }
});

test("a drawing with scripts, raw colours or tiny text is refused", async () => {
  const dir = await mkdtemp(join(tmpdir(), "ill-"));
  await mkdir(join(dir, "illustrations"));
  const wrap = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 600">${inner}</svg>`;
  await writeFile(join(dir, "illustrations/script.svg"), wrap("<script>1</script>"));
  await writeFile(join(dir, "illustrations/colour.svg"), wrap('<rect width="9" height="9" fill="#ff0000"/>'));
  await writeFile(join(dir, "illustrations/tiny.svg"), wrap('<text x="1" y="9" font-size="12" class="t-b f-ink">small</text>'));
  const failures = [];
  await loadIllustrations(dir, (where) => failures.push(where));
  assert.deepEqual([...new Set(failures)].sort(), ["illustrations/colour.svg", "illustrations/script.svg", "illustrations/tiny.svg"]);
});

test("the Filton preview shows the camera grid", async () => {
  const { cards } = await json("public/og/cards.json");
  assert.equal(cards["research-filton-evidence"].picture.src, "/illustrations/filton-53-cameras.svg");
});
