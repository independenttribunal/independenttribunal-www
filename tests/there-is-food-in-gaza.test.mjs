import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("the food-in-Gaza page keeps the contract, the email and the judgments apart", async () => {
  const p = JSON.parse(await read("data/profiles/there-is-food-in-gaza.json"));
  validateProfile(p, (message) => assert.fail(message));
  assert.equal(p.checked, "2026-12-22");
  const text = JSON.stringify(p.sections);
  assert.match(text, /not a famine-only line item|Not a famine-only line item|not a line item/i);
  assert.match(text, /do not violate our policies/);
  assert.match(text, /No court has tried that comparison/);
  assert.match(text, /Drosihn was acquitted/);
  assert.match(text, /may be considered in mitigation/);
  assert.match(text, /This advertising contract is not Project Nimbus/);
  const html = await read("public/research/there-is-food-in-gaza/index.html");
  assert.match(html, /There is food in Gaza/);
  assert.ok(html.includes("https://www.washingtonpost.com/technology/2025/10/15/israel-ads-youtube-famine-gaza/"));
  assert.ok(html.includes("https://www.dropsitenews.com/p/google-youtube-netanyahu-israel-propaganda-gaza-famine"));
  assert.ok((await read("public/research/index.html")).includes("/research/there-is-food-in-gaza/"));
});
