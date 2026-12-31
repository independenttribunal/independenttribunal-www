import tileData from "../public/data/tiles.json";
import homeData from "../data/home-sections.json";
import foiData from "../data/foi-requests.json";
import site from "../data/site.json";
import { SiteFrame } from "./site-frame";

// Tells search engines and AI agents who publishes the site.
const structuredData = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization", "@id": `${site.url}/#organization`, name: site.name, url: `${site.url}/`,
      description: site.summary, logo: `${site.url}/favicon.svg`, image: `${site.url}/og/home.jpg`,
      sameAs: [site.contact.x, site.contact.telegram, site.source_repo],
    },
    {
      "@type": "WebSite", "@id": `${site.url}/#website`, name: site.name, url: `${site.url}/`,
      description: site.summary, inLanguage: "en-GB", license: site.license.url,
      publisher: { "@id": `${site.url}/#organization` },
    },
  ],
}).replace(/</g, "\\u003c");

// The homepage lists every tile once. Featured tiles go in "Start here".
// The rest are grouped by data/home-sections.json; tiles not named in a
// section fall into "More from the record", so new pages are never hidden.

type Tile = { kind: string; id: string; title: string; href: string; external?: boolean };
const tiles = tileData.tiles as Tile[];
const byId = new Map(tiles.map((t) => [t.id, t]));
const plain = (s: string) => s.replace(/\*/g, "");

const placed = new Set<string>();
const featured: Tile[] = [];
for (const id of homeData.featured) {
  const t = byId.get(id);
  if (t && !placed.has(t.id)) {
    featured.push(t);
    placed.add(t.id);
  }
}
const sections = homeData.sections.map((s) => {
  const list = s.tiles.map((id) => byId.get(id)).filter((t): t is Tile => Boolean(t) && !placed.has(t.id));
  list.forEach((t) => placed.add(t.id));
  return { ...s, list };
});
const rest = tiles.filter((t) => !placed.has(t.id));
if (rest.length) sections.push({ id: "more", title: "More from the record", blurb: "Recently added.", href: "/research/", tiles: [], list: rest });
const indexCount = sections.reduce((n, s) => n + s.list.length, 0);

const comparison = [
  ["Defers to ministers", "Answers to the evidence"],
  ["Years per case", "Designed for minutes, for everyday disputes"],
  ["Stops at national borders", "Built for the internet"],
  ["Decided behind closed doors", "Decided on an open record"],
  ["Judges appointed from above", "Jurors selected at random"],
];
const steps = [
  ["Open a case", "Describe the disagreement in plain words."],
  ["Both sides submit", "Each party puts its evidence on the record."],
  ["Random jurors weigh it", "People selected at random, not appointed, read both sides."],
  ["A workable fix", "A recommendation both sides can act on."],
];

const foiCounts = foiData.requests.reduce<Record<string, number>>((acc, r) => { acc[r.status] = (acc[r.status] ?? 0) + 1; return acc; }, {});
const longDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

const principles = [
  ["Primary sources first", "Follow the statute, judgment or official record. Historical research imports are clearly dated and marked for review."],
  ["Findings attributed", "A tribunal's findings are quoted as its own. We never present an accusation as a verdict."],
  ["Open data, AI first", "Everything here is structured JSON, regenerated on every change, free to reuse."],
];

const ext = { target: "_blank", rel: "noopener noreferrer" } as const;

export default function Home() {
  return (
    <SiteFrame path="/"><main id="main-content" className="home">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structuredData }} />
      <section className="home-hero">
        <div className="shell">
          <p className="overline"><span /> Part of the <a href="https://planetarycouncil.org/">Planetary Council</a></p>
          <h1>Build a new system. <em>Help the old one collapse sooner.</em></h1>
          <p className="home-intro">The old system closed the door. Courts defer to ministers, Parliament can question but not block, and the Government says an inquiry is not necessary. Independent Tribunal still works inside it, with petitions, Freedom of Information requests and court records, because that is how evidence gets onto the record.</p>
          <p className="home-intro">The record is half the job. The other half is a better system: open, fast and built for the internet, where randomly selected people weigh the evidence.</p>
          <div className="home-actions">
            <a className="home-btn home-btn--violet" href="#new-system">See the new system</a>
            <a className="home-btn home-btn--line" href="/uk-complicity/">UK complicity: the current focus</a>
          </div>
          <p className="home-together"><strong>We will try to establish who is genociding and who is genocided.</strong> Independent Tribunal is part of the <a href="https://planetarycouncil.org/">Planetary Council</a>. We work together towards global peace. Our part is the law.</p>
          <p className="home-stance">Independent of every government. Not neutral about the evidence.</p>
        </div>
      </section>

      <section className="shell home-block" aria-labelledby="focus-heading">
        <h2 id="focus-heading" className="home-label">Current focus</h2>
        <p className="home-position">We are against complicity in general. Our work towards dismantling the old system is not hypocrisy. It is the purposeful strategy that adds value in the long run.</p>
        <div className="home-focus">
          <div className="home-card home-card--green">
            <small>UK complicity · Gaza</small>
            <a className="home-letter" href="/uk-complicity/#letter">
              <img src="/images/corbyn-gaza-inquiry-letter-2026-12-07-p1.png" alt="First page of Jeremy Corbyn’s letter of 7 December 2026 to the Foreign Secretary." width={1080} height={1440} />
              <img src="/images/corbyn-gaza-inquiry-letter-2026-12-07-p2.jpg" alt="Second page of the same letter, signed Jeremy Corbyn, MP for Islington North." width={1343} height={1791} />
            </a>
            <strong><a href="/uk-complicity/">The United Kingdom&apos;s role in Israeli operations in Gaza</a></strong>
            <span>Jeremy Corbyn MP wrote to the Foreign Secretary on 7 December 2026. His letter says <a href="https://petition.parliament.uk/petitions/783252" {...ext}>petition 783252</a> has surpassed 117,000 signatures. Checked the same day, Parliament showed 116,987. The Government replied on 2 December that an inquiry is not necessary. Both pages are above, and at the top of <a href="/uk-complicity/#letter">UK complicity</a>.</span>
            <span>Channel 4 Dispatches&apos; <a href="/research/dispatches-britains-gaza-secrets-exposed/">Britain&apos;s Gaza Secrets Exposed</a> (24 September 2026) reports that Foreign Office assessments found “insufficient information” in most cases.</span>
          </div>
          <div className="home-weasel">
            <small>Weasel words watch</small>
            <p>December 2023: Israel is “committed to complying” with international humanitarian law. <a href="https://www.inkl.com/news/foreign-office-lawyers-unable-to-conclude-if-israeli-bombing-was-lawful" {...ext}>Source ↗</a></p>
            <p>September 2024: Israel is “not committed to complying”. <a href="https://bylinetimes.com/2024/11/20/uk-government-says-israel-is-not-committed-to-following-international-human-rights-law/" {...ext}>Source ↗</a></p>
            <p><strong>The F-35 parts kept flowing either way.</strong></p>
          </div>
          <a className="home-card" href="/research/hamas-deproscription/">
            <small>Case watch · Proscribed Organisations Appeal Commission</small>
            <strong>Hamas deproscription: the legal challenge</strong>
            <span>Application to the Home Secretary in April 2025, refused in July 2025, now on appeal. The appellant&apos;s lawyers announce a POAC hearing on 15–16 December 2026 on the Home Secretary&apos;s application to strike the appeal out.</span>
          </a>
          <div className="home-card home-card--poac">
            <small>Structural critique · POAC</small>
            <strong><a href="/research/poac-structural-dependence/">POAC: structural dependence, not independence</a></strong>
            <span>The Lord Chancellor appoints and pays the body that reviews the Home Secretary&apos;s refusals. Win, and the Home Secretary still has to lay the order and both Houses still have to approve it. Who designed this?</span>
            <span><a href="https://planetarycouncil.org/publications/hamas-deproscription.html" {...ext}>Planetary Council: Hamas deproscription, hearing details and FOI requests ↗</a></span>
          </div>
        </div>
      </section>

      <section id="new-system" className="home-new">
        <div className="shell">
          <p className="home-label home-label--light">The new system</p>
          <h2>A legal system for the internet, by default.</h2>
          <p className="home-new-intro">For people doing business online: the digital economy, blockchain and AI. Built on the Kleros model of decentralised arbitration, where ordinary people, not officials, decide. Minimal viable law, built from first principles.</p>
          <div className="home-new-grid">
            <div className="home-compare" role="table" aria-label="Old system compared with the new system">
              <div role="row" className="home-compare-head"><span role="columnheader">Old system</span><span role="columnheader">New system</span></div>
              {comparison.map(([o, n]) => <div role="row" key={o}><s role="cell">{o}</s><strong role="cell">{n}</strong></div>)}
            </div>
            <ol className="home-steps">
              {steps.map(([t, d], i) => <li key={t}><span>0{i + 1}</span><strong>{t}</strong><p>{d}</p></li>)}
            </ol>
          </div>
          <p className="home-demo">Work in progress: the app is a demo, and there is no live juror network yet.</p>
          <div className="home-actions">
            <a className="home-btn home-btn--white" href="/new-system/">Read the New System</a>
            <a className="home-btn home-btn--ghost" href="https://app.independenttribunal.org/" {...ext}>Try the demo app ↗</a>
            <a className="home-btn home-btn--ghost" href="https://kleros.io/" {...ext}>About Kleros ↗</a>
          </div>
        </div>
      </section>

      <section className="shell home-block" aria-labelledby="foi-heading">
        <h2 id="foi-heading" className="home-label">The old system, asked in writing: {foiData.requests.length} Freedom of Information requests</h2>
        <p className="home-foi-counts">{Object.entries(foiCounts).map(([s, n]) => <span key={s} data-status={s}>{s}: {n}</span>)}</p>
        <ul className="home-foi">
          {foiData.requests.map((r) => (
            <li key={`${r.authority}-${r.title}`}>
              <span className="home-foi-date">{longDate(r.date)}</span>
              <span className="home-foi-title">{r.title}<small>{r.authority}</small></span>
              <span className="home-foi-status" data-status={r.status}>{r.status}</span>
            </li>
          ))}
        </ul>
        <p className="home-foi-note">Status as shown on WhatDoTheyKnow on {longDate(foiData.as_of)}. <a href={foiData.profile} {...ext}>Follow every request ↗</a></p>
      </section>

      <section className="shell home-block" aria-labelledby="start-heading">
        <h2 id="start-heading" className="home-label">Start here: the ones people remember</h2>
        <div className="home-start">
          {featured.map((t) => <a key={t.id} href={t.href} {...(t.external ? ext : {})}>{plain(t.title)}</a>)}
        </div>
      </section>

      <section className="shell home-block" aria-labelledby="index-heading">
        <h2 id="index-heading" className="home-label">The rest of the record: {indexCount} pieces in {sections.length} sections</h2>
        <div className="home-index">
          {sections.map((s) => (
            <section key={s.id} className="home-index-section">
              <h3><a href={s.href}>{s.title}</a> <span>{s.list.length}</span></h3>
              <p>{s.blurb}</p>
              {"disclaimer" in s && s.disclaimer && <p className="home-disclaimer">{s.disclaimer}</p>}
              <ul>
                {s.list.map((t) => <li key={t.id}><a href={t.href} {...(t.external ? ext : {})}>{plain(t.title)}</a></li>)}
              </ul>
            </section>
          ))}
        </div>
      </section>

      <section className="hub-principles shell" aria-label="How we work">
        {principles.map(([title, body]) => <div key={title}><h2>{title}</h2><p>{body}</p></div>)}
        <a href="/legal/editorial-standards/">Our editorial standards <i>→</i></a>
      </section>
    </main></SiteFrame>
  );
}
