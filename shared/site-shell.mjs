// One escaped HTML renderer for React pages and build-time research pages.
// Inputs are maintained site configuration, never article HTML or user input.
const e = (value) => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const brand = () => `<a class="global-brand" href="/" aria-label="Independent Tribunal home"><span class="global-seal" aria-hidden="true">IT</span><span>Independent Tribunal</span></a>`;
const normalize = (path) => path.replace(/\/+$/, "") || "/";

export function renderSiteHeader({ navigation, path = "/" }) {
  return `<div class="global-header-surface" data-site-header><a class="global-skip" href="#main-content">Skip to content</a><header class="global-header">
    ${brand()}
    <nav aria-label="Primary">${navigation.links.map((link) => {
      const href = normalize(link.href);
      const current = normalize(path) === href;
      const section = !current && href !== "/" && normalize(path).startsWith(`${href}/`);
      return `<a href="${e(link.href)}"${current ? ' aria-current="page"' : section ? ' aria-current="location"' : ""}>${e(link.label)}</a>`;
    }).join("")}</nav>
    <button class="global-search" type="button" aria-label="Search the site" aria-haspopup="dialog" aria-keyshortcuts="/ Control+K Meta+K" hidden><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg><span>Search</span><kbd>/</kbd></button>
    <a class="global-app" href="${e(navigation.app.href)}">${e(navigation.app.label)} <span aria-hidden="true">↗</span></a>
  </header></div>`;
}

export function renderSiteFooter({ navigation, site }) {
  const links = (items) => items.map((link) => `<a href="${e(link.href)}">${e(link.label)}</a>`).join("");
  return `<div class="global-footer-surface" data-site-footer><footer class="global-footer">
    <div class="global-footer-intro">${brand()}<p class="global-footer-statement">Evidence and law, analysed from first principles.</p><p>Independent Tribunal analyses evidence, law and public records from first principles. We do not take media reporting at face value: every outlet carries a narrative, so we compile research from multiple articles, sources and primary materials, publish it in public, and only then read it. Follow the references and check the original sources. <a href="/legal/publish-first/">Publish-first disclaimer</a>.</p><p class="global-footer-pledge"><a href="/new-system/">We are not complicit in the old system. We are building the new one.</a></p></div>
    <nav aria-label="Footer navigation"><h2>Explore</h2>${links(navigation.links.slice(0, Math.ceil(navigation.links.length / 2)))}</nav>
    <nav aria-label="More to explore"><h2 aria-hidden="true">&nbsp;</h2>${links([...navigation.links.slice(Math.ceil(navigation.links.length / 2)), navigation.app])}</nav>
    <nav aria-label="Open data and standards"><h2>Open by design</h2>${links([{label:"Open data",href:"/data/index.json"},{label:"Latest changes",href:"/latest-changes/"},{label:"For AI agents",href:"/llms.txt"},{label:"Editorial standards",href:"/legal/editorial-standards/"},{label:"Publish-first disclaimer",href:"/legal/publish-first/"},{label:"Privacy",href:"/legal/privacy/"}])}</nav>
    <nav aria-label="Projects"><h2>Projects</h2>${links([{label:"Planetary Council",href:"https://planetarycouncil.org/"},{label:"War crimes",href:"https://warcrimes.planetarycouncil.org/"},{label:"Art Benchmark",href:"https://artbenchmark.org/"},{label:"Love Scale",href:"https://github.com/PlanetaryCouncil/lovescale"}])}</nav>
    <nav aria-label="Community and contact"><h2>Contact</h2>${links([{label:"Telegram · most current",href:site.contact.telegram},{label:"X / Twitter",href:site.contact.x},{label:"GitHub",href:site.source_repo},{label:"Corrections and sources",href:site.contact.issues}])}${site.contact.private ? `<a href="mailto:${e(site.contact.private)}">Private contact</a>` : ""}</nav>
    <div class="global-footer-bottom"><span>© 2026 Independent Tribunal</span><a href="${e(site.license.url)}">Our text and data: ${e(site.license.name)}</a></div>
  </footer></div><script src="/read-aloud.js" defer></script><script src="/search.js" defer></script>`;
}
