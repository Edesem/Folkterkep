import type { DanceRecord, Village } from '../types';

const COUNTRIES: Record<string, string> = {
  HUN: 'Hungary', ROU: 'Romania', SVK: 'Slovakia', UKR: 'Ukraine', SRB: 'Serbia',
  HRV: 'Croatia', AUT: 'Austria', SVN: 'Slovenia', POL: 'Poland', MDA: 'Moldova',
};

export const countryName = (iso3: string): string => COUNTRIES[iso3] ?? iso3;

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ESC[c]);

const ARCHIVE = 'https://neptanctudastar.abtk.hu/en/dances';
export const archiveUrl = (id: string): string => `${ARCHIVE}?ItemId=${encodeURIComponent(`"${id}"`)}`;

/** Archive names are often lower-case Hungarian ("legényes", "north east"); capitalise for display. */
const title = (s: string) => s.charAt(0).toLocaleUpperCase('hu') + s.slice(1);
export const displayDialect = title;

const MAX_COLLECTORS = 3;
function collectorsText(names: string[]): string {
  if (names.length <= MAX_COLLECTORS + 1) return names.join(', ');
  return `${names.slice(0, MAX_COLLECTORS).join(', ')} and ${names.length - MAX_COLLECTORS} others`;
}

function renderDance(d: DanceRecord): string {
  const yt = d.youtube ? encodeURIComponent(d.youtube) : null;
  const video = yt
    ? `<a class="video" href="https://www.youtube.com/watch?v=${yt}" target="_blank" rel="noopener" data-youtube="${yt}" aria-label="Play ${esc(d.name)} on YouTube">
         <img src="https://i.ytimg.com/vi/${yt}/mqdefault.jpg" alt="" loading="lazy" width="160" height="90"><span class="play" aria-hidden="true"></span>
       </a>`
    : `<div class="no-video">No video</div>`;
  const type = d.type && d.type.toLocaleLowerCase('hu') !== d.name.toLocaleLowerCase('hu') ? d.type : null;
  const meta = [type, d.dialect && displayDialect(d.dialect), d.year ? `recorded ${d.year}` : null]
    .filter(Boolean).map((x) => esc(String(x)));
  const collectors = d.collectors.length ? `<p class="collectors">Collected by ${esc(collectorsText(d.collectors))}</p>` : '';
  return `<li class="dance">
    ${video}
    <div class="dance-body">
      <h3>${esc(title(d.name))}</h3>
      <p class="meta">${meta.join(' · ')}</p>
      ${collectors}
      <a class="source" href="${archiveUrl(d.id)}" target="_blank" rel="noopener">${esc(d.id)}</a>
    </div>
  </li>`;
}

export function renderVillagePanel(v: Village): string {
  const alt = v.local && v.local !== v.hu ? `${esc(v.local)}, ` : '';
  const n = v.dances.length;
  return `<header class="panel-head">
    <h2>${esc(v.hu)}</h2>
    <p class="place">${alt}${esc(countryName(v.country))}${v.county ? ` · ${esc(v.county)} county` : ''}</p>
    <p class="count">${n} ${n === 1 ? 'dance' : 'dances'}${v.dialects.length ? ` · ${v.dialects.map((x) => esc(displayDialect(x))).join(', ')}` : ''}</p>
  </header>
  <ul class="dances">${v.dances.map(renderDance).join('')}</ul>`;
}

/** Privacy-enhanced YouTube player URL for playing a dance film in-page. */
export const youtubeEmbedUrl = (id: string): string =>
  `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0`;
