import type { DanceRecord, Village } from '../types';
import { hasAudio } from './filter';
import { archiveBase, countryName, displayDialect, displayType, t, tn } from './i18n';
import { capitalise } from './text';

export { countryName, displayDialect };

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ESC[c]);

export const archiveUrl = (id: string): string => `${archiveBase()}?ItemId=${encodeURIComponent(`"${id}"`)}`;

const MAX_COLLECTORS = 3;
function collectorsText(names: string[]): string {
  if (names.length <= MAX_COLLECTORS + 1) return names.join(', ');
  return t('andOthers', { names: names.slice(0, MAX_COLLECTORS).join(', '), n: names.length - MAX_COLLECTORS });
}

/**
 * How a film's sound is stated, in the page language: the badge text, its tooltip and the record
 * card's value. Every film says it, so a viewer can tell a silent film from a broken video.
 */
export function soundLabel(d: DanceRecord): { sound: boolean; badge: string; title: string; record: string } {
  const sound = hasAudio(d);
  return sound
    ? { sound, badge: t('soundFilm'), title: t('soundFilmTitle'), record: t('recYes') }
    : { sound, badge: t('noSoundFilm'), title: t('noSoundFilmTitle'), record: t('recNo') };
}

/** One film's card; `take` numbers it within its dance group ([1, 3] is the first of three). */
function renderDance(d: DanceRecord, take?: [number, number]): string {
  const yt = d.youtube ? encodeURIComponent(d.youtube) : null;
  const takeBadge = take
    ? ` <span class="take"><span aria-hidden="true">${take[0]}/${take[1]}</span><span class="sr-only">${esc(t('takeOf', { n: take[0], of: take[1] }))}</span></span>`
    : '';
  const label = soundLabel(d);
  const sound = ` <span class="sound-badge${label.sound ? '' : ' silent'}" title="${esc(label.title)}">${label.sound ? '<span aria-hidden="true">♪</span> ' : ''}${esc(label.badge)}</span>`;
  const video = yt
    ? `<a class="video" href="https://www.youtube.com/watch?v=${yt}" target="_blank" rel="noopener" data-youtube="${yt}" aria-label="${esc(t('play', { name: capitalise(d.name) }))} (${esc(label.title)})">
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
      <h3><span class="dance-name">${esc(capitalise(d.name))}</span>${takeBadge}${sound}</h3>
      <p class="meta">${meta.join(' · ')}</p>
      ${collectors}
      <a class="source" href="${archiveUrl(d.id)}" target="_blank" rel="noopener" aria-label="${esc(t('archiveRecord', { id: d.id }))}" title="${esc(t('archiveRecord', { id: d.id }))}">${esc(d.id)}</a>
    </div>
  </li>`;
}

export function renderVillagePanel(v: Village): string {
  const alt = v.local && v.local !== v.hu ? `${esc(v.local)}, ` : '';
  return `<header class="panel-head">
    <h2 tabindex="-1">${esc(v.hu)}</h2>
    <p class="place">${alt}${esc(countryName(v.country))}${v.county ? ` · ${esc(t('county', { name: v.county }))}` : ''}</p>
    <p class="count">${tn('films', v.dances.length)}${v.dialects.length ? ` · ${v.dialects.map((x) => esc(displayDialect(x))).join(', ')}` : ''}</p>
  </header>
  ${renderDanceList(v.dances)}`;
}

/** A dance name without stray or repeated spaces, so spacing variants group together. */
const tidy = (name: string): string => name.trim().replace(/\s+/g, ' ');

/** A village with at least this many films lists them grouped by dance; a shorter list stays flat. */
const GROUP_FROM = 7;

/**
 * The village's films. A long list is grouped by dance name (case-insensitive), in alphabetical
 * order, each film keeping its archive order, so a teacher can go straight to the village's csárdás
 * or lassú. A name with several films is an open, collapsible section with its film count; a name
 * with one film is listed on its own in its alphabetical place, so no header repeats its title.
 */
function renderDanceList(dances: DanceRecord[]): string {
  if (dances.length < GROUP_FROM) return `<ul class="dances">${dances.map((d) => renderDance(d)).join('')}</ul>`;
  const groups = new Map<string, DanceRecord[]>();
  for (const d of dances) {
    const key = tidy(d.name).toLocaleLowerCase('hu');
    groups.set(key, [...(groups.get(key) ?? []), d]);
  }
  const sorted = [...groups.values()]
    .map((films) => ({ name: capitalise(tidy(films[0].name)), films }))
    .sort((a, b) => a.name.localeCompare(b.name, 'hu'));
  const out: string[] = [];
  // An index of the dance groups at the top, so a teacher can jump to the village's legényes (village-panel.ts scrolls).
  const indexed = sorted.filter((g) => g.films.length > 1);
  if (indexed.length > 1)
    out.push(
      `<nav class="dance-index" aria-label="${esc(t('danceIndex'))}">${indexed
        .map(
          (g, i) =>
            `<button type="button" class="dance-chip" data-jump="${i}">${esc(g.name)} <span class="chip-count">${g.films.length}</span></button>`,
        )
        .join('')}</nav>`,
    );
  let group = 0;
  let singles: string[] = [];
  const flush = () => {
    if (singles.length) out.push(`<ul class="dances">${singles.join('')}</ul>`);
    singles = [];
  };
  for (const { name, films } of sorted) {
    if (films.length === 1) {
      singles.push(renderDance(films[0]));
      continue;
    }
    flush();
    out.push(`<details class="dance-group" data-group-index="${group++}" open>
    <summary><span class="group-name">${esc(name)}</span> <span class="group-count">${esc(tn('films', films.length))}</span></summary>
    <ul class="dances">${films.map((d, i) => renderDance(d, [i + 1, films.length])).join('')}</ul>
  </details>`);
  }
  flush();
  return out.join('');
}

/** The film of this village with this YouTube id. */
export const findDanceByFilm = (v: Village, youtube: string): DanceRecord | undefined =>
  v.dances.find((d) => d.youtube === decodeURIComponent(youtube));

/**
 * Catalogue details of one film, as a record card: a title and labelled fields. Fields the archive
 * has no value for are left out rather than shown empty. The card is shown beside the open film.
 */
export function renderRecordCard(v: Village, d: DanceRecord): string {
  const today = [v.local && v.local !== v.hu ? v.local : null, countryName(v.country)].filter(Boolean).join(', ');
  const type = d.type && d.type.toLocaleLowerCase('hu') !== d.name.toLocaleLowerCase('hu') ? displayType(d.type) : null;
  const rows: [string, string | null][] = [
    [t('recVillage'), v.hu],
    [t('recToday'), today],
    [t('recCounty'), v.county || null],
    [t('recDialect'), d.dialect ? displayDialect(d.dialect) : null],
    [t('recType'), type],
    [t('recYear'), d.year ? String(d.year) : null],
    [
      d.collectors.length > 1 ? t('recCollectors') : t('recCollector'),
      d.collectors.length ? collectorsText(d.collectors) : null,
    ],
    [t('recArchiveNo'), d.id],
    [t('recSound'), soundLabel(d).record],
  ];
  const NUMERIC = new Set([t('recYear'), t('recArchiveNo')]);
  const fields = rows
    .filter((r): r is [string, string] => Boolean(r[1]))
    // Figures (the year, the archive number) are marked, so a theme can set them apart from names.
    .map(([k, val]) => `<dt>${esc(k)}</dt><dd${NUMERIC.has(k) ? ' class="record-num"' : ''}>${esc(val)}</dd>`)
    .join('');
  const youtube = d.youtube
    ? `<a class="record-link youtube-link" href="https://www.youtube.com/watch?v=${encodeURIComponent(d.youtube)}" target="_blank" rel="noopener">${esc(t('openOnYoutube'))}</a>`
    : '';
  return `<p class="record-title">${esc(capitalise(d.name))}</p><dl class="record">${fields}</dl><p class="record-links"><a class="record-link" href="${archiveUrl(d.id)}" target="_blank" rel="noopener">${esc(t('viewInArchive'))}</a>${youtube}</p>`;
}

/** Label for a village on the map: its Hungarian name, its present-day name and its film count. */
export const renderVillageTip = (v: Village): string =>
  `<strong>${esc(v.hu)}</strong>${v.local !== v.hu ? `<span>${esc(v.local)}</span>` : ''}<em>${esc(tn('films', v.dances.length))}</em>`;

/** Privacy-enhanced YouTube player URL for playing a dance film in-page. */
export const youtubeEmbedUrl = (id: string): string =>
  `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0`;
