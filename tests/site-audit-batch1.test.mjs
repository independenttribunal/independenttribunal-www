import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));

const DISCLAIMER = "This page draws only on publicly available sources and media reporting.";

test("Site audit batch 1 (31 December 2026): all six flagship pages pass standing rules and carry updated facts", async () => {
  const slugs = [
    "grossly-offensive",
    "mcalpine-v-bercow",
    "hamas-deproscription",
    "karim-khan",
    "rajiv-menon-kc",
    "thames-water",
  ];
  for (const slug of slugs) {
    const p = await json(`data/profiles/${slug}.json`);
    validateProfile(p, (message) => assert.fail(`${slug}: ${message}`));
    assert.equal(p.disclaimer, DISCLAIMER, `${slug} disclaimer`);
    assert.equal(p.checked, "2026-12-31", `${slug} checked date`);
    const html = await read(`public/research/${slug}/index.html`);
    assert.ok(html.includes(DISCLAIMER), `${slug} rendered disclaimer`);
  }

  const go = JSON.stringify(await json("data/profiles/grossly-offensive.json"));
  assert.match(go, /12-month community order with 150 hours of unpaid work/);
  assert.match(go, /Reform UK had expelled him/);
  assert.doesNotMatch(go, /Bussetti/);
  assert.doesNotMatch(go, /itv.com/);

  const hamas = JSON.stringify(await json("data/profiles/hamas-deproscription.json"));
  assert.match(hamas, /Proscribed Organisations Appeal Commission \(POAC\)/);
  assert.doesNotMatch(hamas, /Proscribed Organisations Appeals Commission/);
  assert.doesNotMatch(hamas, /dated research starting point/);

  const karim = JSON.stringify(await json("data/profiles/karim-khan.json"));
  assert.match(karim, /31 January 2027/);
  assert.match(karim, /fourth Prosecutor of the ICC/);

  const menon = JSON.stringify(await json("data/profiles/rajiv-menon-kc.json"));
  assert.match(menon, /reserved judgment/);
  assert.match(menon, /Rosemary Davidson KC/);

  const tw = await json("data/profiles/thames-water.json");
  const twRaw = JSON.stringify(tw);
  assert.equal(tw.sections.find((s) => s.id === "now").title, "Where it stands on 31 December 2026");
  assert.match(twRaw, /write off £6.4bn \(about 40%\) of Class A debt/);
  assert.match(twRaw, /Ofwat confirmed the same day that it had received the revised proposal/);
});
