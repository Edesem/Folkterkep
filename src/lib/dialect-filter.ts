/**
 * The dialect filter's decisions: which regions the map draws, which sub-regions a tick box
 * changes, and the filter list's HTML. Pure functions of the villages and the filter state, so
 * src/main.ts only has to apply them to the map and the page.
 */
import type { Village } from '../types';
import { DIALECT_GROUPS, ISOLATES } from './dialects';
import { countMatching, dialectCounts } from './filter';
import { displayDialect, displayGroup, t, tn } from './i18n';
import { esc } from './panel';
import { dialectColors, groupColor } from './style';
import { getPalette, SHADES_PER_GROUP } from './themes';

/**
 * Regions to draw: the ticked sub-regions when a dialect filter is on; else every sub-region with
 * villages when `allSubs` (the "All sub-dialects" map view); else the main dialects, with the
 * sub-regions of `openGroup` (hovered or tapped) in place of its own region.
 */
export function visibleRegions(
  pool: Village[],
  selected: ReadonlySet<string>,
  openGroup: string | null,
  allSubs = false,
): Set<string> {
  const present = new Set(dialectCounts(pool).map((c) => c.name));
  if (selected.size) return new Set([...selected].filter((d) => present.has(d)));
  const out = new Set<string>();
  for (const g of DIALECT_GROUPS) {
    const subs = g.subs.filter((x) => present.has(x.id));
    if (!subs.length) continue;
    if (allSubs || g.id === openGroup) for (const x of subs) out.add(x.id);
    else out.add(g.id);
  }
  return out;
}

/** A tick box in the filter list: a main dialect's (`group`) or a sub-region's (`value`). */
export interface FilterBox {
  group?: string;
  value: string;
}

/**
 * Sub-region ids that a tick box adds to (`checked`) or removes from the filter. A main dialect's
 * box ticks its sub-regions that have villages in `pool`, and unticks all of them, so a ticked one
 * left without villages (e.g. by the sound filter) is cleared too.
 */
export function idsToToggle(box: FilterBox, checked: boolean, pool: Village[]): string[] {
  const group = DIALECT_GROUPS.find((g) => g.id === box.group);
  if (!group) return [box.value];
  return group.subs.map((x) => x.id).filter((id) => !checked || pool.some((v) => v.dialects.includes(id)));
}

/** The first of `wanted` (in order) that is in `listed`: where to scroll back to after a re-render. */
export const firstStillListed = (wanted: readonly string[], listed: readonly string[]): string | undefined =>
  wanted.find((id) => listed.includes(id));

export interface FilterListState {
  /** Villages left after the sound filter. */
  pool: Village[];
  selected: ReadonlySet<string>;
  /** Main dialects whose sub-regions are listed. */
  expanded: ReadonlySet<string>;
  /** Colour slot of a sub-region's region on the map (undefined: none drawn). */
  swatchSlot: (id: string) => number | undefined;
}

/** A village count, with its unit for screen readers and on hover. */
const countBadge = (n: number): string =>
  `<span class="dialect-count" aria-hidden="true" title="${esc(tn('villages', n))}">${n}</span><span class="sr-only">${esc(tn('villages', n))}</span>`;

/**
 * A sub-region's key: its region's colour and the motif drawn over it on the map, so sub-regions of
 * one main dialect differ by motif in the list too, not by tint alone.
 */
function swatchChip(slot: number | undefined): string {
  const colour = (slot === undefined ? undefined : dialectColors()[slot]) ?? 'transparent';
  const motif = slot === undefined ? 'none' : getPalette().patternKinds[slot % SHADES_PER_GROUP];
  return `<span class="swatch" data-motif="${esc(motif)}" style="--swatch:${esc(colour)}"></span>`;
}

function filterRow(id: string, count: number, state: FilterListState, swatch: boolean, cls = '', hint = ''): string {
  const on = state.selected.has(id);
  return `
    <li><label class="dialect ${cls} ${on ? 'on' : ''}"${hint ? ` title="${esc(hint)}"` : ''}>
      <input type="checkbox" value="${esc(id)}" ${on ? 'checked' : ''}>
      ${swatch ? swatchChip(state.swatchSlot(id)) : ''}
      ${
        hint
          ? `<span class="dialect-text"><span class="dialect-name">${esc(displayDialect(id))}</span><span class="dialect-hint">${esc(hint)}</span></span>`
          : `<span class="dialect-name">${esc(displayDialect(id))}</span>`
      }${countBadge(count)}
    </label></li>`;
}

/**
 * The filter list: the main dialects, each with a tick box for all its sub-regions and a button
 * to list them, then the isolates. Sub-regions without villages are left out, except a ticked one
 * (shown at 0 so it can be unticked); so is a main dialect left with none. A partly ticked main
 * dialect's box carries `data-mixed`: set it to indeterminate after inserting the HTML.
 */
export function renderDialectFilters(state: FilterListState): string {
  const { pool, selected, expanded } = state;
  const counts = new Map(dialectCounts(pool).map((c) => [c.name, c.count]));
  const listed = (id: string) => (counts.get(id) ?? 0) > 0 || selected.has(id);
  const rows = DIALECT_GROUPS.map((g, gi) => {
    const subs = g.subs.filter((x) => listed(x.id));
    if (!subs.length) return '';
    const ticked = subs.filter((x) => selected.has(x.id)).length;
    const all = ticked === subs.length;
    const open = expanded.has(g.id);
    const id = esc(g.id);
    const name = displayGroup(g);
    const expand = esc(t('expandGroup', { name }));
    return `
    <li class="group">
      <div class="group-row">
        <button type="button" class="group-toggle" data-group="${id}" aria-expanded="${open}" aria-controls="subs-${id}"
          aria-label="${expand}" title="${expand}"></button>
        <label class="dialect group-label ${all ? 'on' : ''}">
          <input type="checkbox" data-group="${id}" ${all ? 'checked' : ''} ${ticked && !all ? 'data-mixed' : ''}>
          <span class="swatch" style="--swatch:${groupColor(gi)}"></span>
          <span class="dialect-name">${esc(name)}</span>${countBadge(countMatching(pool, new Set(subs.map((x) => x.id))))}
        </label>
      </div>
      <ul class="subs" id="subs-${id}" ${open ? '' : 'hidden'}>${subs.map((x) => filterRow(x.id, counts.get(x.id) ?? 0, state, true)).join('')}</ul>
    </li>`;
  });
  const isolates = countMatching(pool, new Set([ISOLATES]));
  if (isolates || selected.has(ISOLATES))
    rows.push(filterRow(ISOLATES, isolates, state, false, 'isolates', t('isolatesHint')));
  return rows.join('');
}
