// One small map of connected pages, shown on every page it lists. The links live in data/case-map.json.
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const loadCaseMap = async (dataDir) => JSON.parse(await readFile(join(dataDir, "case-map.json"), "utf8"));
const linksOf = (map) => map.groups.flatMap((g) => g.links);
const pageOf = (href) => href.split("#")[0];

export function validateCaseMap(map, linkTargets, fail) {
  const where = "case-map";
  if (!map.title?.trim() || !map.note?.trim()) fail(where, "title and note are required");
  const seen = new Set();
  for (const group of map.groups) if (!group.title?.trim() || !group.links?.length) fail(where, "every group needs a title and links");
  for (const link of linksOf(map)) {
    const [path, anchor] = link.href.split("#");
    if (!link.label?.trim()) fail(where, `link without label: ${link.href}`);
    if (seen.has(link.href)) fail(where, `listed twice: ${link.href}`);
    seen.add(link.href);
    if (!linkTargets.has(path)) fail(where, `unknown page ${path}`);
    else if (anchor && !linkTargets.get(path).has(anchor)) fail(where, `unknown section ${link.href}`);
  }
  for (const hub of map.hubs) if (!seen.has(hub)) fail(where, `hub ${hub} is not in the map`);
}

// { top, bottom } for a page: a closed strip at the top, or on a hub a jump link and the open map at the end.
export function caseMapFor(map, path, e) {
  if (!linksOf(map).some((l) => pageOf(l.href) === path)) return { top: "", bottom: "" };
  const groups = map.groups
    .map((g) => ({ ...g, links: g.links.filter((l) => !l.not_on?.includes(path)) }))
    .filter((g) => g.links.length);
  const count = new Set(groups.flatMap((g) => g.links.map((l) => l.href))).size;
  const lists = `<p class="case-map-note">${e(map.note)}</p><div class="case-map-groups">${groups.map((g) =>
    `<div><p class="case-map-title">${e(g.title)}</p><ul>${g.links.map((l) => {
      const status = l.status ? ` <span>${e(l.status)}</span>` : "";
      return l.href === path ? `<li><a href="${e(l.href)}" aria-current="page">${e(l.label)}</a>${status}</li>` : `<li><a href="${e(l.href)}">${e(l.label)}</a>${status}</li>`;
    }).join("")}</ul></div>`).join("")}</div>`;
  if (map.hubs.includes(path)) return {
    top: `<nav class="case-map case-map-jump" aria-label="Connected pages"><a href="#case-map"><strong>${e(map.title)}</strong> See all ${count} connected pages ↓</a></nav>`,
    bottom: `<nav class="case-map case-map-open" id="case-map" aria-labelledby="case-map-heading"><h2 id="case-map-heading">${e(map.title)}: the map</h2>${lists}</nav>`,
  };
  return { top: `<nav class="case-map" aria-label="Connected pages"><details><summary><strong>${e(map.title)}</strong> ${count} connected pages</summary>${lists}</details></nav>`, bottom: "" };
}

export const caseMapPages = (map) => [...new Set(linksOf(map).map((l) => pageOf(l.href)))];
