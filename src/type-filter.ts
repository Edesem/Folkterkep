/**
 * The dance-type filter chip (#type-filter): the dance type the films are filtered to, picked in the
 * search box, with a button that clears it. It sits outside the collapsible filters, so a phone shows it too.
 */
import { withDanceType } from './lib/dance-types';
import { displayType, t, tn } from './lib/i18n';
import { esc } from './lib/panel';
import { capitalise } from './lib/text';
import type { Village } from './types';

export interface TypeFilter {
  /** The chosen dance type (the archive's English name), or null for all. */
  readonly type: string | null;
  set(type: string | null): void;
  /** Render again (after a language switch). */
  render(): void;
}

/**
 * `villages` are those the type is picked from (after the sound filter): the chip says how many of them
 * have a film of it. `onClear` runs after the user clears the type with the chip's button.
 */
export function createTypeFilter(root: HTMLElement, villages: () => Village[], onClear: () => void): TypeFilter {
  let type: string | null = null;
  const render = () => {
    root.hidden = !type;
    root.innerHTML = type
      ? `<span class="type-filter-label">${esc(t('recType'))}</span> <strong>${esc(capitalise(displayType(type)))}</strong>` +
        `<span class="type-filter-count">${esc(tn('villages', withDanceType(villages(), type).length))}</span>` +
        `<button type="button" class="type-filter-clear" aria-label="${esc(t('clearType'))}" title="${esc(t('clearType'))}">×</button>`
      : '';
  };
  root.addEventListener('click', (e) => {
    if (!(e.target as HTMLElement).closest('.type-filter-clear')) return;
    type = null;
    render();
    onClear();
  });
  return {
    get type() {
      return type;
    },
    set(next) {
      type = next;
      render();
    },
    render,
  };
}
