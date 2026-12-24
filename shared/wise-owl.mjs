// The Wise Owl: an invented prosecutor in a mortarboard, silks and bands, with a cigar.
// Satire. It carries no Crown Prosecution Service mark, and its caption says it is not the CPS.
const CODE_URL = "https://www.cps.gov.uk/publication/code-crown-prosecutors";

const ART = `<svg class="wise-owl-art" viewBox="0 0 260 320" role="img" aria-label="Cartoon owl in a mortarboard, black silk gown and white court bands, smoking a cigar">
<g stroke="var(--it-ink)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
<path d="M100 292v14M112 292v14M124 292v14M142 292v14M154 292v14M166 292v14" fill="none" stroke="var(--it-warn)" stroke-width="6"/>
<path d="M66 82C56 150 54 210 84 290h98c30-80 28-140 18-208-22-20-112-20-134 0Z" fill="var(--it-line)"/>
<path d="M64 84 60 52l34 18ZM202 84l4-32-34 18Z" fill="var(--it-line)"/>
<path d="M66 158C34 178 22 236 20 296h82l14-118ZM200 158c32 20 44 78 46 138h-82l-14-118Z" fill="var(--it-ink)"/>
<path d="M46 214c-6 26-8 50-8 70M70 200c-6 30-8 58-8 84M220 214c6 26 8 50 8 70M196 200c6 30 8 58 8 84" fill="none" stroke="var(--it-faint)" stroke-width="2"/>
<path d="M112 214q7 8 14 0 7 8 14 0 7 8 14 0M108 236q8 8 16 0 8 8 16 0 8 8 16 0M108 258q8 8 16 0 8 8 16 0 8 8 16 0" fill="none" stroke="var(--it-muted)" stroke-width="2"/>
<path d="M133 172 116 222l14 4 5-34 5 34 14-4-17-50Z" fill="var(--it-paper)"/>
<circle cx="100" cy="116" r="33" fill="var(--it-paper)"/><circle cx="166" cy="116" r="33" fill="var(--it-paper)"/>
<circle cx="103" cy="118" r="18" fill="var(--it-mark)"/><circle cx="163" cy="118" r="18" fill="var(--it-mark)"/>
<circle cx="105" cy="119" r="8" fill="var(--it-ink)"/><circle cx="161" cy="119" r="8" fill="var(--it-ink)"/>
<path d="M69 104q30-16 62 2M197 104q-30-16-62 2" fill="none" stroke-width="5"/>
<path d="M121 138h24l-12 26Z" fill="var(--it-warn)"/>
<path d="m138 156 58 14-3 12-58-14Z" fill="var(--it-warn)"/><path d="m156 160 7 2-3 12-7-2Z" fill="var(--it-mark)" stroke-width="2"/><path d="m196 170 9 2-3 12-9-2Z" fill="var(--it-accent)"/>
<path d="M212 168c14-10-4-20 10-32s-2-20 8-32" fill="none" stroke="var(--it-faint)"/>
<path d="M84 56v22c20 14 78 14 98 0V56Z" fill="var(--it-ink)"/>
<path d="M133 14 30 48l103 34 103-34Z" fill="var(--it-ink)"/>
<path d="M133 48 46 58v34" fill="none" stroke="var(--it-mark)" stroke-width="4"/><path d="m40 92-4 22h20l-4-22Z" fill="var(--it-mark)"/>
</g></svg>`;

export function validOwl(owl) {
  return Array.isArray(owl?.say) && owl.say.length > 0 && owl.say.every((line) => typeof line === "string" && line.trim());
}

export function wiseOwlHtml(owl, escapeHtml) {
  const e = escapeHtml;
  return `<figure class="wise-owl"><div class="wise-owl-scene">${ART}<blockquote class="wise-owl-bubble"><p class="wise-owl-name">The Wise Owl, prosecutor (fictional)</p>${owl.say.map((line) => `<p>${e(line)}</p>`).join("")}</blockquote></div><figcaption>Satire. The owl is invented and does not speak for the Crown Prosecution Service. The real test is “a realistic prospect of conviction”, and then whether the public interest requires a prosecution: <a href="${CODE_URL}" target="_blank" rel="noopener noreferrer">Code for Crown Prosecutors</a>.</figcaption></figure>`;
}

export const wiseOwlText = (owl) => `Satire, the Wise Owl (a fictional prosecutor, not the Crown Prosecution Service): “${owl.say.join(" ")}”\n`;

export const wiseOwlCss = `
        .wise-owl { margin:1.5rem 0; }
        .wise-owl-scene { display:grid; grid-template-columns:minmax(0,13rem) minmax(0,1fr); gap:1.75rem; align-items:center; }
        .wise-owl-art { display:block; width:100%; height:auto; }
        .wise-owl .wise-owl-bubble { position:relative; margin:0; padding:1.1rem 1.25rem; border:2px solid var(--it-ink); border-radius:var(--it-r); background:var(--it-paper); color:var(--it-ink); }
        .wise-owl-bubble::before { content:""; position:absolute; left:-11px; top:42%; width:18px; height:18px; background:var(--it-paper); border:solid var(--it-ink); border-width:0 0 2px 2px; transform:rotate(45deg); }
        .wise-owl .wise-owl-bubble p { margin:0 0 .6rem; font-weight:600; }
        .wise-owl .wise-owl-bubble p:last-child { margin-bottom:0; }
        .wise-owl .wise-owl-bubble .wise-owl-name { color:var(--it-accent-ink); font:500 12px/1.5 var(--it-mono); text-transform:uppercase; letter-spacing:.05em; }
        .wise-owl figcaption { margin:.85rem 0 0; color:var(--it-muted); font:12px/1.6 var(--it-sans); }
        @media (max-width:600px) {
          .wise-owl-scene { grid-template-columns:minmax(0,1fr); gap:1.25rem; }
          .wise-owl-art { width:11rem; margin:0 auto; order:2; }
          .wise-owl-bubble::before { left:calc(50% - 9px); top:auto; bottom:-11px; border-width:0 2px 2px 0; }
        }`;
