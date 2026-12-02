/**
 * The search combobox: the #search box and its #search-results listbox. It lists what `find`
 * returns (villages, then dance dialects, then dance types), steps through them with the arrow keys
 * and hands the pick to `pickVillage`, `pickDialect` or `pickType`.
 */
import type { DanceTypeMatch } from './lib/dance-types';
import { renderSearchResults, type DialectMatch } from './lib/search';
import type { Village } from './types';

export interface SearchBoxOptions {
  find: (query: string) => { villages: Village[]; dialects: DialectMatch[]; types: DanceTypeMatch[] };
  pickVillage: (id: string) => void;
  /** Sub-region ids to filter the map to. */
  pickDialect: (dialects: string[]) => void;
  /** Dance type to filter the films to. */
  pickType: (type: string) => void;
}

export interface SearchBox {
  readonly input: HTMLInputElement;
  /** Empty the box and close the list. */
  clear(): void;
  /** Re-render an open list (after a language switch). */
  refresh(): void;
}

export function createSearchBox({ find, pickVillage, pickDialect, pickType }: SearchBoxOptions): SearchBox {
  const input = document.getElementById('search') as HTMLInputElement;
  const list = document.getElementById('search-results')!;
  let dialects: DialectMatch[] = [];
  let villages: Village[] = [];
  let types: DanceTypeMatch[] = [];
  let active = -1;
  const count = () => villages.length + dialects.length + types.length;

  const setActive = (i: number) => {
    active = i;
    list.querySelectorAll('[role="option"]').forEach((el, j) => el.setAttribute('aria-selected', String(j === i)));
    const el = i >= 0 ? list.querySelector<HTMLElement>(`#search-result-${i}`) : null;
    el?.scrollIntoView?.({ block: 'nearest' });
    if (el) input.setAttribute('aria-activedescendant', el.id);
    else input.removeAttribute('aria-activedescendant');
  };
  const close = () => {
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    setActive(-1);
  };
  const render = () => {
    if (!input.value.trim()) {
      dialects = [];
      villages = [];
      types = [];
      close();
      return;
    }
    ({ villages, dialects, types } = find(input.value));
    list.innerHTML = renderSearchResults(villages, dialects, types);
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    setActive(count() ? 0 : -1);
  };
  /** Result i: the villages come first in the list, then the dialects, then the dance types. */
  const pick = (i: number) => {
    if (i < villages.length) return pickVillage(villages[i].id);
    const j = i - villages.length;
    if (j < dialects.length) pickDialect(dialects[j].dialects);
    else pickType(types[j - dialects.length].type);
  };

  input.addEventListener('input', render);
  input.addEventListener('focus', () => {
    if (input.value.trim()) render();
  });
  input.addEventListener('blur', close);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!list.hidden) close();
      else {
        input.value = '';
        input.blur();
      }
      e.preventDefault();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      // A closed list reopens on its first result rather than stepping past it.
      if (list.hidden) return render();
      if (!count()) return;
      setActive((active + (e.key === 'ArrowDown' ? 1 : -1) + count()) % count());
    } else if (e.key === 'Enter' && !list.hidden && active >= 0) {
      pick(active);
      e.preventDefault();
    }
  });
  // Keep focus in the box while clicking a result, so blur doesn't close the list first.
  list.addEventListener('mousedown', (e) => e.preventDefault());
  list.addEventListener('click', (e) => {
    const option = (e.target as HTMLElement).closest<HTMLElement>('[role="option"]');
    if (option) pick(Number(option.id.replace('search-result-', '')));
  });

  return {
    input,
    clear() {
      input.value = '';
      close();
    },
    refresh() {
      if (!list.hidden) render();
    },
  };
}
