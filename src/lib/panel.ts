import type { DanceRecord, Village } from '../types';
import { hasAudio } from './filter';
import { archiveBase, countryName, displayDialect, displayType, t, tn } from './i18n';

export { countryName, displayDialect };

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ESC[c]);

export const archiveUrl = (id: string): string => `${archiveBase()}?ItemId=${encodeURIComponent(`"${id}"`)}`;

/** Archive names are often lower-case Hungarian ("legényes"); capitalise for display. */
const title = (s: string) => s.charAt(0).toLocaleUpperCase('hu') + s.slice(1);

const MAX_COLLECTORS = 3;
function collectorsText(names: string[]): string {
  if (names.length <= MAX_COLLECTORS + 1) return names.join(', ');
  return t('andOthers', { names: names.slice(0, MAX_COLLECTORS).join(', '), n: names.length - MAX_COLLECTORS });
}

function renderDance(d: DanceRecord): string {
  const yt = d.youtube ? encodeURIComponent(d.youtube) : null;
  const audio = hasAudio(d);
  const sound = audio
    ? ` <span class="sound-badge" title="${esc(t('soundFilmTitle'))}"><span aria-hidden="true">♪</span> ${esc(t('soundFilm'))}</span>`
    : '';
  const video = yt
    ? `<a class="video" href="https://www.youtube.com/watch?v=${yt}" target="_blank" rel="noopener" data-youtube="${yt}" aria-label="${esc(t('play', { name: title(d.name) }))}${audio ? ` (${esc(t('soundFilmTitle'))})` : ''}">
         <img src="https://i.ytimg.com/vi/${yt}/mqdefault.jpg" alt="" loading="lazy" width="160" height="90"><span class="play" aria-hidden="true"></span>
       </a>`
    : `<div class="no-video">${esc(t('noVideo'))}</div>`;
  const type = d.type && d.type.toLocaleLowerCase('hu') !== d.name.toLocaleLowerCase('hu') ? d.type : null;
  const meta = [
    type && displayType(type),
    d.dialect && displayDialect(d.dialect),
    d.year ? t('recorded', { year: d.year }) : null,
  ]
    .filter(Boolean)
    .map((x) => esc(String(x)));
  const collectors = d.collectors.length
    ? `<p class="collectors">${esc(t('collectedBy', { names: collectorsText(d.collectors) }))}</p>`
    : '';
  return `<li class="dance">
    ${video}
    <div class="dance-body">
      <h3><span class="dance-name">${esc(title(d.name))}</span>${sound}</h3>
      <p class="meta">${meta.join(' · ')}</p>
      ${collectors}
      <a class="source" href="${archiveUrl(d.id)}" target="_blank" rel="noopener">${esc(d.id)}</a>
    </div>
  </li>`;
}

export function renderVillagePanel(v: Village): string {
  const alt = v.local && v.local !== v.hu ? `${esc(v.local)}, ` : '';
  return `<header class="panel-head">
    <h2>${esc(v.hu)}</h2>
    <p class="place">${alt}${esc(countryName(v.country))}${v.county ? ` · ${esc(t('county', { name: v.county }))}` : ''}</p>
    <p class="count">${tn('dances', v.dances.length)}${v.dialects.length ? ` · ${v.dialects.map((x) => esc(displayDialect(x))).join(', ')}` : ''}</p>
  </header>
  <ul class="dances">${v.dances.map(renderDance).join('')}</ul>`;
}

/** Privacy-enhanced YouTube player URL for playing a dance film in-page. */
export const youtubeEmbedUrl = (id: string): string =>
  `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0`;
