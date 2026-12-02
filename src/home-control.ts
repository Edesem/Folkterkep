/** A map control under the zoom buttons that frames the whole kingdom again, after a search or a zoom. */
import type { IControl } from 'maplibre-gl';
import { t } from './lib/i18n';

/** Four corner marks around a frame: "fit the whole map", drawn in the zoom buttons' stroke. */
const ICON = `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square">
  <path d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4"/><rect x="7" y="7" width="6" height="6" stroke-width="1.2"/></svg>`;

export class HomeControl implements IControl {
  private el: HTMLElement | null = null;
  private btn: HTMLButtonElement | null = null;

  constructor(private readonly home: () => void) {}

  onAdd(): HTMLElement {
    this.el = document.createElement('div');
    this.el.className = 'maplibregl-ctrl maplibregl-ctrl-group';
    this.btn = document.createElement('button');
    this.btn.type = 'button';
    this.btn.className = 'home-btn';
    this.btn.innerHTML = ICON;
    // The page's language switch relabels it like the rest of the page (src/lang-ui.ts).
    this.btn.dataset.i18nAriaLabel = 'wholeKingdom';
    this.btn.dataset.i18nTitle = 'wholeKingdom';
    this.btn.addEventListener('click', () => this.home());
    this.el.append(this.btn);
    this.relabel();
    return this.el;
  }

  onRemove(): void {
    this.el?.remove();
    this.el = this.btn = null;
  }

  /** Name the button in the interface language. */
  private relabel(): void {
    this.btn?.setAttribute('aria-label', t('wholeKingdom'));
    if (this.btn) this.btn.title = t('wholeKingdom');
  }
}
