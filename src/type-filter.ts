/**
 * The dance-type filter chip (#type-filter): the dance type the films are filtered to, picked in the
 * search box, with a button that clears it. It sits outside the collapsible filters, so a phone shows it too.
 */
import { displayType, t } from './lib/i18n';
import { esc } from './lib/panel';
import { capitalise } from './lib/text';

export interface TypeFilter {
  /** The chosen dance type (the archive's English name), or null for all. */
  readonly type: string | null;
  set(type: string | null): void;
  /** Render again (after a language switch). */
  render(): void;
}

/** `onClear` runs after the user clears the type with the chip's button. */
export function createTypeFilter(root: HTMLElement, onClear: () => void): TypeFilter {
  let type: string | null = null;
  const render = () => {
    root.hidden = !type;
    root.innerHTML = type
      ? `<span class="type-filter-label">${esc(t('recType'))}</span> <strong>${esc(capitalise(displayType(type)))}</strong>` +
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
