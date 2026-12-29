import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { caseMapPages } from "../scripts/case-map.mjs";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const map = JSON.parse(await read("data/case-map.json"));
const boxOf = (html) => html.match(/<nav class="case-map[\s\S]*?<\/nav>/g)?.join("") ?? "";

test("every page in the case map shows the map, says the cases are separate, and marks itself", async () => {
  for (const path of caseMapPages(map)) {
    const box = boxOf(await read(`public${path}index.html`));
    assert.ok(box.includes("These are separate cases."), `${path} has no map or no note`);
    assert.ok(box.includes(`href="${path}" aria-current="page"`) || !map.groups.some((g) => g.links.some((l) => l.href === path)), `${path} does not mark itself`);
  }
});

test("the case map keeps live cases labelled and leaves out one link where the court order needs it", async () => {
  const links = map.groups.flatMap((g) => g.links);
  for (const name of ["Dr Rahmeh Aladwan", "Sarah Wilkinson"]) assert.equal(links.find((l) => l.label === name).status, "awaiting trial");
  assert.doesNotMatch(boxOf(await read("public/research/filton-evidence/index.html")), /sean-middlebrough/);
  assert.match(boxOf(await read("public/research/filton6/index.html")), /sean-middlebrough/);
});

test("pages outside the map do not show it", async () => {
  assert.equal(boxOf(await read("public/research/craig-wright-docket/index.html")), "");
});
