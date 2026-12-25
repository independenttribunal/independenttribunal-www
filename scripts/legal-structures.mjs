import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Legal structures: one hub, one page per jurisdiction, one page per type of
// structure, and a guide to ownership registers. Everything comes from
// data/legal-structures/*.json. Structures are listed once and shown on both
// their jurisdiction page (in full) and their type page (as a comparison row).

export const hubPath = "/legal-structures/";
const pathOf = (id) => `${hubPath}${id}/`;
const HUB_TITLE = "Legal structures: UK and offshore entity types compared";
const HUB_DESCRIPTION = "Compare legal structures in the UK, Jersey, Guernsey, Sark, Isle of Man, BVI, Cayman and beyond: who is liable, who runs each one and which law applies.";
const LIMITS = "Not legal advice. The sources confirm that each structure exists and which law creates it. The liability and “who runs it” entries are general legal knowledge that we have not yet checked line by line, so read the law itself before relying on them.";

// Groups in page order. Those without a type page appear only on jurisdiction pages.
const GROUPS = [
  ["companies", "Companies"], ["partnerships", "Partnerships"], ["llps-and-llcs", "LLPs and LLCs"], ["cell-companies", "Cell companies"],
  ["foundations", "Foundations"], ["trusts", "Trusts"], ["charities-and-mutuals", "Charities, co-operatives and associations"],
  ["unincorporated", "Working for yourself"], ["funds", "Investment funds"], ["public-bodies", "Public and chartered bodies"], ["foreign-registration", "Foreign entities that register locally"],
];
// The hub's short table: the forms most people in the UK are choosing between.
const COMMON_UK = ["sole-trader", "private-company-limited-by-shares-ltd", "limited-liability-partnership-llp", "company-limited-by-guarantee", "community-interest-company-cic", "charitable-incorporated-organisation-cio", "co-operative-society", "unincorporated-association"];

const exists = (s) => s.status !== "does not exist";
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export async function loadLegalStructures(dataDir, fail) {
  const read = async (name) => JSON.parse(await readFile(join(dataDir, "legal-structures", `${name}.json`), "utf8"));
  const [{ about, checked, structures }, { jurisdictions }, { topics }] = await Promise.all(["structures", "jurisdictions", "topics"].map(read));
  const where = "legal-structures";
  if (!DAY.test(checked)) fail(where, "checked date required");
  const places = new Set(jurisdictions.map((j) => j.id));
  const groups = new Set(GROUPS.map(([id]) => id));
  const seen = new Set();
  for (const s of structures) {
    const key = `${s.jurisdiction}#${s.id}`;
    if (!/^[a-z0-9-]+$/.test(s.id) || seen.has(key)) fail(where, `${key}: unique safe id required`);
    seen.add(key);
    if (!places.has(s.jurisdiction)) fail(where, `${key}: unknown jurisdiction`);
    if (!groups.has(s.group)) fail(where, `${key}: unknown group "${s.group}"`);
    for (const k of ["name", "legal_personality", "liability", "run_by", "law", "register", "status"]) if (!s[k]?.trim()) fail(where, `${key}: missing ${k}`);
    if (!/^https:\/\//.test(s.source ?? "")) fail(where, `${key}: https source required`);
    if (!["official", "secondary"].includes(s.source_type)) fail(where, `${key}: source_type must be official or secondary`);
  }
  for (const id of COMMON_UK) if (!seen.has(`united-kingdom#${id}`)) fail(where, `hub table names a missing structure "${id}"`);
  const pages = new Set();
  for (const p of [...jurisdictions, ...topics]) {
    if (!/^[a-z0-9-]+$/.test(p.id) || pages.has(p.id)) fail(where, `${p.id}: unique safe page id required`);
    pages.add(p.id);
  }
  for (const j of jurisdictions) {
    if (!j.lede?.trim() || !j.intro?.length) fail(where, `${j.id}: lede and intro required`);
    for (const k of ["owner_register", "anonymous_accounts"]) if (!/^https:\/\//.test(j[k]?.source ?? "")) fail(where, `${j.id}: ${k} needs a source`);
  }
  for (const t of topics) for (const k of ["title", "description", "lede"]) if (!t[k]?.trim()) fail(where, `${t.id}: missing ${k}`);
  return { about, checked, structures, jurisdictions, topics };
}

export const legalStructurePaths = (d) => [hubPath, ...d.jurisdictions.map((j) => pathOf(j.id)), ...d.topics.map((t) => pathOf(t.id))];

export const legalStructureTiles = (d) => [
  { kind: "guide", id: "legal-structures", title: "Legal structures: UK and offshore compared", label: `${d.structures.filter(exists).length} structures · ${d.jurisdictions.length} jurisdictions`, summary: HUB_DESCRIPTION, tags: ["uk", "legal-structures"], href: hubPath, uk: true },
  ...d.topics.map((t) => ({ kind: "guide", id: t.id, title: t.title, label: "Legal structures", summary: t.description, tags: ["uk", "legal-structures"], href: pathOf(t.id), uk: true })),
];

export async function publishLegalStructures({ data: d, put, page, inline, escapeHtml: e, site, built }) {
  const { checked, structures, jurisdictions, topics } = d;
  const place = new Map(jurisdictions.map((j) => [j.id, j]));
  const inPlace = (id) => structures.filter((s) => s.jurisdiction === id);
  const inGroup = (id) => jurisdictions.flatMap((j) => inPlace(j.id).filter((s) => s.group === id));
  const hrefOf = (s) => `${pathOf(s.jurisdiction)}#${s.id}`;
  // Sark publishes its documents on its website builder's file host.
  const host = (url) => url.startsWith("https://img1.wsimg.com/blobby/go/5ff82f30-38d7-4ae5-98f1-e93b4ee65820/") ? "Sark government" : new URL(url).hostname.replace(/^www\./, "");
  const src = (url, label) => `<a href="${e(url)}" rel="noopener">${e(label ?? host(url))}</a>`;
  const table = (caption, columns, rows) => `<div class="table-wrap" role="region" aria-label="${e(caption)}" tabindex="0"><table class="nuance-table ls-table${columns.length < 4 ? " ls-narrow" : ""}"><caption>${e(caption)}</caption><thead><tr>${columns.map((c) => `<th scope="col">${e(c)}</th>`).join("")}</tr></thead><tbody>${rows.map(([first, ...rest]) => `<tr><th scope="row">${first}</th>${rest.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  const toc = (items) => `<nav class="ls-toc" aria-label="On this page"><p>On this page</p><ul>${items.map(([id, label]) => `<li><a href="#${id}">${e(label)}</a></li>`).join("")}</ul></nav>`;
  const style = `<style>
    .ls-table { min-width: 40rem; }
    .ls-table.ls-narrow { min-width: 0; }
    .ls-table caption { text-align: left; font: 500 12px/1.5 var(--it-mono); color: var(--it-muted); padding: .7rem 0 .2rem; }
    .nuance-table.ls-table tbody th { font: 700 1em/1.4 var(--it-sans); letter-spacing: 0; text-transform: none; color: var(--it-ink); border-bottom-color: var(--it-line); }
    .ls-toc { margin: 1.8rem 0; padding: 1rem 1.2rem; background: var(--it-paper-2); }
    .ls-toc p { margin: 0 0 .3rem; font: 500 12px/1.5 var(--it-mono); letter-spacing: .05em; text-transform: uppercase; color: var(--it-muted); }
    .ls-toc ul { margin: 0; padding: 0; list-style: none; columns: 2; column-gap: 2rem; }
    .ls-toc li { margin: 0; padding: .2rem 0; break-inside: avoid; font-size: 1rem; line-height: 1.4; }
    .ls-entry { border-top: 1px solid var(--it-line); padding: 1.3rem 0 .4rem; }
    .ls-entry h3 { margin: 0 0 .4rem; }
    .ls-entry p { margin: .3rem 0; }
    .ls-entry .facts { margin: .8rem 0; padding: 0; border: 0; gap: .25rem 1rem; font-size: 1rem; line-height: 1.5; }
    main h2, main h3, .ls-entry { scroll-margin-top: 5rem; }
    .ls-entry dd { overflow-wrap: anywhere; }
    .ls-full { max-height: none; }
    .ls-full .ls-table { min-width: 64rem; font-size: .95rem; }
    .ls-full tbody .ls-place th { padding-top: 1.6rem; font-size: 1.15rem; border-bottom: 1px solid var(--it-ink); }
    .ls-full tbody th { background: var(--it-paper); }
    .ls-full .ls-place span { position: sticky; left: 0; }
    .ls-jump { line-height: 1.9; }
    .ls-full tbody { scroll-margin-top: 5rem; }
    @media (min-width: 900px) { .ls-full { width: min(80rem, calc(100vw - 3rem)); margin-left: 50%; transform: translateX(-50%); } }
    @media (max-width: 560px) { .ls-toc ul { columns: 1; } .ls-entry .facts dd { margin-bottom: .35rem; } .ls-full tbody th[scope="row"] { position: sticky; left: 0; width: 9.5rem; min-width: 9.5rem; } }
  </style>`;
  const limits = `<h2 id="limits">How far to trust this page</h2><p class="why">${e(LIMITS)}</p>`;
  const meta = `<p class="meta">Checked ${e(checked)} · <a href="/data/legal-structures.json">JSON</a> · <a href="${site.source_repo}/tree/main/data/legal-structures">source files</a> · <a href="${site.source_repo}/commits/main/data/legal-structures">change history</a></p>`;
  const typeList = (skip) => `<ul>${topics.filter((t) => t.id !== skip).map((t) => `<li><a href="${pathOf(t.id)}">${e(t.title)}</a></li>`).join("")}</ul>`;
  const placeList = (skip) => `<ul>${jurisdictions.filter((j) => j.id !== skip).map((j) => `<li><a href="${pathOf(j.id)}">Legal structures ${e(j.where)}</a></li>`).join("")}</ul>`;

  // Markdown copies are written from the same data as the HTML.
  const structureText = (s) => `### ${s.name}\n\n${s.note ? `${s.note}.\n\n`.replace("..", ".") : ""}${exists(s) ? `- Legal person: ${s.legal_personality}\n- Liability: ${s.liability}\n- Run by: ${s.run_by}\n- Law: ${s.law}\n- Register or regulator: ${s.register}\n- Status: ${s.status}\n` : ""}- Source (${s.source_type}): ${s.source}`;
  const sectionText = (s) => `## ${s.title}\n\n${s.text.join("\n\n")}${s.list ? `\n\n${s.list.map((x) => `- ${x}`).join("\n")}` : ""}${s.table === "accounts" ? `\n\n${jurisdictions.map((j) => `- ${j.name}: ${j.anonymous_accounts.rule} <${j.anonymous_accounts.source}>`).join("\n")}` : ""}`;
  const rowText = (s) => `- ${place.get(s.jurisdiction).name}: ${s.name}. ${exists(s) ? `Legal person: ${s.legal_personality}. Liability: ${s.liability}. Law: ${s.law}.` : "Does not exist."} <${s.source}>`;
  const ownerText = (j) => `- ${j.name}: ${j.owner_register.access}. ${j.owner_register.detail} <${j.owner_register.source}>`;
  const texts = [];

  const publish = async ({ path, title, description, kicker, body, sources, text, facts, type = "Article" }) => {
    await put(`${path.slice(1)}index.html`, page({
      title, description, path, meta,
      seo: { type, date: checked, sources, keywords: ["legal structures", "company law"], json: "/data/legal-structures.json", markdown: `${path}index.md` },
      card: { kicker: "Legal structures", takeaway: description, facts },
      body: `${style}<div class="kicker">${kicker}</div>\n${body}\n${limits}`,
    }));
    texts.push({ path, title, text: `${text}\n\n## How far to trust this page\n\n${LIMITS}` });
  };
  const cite = (list) => [...new Map(list.map((s) => [s.source, { title: s.law, url: s.source, publisher: host(s.source) }])).values()];

  // ---------- one page per jurisdiction ----------
  for (const j of jurisdictions) {
    const own = inPlace(j.id);
    const count = own.filter(exists).length;
    const groups = GROUPS.map(([id, label]) => ({ id, label, items: own.filter((s) => s.group === id) })).filter((g) => g.items.length);
    const entry = (s) => `<section class="ls-entry" id="${s.id}"><h3>${e(s.name)}${exists(s) ? "" : ": does not exist"}</h3>${s.note ? `<p>${e(s.note.replace(/\.?$/, "."))}</p>` : ""}${exists(s) ? `<dl class="facts"><dt>Legal person?</dt><dd>${e(cap(s.legal_personality))}</dd><dt>Liability</dt><dd>${e(cap(s.liability))}</dd><dt>Run by</dt><dd>${e(cap(s.run_by))}</dd><dt>Law</dt><dd>${e(cap(s.law))}</dd><dt>Registers with</dt><dd>${e(cap(s.register))}</dd>${s.status === "available" ? "" : `<dt>Status</dt><dd>${e(cap(s.status === "check current status" ? "not confirmed as still in use" : s.status))}</dd>`}</dl>` : ""}<p class="src">${s.source_type === "official" ? "Official source" : "Secondary source"}: ${src(s.source)}</p></section>`;
    await publish({
      path: pathOf(j.id), title: `Legal structures ${j.where}: ${count} types compared`, description: j.lede,
      kicker: `<a href="${hubPath}">Legal structures</a>`,
      sources: cite(own),
      facts: [{ label: "Structures", value: String(count) }, { label: "Who can see owners", value: j.owner_register.access }],
      body: `<h1>Legal structures ${e(j.where)}: ${count} types compared</h1>
<p class="lede">${inline(j.lede)}</p>
${j.intro.map((p) => `<p>${inline(p)}</p>`).join("\n")}
${toc([...groups.map((g) => [g.id, g.label]), ["owners", "Who can see the owners?"]])}
${groups.map((g) => {
        const topic = topics.find((t) => t.id === g.id);
        return `<h2 id="${g.id}">${e(g.label)} ${e(j.where)}</h2>${topic ? `<p>Compare with other places: <a href="${pathOf(topic.id)}">${e(topic.title)}</a>.</p>` : ""}${g.items.map(entry).join("\n")}`;
      }).join("\n")}
<h2 id="owners">Who can see who owns a company ${e(j.where)}?</h2>
<p><strong>${e(j.owner_register.access)}.</strong> ${e(j.owner_register.detail)} <span class="src">Source: ${src(j.owner_register.source)}</span></p>
<p>Banks must still know who their customer is: anonymous accounts are prohibited under ${e(j.anonymous_accounts.rule)}.${j.anonymous_accounts.basis ? ` ${e(j.anonymous_accounts.basis)}` : ""} <span class="src">Source: ${src(j.anonymous_accounts.source)}</span></p>
<p><a href="${pathOf("company-ownership-registers")}">Compare ownership registers across all ${jurisdictions.length} jurisdictions</a>.</p>
<h2 id="other-places">Legal structures in other places</h2>
${placeList(j.id)}`,
      text: `${j.lede}\n\n${j.intro.join("\n\n")}\n\n${groups.map((g) => `## ${g.label} ${j.where}\n\n${g.items.map(structureText).join("\n\n")}`).join("\n\n")}\n\n## Who can see who owns a company ${j.where}?\n\n${ownerText(j)}\n- Anonymous bank accounts are prohibited: ${j.anonymous_accounts.rule} <${j.anonymous_accounts.source}>`,
    });
  }

  // ---------- one page per type, and the ownership-register guide ----------
  const ownersTable = () => table("Who can see company owners, by jurisdiction", ["Jurisdiction", "Access", "Detail", "Source"], jurisdictions.map((j) => [`<a href="${pathOf(j.id)}">${e(j.name)}</a>`, e(j.owner_register.access), e(j.owner_register.detail), src(j.owner_register.source)]));
  const accountsTable = () => table("The rule against anonymous accounts, by jurisdiction", ["Jurisdiction", "Rule", "Source"], jurisdictions.map((j) => [e(j.name), `${e(j.anonymous_accounts.rule)}${j.anonymous_accounts.basis ? `. ${e(j.anonymous_accounts.basis)}` : ""}`, src(j.anonymous_accounts.source)]));
  const section = (s) => `<h2 id="${s.id}">${inline(s.title)}</h2>\n${s.text.map((p) => `<p>${inline(p)}</p>`).join("\n")}${s.list ? `<ul>${s.list.map((x) => `<li>${inline(x)}</li>`).join("")}</ul>` : ""}${s.table === "accounts" ? accountsTable() : ""}`;
  for (const t of topics) {
    const rows = t.guide ? [] : inGroup(t.id);
    const heading = t.guide ? "Which ownership registers are public?" : `${t.label} compared by jurisdiction`;
    const places = new Set(rows.filter(exists).map((s) => s.jurisdiction));
    await publish({
      path: pathOf(t.id), title: t.title, description: t.description,
      kicker: `<a href="${hubPath}">Legal structures</a>`,
      sources: t.guide ? jurisdictions.flatMap((j) => [{ title: `${j.name}: ownership register access`, url: j.owner_register.source, publisher: host(j.owner_register.source) }, { title: j.anonymous_accounts.rule, url: j.anonymous_accounts.source, publisher: host(j.anonymous_accounts.source) }]) : cite(rows),
      facts: t.guide ? ["Public", "Legitimate interest", "Not public", "No register"].map((access) => ({ label: access, value: `${jurisdictions.filter((j) => j.owner_register.access === access).length} of ${jurisdictions.length}` })) : [{ label: "Forms compared", value: String(rows.filter(exists).length) }, { label: "Jurisdictions", value: String(places.size) }],
      body: `<h1>${e(t.title)}</h1>
<p class="lede">${inline(t.lede)}</p>
${toc([...(t.guide ? [["compare", heading]] : []), ...t.sections.map((s) => [s.id, s.title.replace(/\*/g, "")]), ...(t.guide ? [] : [["compare", heading]])])}
${t.guide ? `<h2 id="compare">${heading}</h2>${ownersTable()}` : ""}
${t.sections.map(section).join("\n")}
${t.guide ? "" : `<h2 id="compare">${e(heading)}</h2>${table(`${t.label}: ${rows.filter(exists).length} forms`, ["Structure", "Where", "Legal person?", "Liability", "Law"], rows.map((s) => [`<a href="${hrefOf(s)}">${e(s.name)}</a>`, e(place.get(s.jurisdiction).name), ...(exists(s) ? [e(cap(s.legal_personality)), e(cap(s.liability)), e(cap(s.law))] : ["Does not exist", "—", "—"])]))}<p>Each name links to its full entry and source.</p>`}
<h2 id="more">More on legal structures</h2>
${typeList(t.id)}
<p><a href="${hubPath}">All legal structures, by jurisdiction and type</a></p>`,
      text: `${t.lede}\n\n${t.guide ? `## ${heading}\n\n${jurisdictions.map(ownerText).join("\n")}\n\n` : ""}${t.sections.map(sectionText).join("\n\n")}${t.guide ? "" : `\n\n## ${heading}\n\n${rows.map(rowText).join("\n")}`}`,
    });
  }

  // ---------- hub ----------
  const total = structures.filter(exists).length;
  // The full list: one table, one row group per jurisdiction, in the same order as the jurisdiction pages.
  const groupLabel = new Map(GROUPS);
  const listed = (id) => GROUPS.flatMap(([g]) => inPlace(id).filter((s) => s.group === g));
  const typeCell = (s) => topics.some((t) => t.id === s.group) ? `<a href="${pathOf(s.group)}">${e(groupLabel.get(s.group))}</a>` : e(groupLabel.get(s.group));
  const columns = ["Structure", "Type", "Legal person?", "Liability", "Run by", "Law", "Source"];
  const fullTable = `<div class="table-wrap ls-full" role="region" aria-label="All legal structures" tabindex="0"><table class="nuance-table ls-table"><caption>All ${total} legal structures, by jurisdiction</caption><thead><tr>${columns.map((c) => `<th scope="col">${c}</th>`).join("")}</tr></thead>
${jurisdictions.map((j) => `<tbody id="all-${j.id}"><tr class="ls-place"><th scope="rowgroup" colspan="${columns.length}"><span><a href="${pathOf(j.id)}">${e(j.name)}</a> · ${inPlace(j.id).filter(exists).length}</span></th></tr>
${listed(j.id).map((s) => `<tr><th scope="row"><a href="${hrefOf(s)}">${e(s.name)}</a></th><td>${typeCell(s)}</td>${(exists(s) ? [s.legal_personality, s.liability, s.run_by, s.law] : ["Does not exist", "—", "—", "—"]).map((c) => `<td>${e(cap(c))}</td>`).join("")}<td>${src(s.source)}</td></tr>`).join("\n")}</tbody>`).join("\n")}
</table></div>`;
  const common = COMMON_UK.map((id) => structures.find((s) => s.jurisdiction === "united-kingdom" && s.id === id));
  const links = [
    `**A limited partnership needs somebody to be liable.** Its general partner has unlimited liability, so that role usually goes to a company. One structure becomes two. [Partnerships compared](${pathOf("partnerships")})`,
    `**The same Act gives opposite answers.** The Partnership Act 1890 makes a Scottish partnership a legal person and an English one not. [Is a partnership a legal person?](${pathOf("partnerships")}#legal-person)`,
    `**UK land pulls offshore entities onto a UK register.** A foreign entity that buys UK land must name its beneficial owners. [How that works](${pathOf("company-ownership-registers")}#overseas-entities)`,
    `**Trusts fill the gaps foundations leave.** Law firms say Bermuda has no foundation law, so purpose trusts do that job. The Cayman Islands built a company that acts like a foundation. [Foundations compared](${pathOf("foundations")})`,
    `**Abolished in one place, alive in another.** The UK stopped creating guarantee companies with share capital in 1980. Gibraltar still offers them. [Gibraltar](${pathOf("gibraltar")}#companies)`,
  ];
  await publish({
    path: hubPath, title: HUB_TITLE, description: HUB_DESCRIPTION, type: "CollectionPage",
    kicker: "Independent Tribunal · Reference", sources: cite(common),
    facts: [{ label: "Structures", value: String(total) }, { label: "Jurisdictions", value: String(jurisdictions.length) }, { label: "Data", value: "Open, with sources" }],
    body: `<h1>${e(HUB_TITLE)}</h1>
<p class="lede">${total} ways to set up a business, charity, trust, partnership or public body, across the UK and ${jurisdictions.length - 1} offshore jurisdictions. For each one: whether the law treats it as a person, who is liable, who runs it and which law creates it.</p>
${toc([["all", "Full list of legal structures"], ["what", "What is a legal structure?"], ["uk", "Common UK legal structures"], ["jurisdictions", "By jurisdiction"], ["types", "By type"], ["connections", "How they connect"], ["missing", "What is missing"]])}
<h2 id="all">Full list of legal structures</h2>
<p class="ls-jump">Jump to: ${jurisdictions.map((j) => `<a href="#all-${j.id}">${e(j.name)}</a>`).join(" · ")}</p>
${fullTable}
<h2 id="what">What is a legal structure?</h2>
<p>A legal structure is the form the law gives to a person or group doing something: running a business, holding property, raising money, looking after a cause. It decides who owns the assets, who can be sued and who pays if it goes wrong.</p>
<h3 id="legal-personality">What is legal personality?</h3>
<p>It means the law treats the structure itself as a person. A company with legal personality owns its own property and signs its own contracts. A trust or an English partnership has none, so the people behind it do those things themselves.</p>
<h2 id="uk">Common UK legal structures compared</h2>
${table("Eight common UK structures", ["Structure", "Legal person?", "Liability", "Run by"], common.map((s) => [`<a href="${hrefOf(s)}">${e(s.name)}</a>`, e(cap(s.legal_personality)), e(cap(s.liability)), e(cap(s.run_by))]))}
<p><a href="${pathOf("united-kingdom")}">See all ${inPlace("united-kingdom").filter(exists).length} UK structures</a>.</p>
<h2 id="jurisdictions">Legal structures by jurisdiction</h2>
${table(`${jurisdictions.length} jurisdictions`, ["Jurisdiction", "Structures", "Who can see company owners"], jurisdictions.map((j) => [`<a href="${pathOf(j.id)}">Legal structures ${e(j.where)}</a>`, String(inPlace(j.id).filter(exists).length), e(j.owner_register.access)]))}
<h2 id="types">Legal structures by type</h2>
<ul class="policy-list">${topics.map((t) => `<li><h3><a href="${pathOf(t.id)}">${e(t.title)}</a></h3>${inline(t.lede)}</li>`).join("")}</ul>
<h2 id="connections">How legal structures depend on each other</h2>
<ul>${links.map((x) => `<li>${inline(x)}</li>`).join("")}</ul>
<h2 id="missing">What is missing</h2>
<p>This is not yet every structure there is. Church bodies and bodies created by private Acts of Parliament are barely covered. If you know one we have missed, <a href="${e(site.contact.issues)}" rel="noopener">tell us on GitHub</a>.</p>`,
    text: `${total} structures in ${jurisdictions.length} jurisdictions.\n\n## Full list of legal structures\n\n${jurisdictions.map((j) => `### ${j.name}\n\n${listed(j.id).map(rowText).join("\n")}`).join("\n\n")}\n\n## Common UK legal structures compared\n\n${common.map(rowText).join("\n")}\n\n## By jurisdiction\n\n${jurisdictions.map((j) => `- [Legal structures ${j.where}](${site.url}${pathOf(j.id)}): ${j.lede}`).join("\n")}\n\n## By type\n\n${topics.map((t) => `- [${t.title}](${site.url}${pathOf(t.id)}): ${t.description}`).join("\n")}\n\n## How legal structures depend on each other\n\n${links.map((x) => `- ${x.replaceAll("](/", `](${site.url}/`)}`).join("\n")}`,
  });

  await put("data/legal-structures.json", { generated: built, license: site.license, about: d.about, checked, jurisdictions: jurisdictions.map((j) => ({ ...j, url: `${site.url}${pathOf(j.id)}` })), structures: structures.map((s) => ({ ...s, url: `${site.url}${hrefOf(s)}` })) });
  return texts;
}
