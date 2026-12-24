// Search, sharing and machine-readable metadata for every page.
//
// One place builds the description, Open Graph and Twitter tags, the JSON-LD
// record and the links to the Markdown and JSON copies. Structured data states
// only what the page itself states: its title, summary, sources and the date
// they were last checked.

import { clip } from "./share-cards.mjs";

const SECTIONS = { research: ["Research", "/research/"], nuances: ["Legal nuances", "/nuances/"], "independent-tribunals": ["Independent tribunals", "/independent-tribunals/"], legal: ["Legal", "/legal/"], petitions: ["Petitions", "/petitions/"], forensics: ["Forensics", "/forensics/"], "legal-structures": ["Legal structures", "/legal-structures/"] };
const MAX_CITATIONS = 60;

export function pageHead({ site, abs, cards, escapeHtml: e }) {
  const org = { "@type": "Organization", "@id": `${site.url}/#organization`, name: site.name, url: `${site.url}/` };
  const imageType = (image) => image.type || ({ ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" }[image.src.slice(image.src.lastIndexOf(".")).toLowerCase()]);

  function breadcrumbs(path, title) {
    const [root, child] = path.split("/").filter(Boolean);
    const trail = [[site.name, "/"]];
    if (child && SECTIONS[root]) trail.push(SECTIONS[root]);
    trail.push([title, path]);
    return { "@type": "BreadcrumbList", itemListElement: trail.map(([name, href], i) => ({ "@type": "ListItem", position: i + 1, name, item: abs(href) })) };
  }

  /**
   * seo: { type, date, sources: [{ title, url, publisher, date }], keywords, json, markdown }
   * card: see share-cards.mjs. canonical and robots are for forwarding pages only.
   */
  return function head({ title, fullTitle, description, path, image, seo = {}, card = {}, canonical = path, robots, extra = "" }) {
    const heading = fullTitle ?? `${title} — ${site.name}`;
    const share = cards.forPage({ path: canonical, title, description, image, card, date: seo.date });
    const type = seo.type ?? "WebPage";
    const isArticle = type === "Article";
    // The card's main point, where a page has one, is the clearest short description.
    const lead = card.takeaway || description;
    const social = clip(lead, 300);
    const record = {
      "@type": type, "@id": `${abs(canonical)}#page`, url: abs(canonical), ...(isArticle ? { headline: clip(title, 110), mainEntityOfPage: abs(canonical) } : { name: title }),
      description: social, inLanguage: "en-GB", isAccessibleForFree: true, license: site.license.url, image: abs(share.src),
      ...(seo.date ? { dateModified: seo.date } : {}),
      author: { "@id": org["@id"] }, publisher: { "@id": org["@id"] }, isPartOf: { "@id": `${site.url}/#website` },
      ...(seo.keywords?.length ? { keywords: seo.keywords.map((k) => k.replaceAll("-", " ")).join(", ") } : {}),
      ...(seo.sources?.length ? { citation: seo.sources.slice(0, MAX_CITATIONS).map((s) => ({ "@type": "CreativeWork", name: s.title, url: s.url, ...(s.publisher ? { publisher: s.publisher } : {}), ...(s.date ? { datePublished: s.date } : {}) })) } : {}),
      ...(seo.markdown || seo.json ? { encoding: [...(seo.markdown ? [{ "@type": "MediaObject", encodingFormat: "text/markdown", contentUrl: abs(seo.markdown) }] : []), ...(seo.json ? [{ "@type": "MediaObject", encodingFormat: "application/json", contentUrl: abs(seo.json) }] : [])] } : {}),
    };
    const website = { "@type": "WebSite", "@id": `${site.url}/#website`, name: site.name, url: `${site.url}/`, publisher: { "@id": org["@id"] } };
    const graph = JSON.stringify({ "@context": "https://schema.org", "@graph": [record, breadcrumbs(canonical, title), org, website] }).replaceAll("<", "\\u003c");
    return `<title>${e(heading)}</title>
<meta name="description" content="${e(clip(lead, 160))}">
<link rel="canonical" href="${abs(canonical)}">
<meta name="robots" content="${robots ?? "index, follow, max-image-preview:large, max-snippet:-1"}">
<meta property="og:site_name" content="${e(site.name)}">
<meta property="og:locale" content="en_GB">
<meta property="og:title" content="${e(heading)}">
<meta property="og:description" content="${e(social)}">
<meta property="og:type" content="${isArticle ? "article" : "website"}">
<meta property="og:url" content="${abs(canonical)}">
<meta property="og:image" content="${abs(share.src)}">
<meta property="og:image:alt" content="${e(share.alt ?? "")}">
<meta property="og:image:width" content="${share.width}">
<meta property="og:image:height" content="${share.height}">
<meta property="og:image:type" content="${imageType(share)}">
${isArticle && seo.date ? `<meta property="article:modified_time" content="${e(seo.date)}">\n` : ""}<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@${e(new URL(site.contact.x).pathname.slice(1))}">
<meta name="twitter:title" content="${e(heading)}">
<meta name="twitter:description" content="${e(clip(lead, 200))}">
<meta name="twitter:image" content="${abs(share.src)}">
<meta name="twitter:image:alt" content="${e(share.alt ?? "")}">
${seo.markdown ? `<link rel="alternate" type="text/markdown" href="${e(seo.markdown)}" title="${e(title)} (Markdown)">\n` : ""}${seo.json ? `<link rel="alternate" type="application/json" href="${e(seo.json)}" title="${e(title)} (JSON)">\n` : ""}<link rel="icon" href="/favicon.svg">
${extra}<script type="application/ld+json">${graph}</script>`;
  };
}
