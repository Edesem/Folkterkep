/** The page language: picking it at start, translating the static page text, and the HU/EN/RO/ES switch. */
import { detectLang, getLang, isLang, setLang, t } from './lib/i18n';
import { storageOf } from './storage';

const storage = storageOf('lang');

/** Pick the language (URL `?lang=`, the saved choice, the browser's language, else Hungarian) and translate the page. */
export function initLang(): void {
  const urlLang = new URLSearchParams(location.search).get('lang');
  setLang(detectLang(isLang(urlLang) ? urlLang : storage.get(), navigator.languages ?? []));
  translatePage();
}

/** Translate the static page text marked with data-i18n* attributes. */
export function translatePage(): void {
  const lang = getLang();
  document.documentElement.lang = lang;
  document.title = `${t('title')} – ${t('tagline')}`;
  document.querySelector('meta[name="description"]')?.setAttribute('content', t('description'));
  type Key = Parameters<typeof t>[0];
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n as Key);
  });
  // Trusted markup from our own string table (credit links).
  document.querySelectorAll<HTMLElement>('[data-i18n-html]').forEach((el) => {
    el.innerHTML = t(el.dataset.i18nHtml as Key);
  });
  for (const attr of ['aria-label', 'title', 'placeholder'] as const) {
    const data = ({ 'aria-label': 'i18nAriaLabel', title: 'i18nTitle', placeholder: 'i18nPlaceholder' } as const)[attr];
    document
      .querySelectorAll<HTMLElement>(`[data-i18n-${attr}]`)
      .forEach((el) => el.setAttribute(attr, t(el.dataset[data] as Key)));
  }
  document
    .querySelectorAll<HTMLButtonElement>('.lang-switch button')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
}

/** On a click on the language switch: switch, save (and update a ?lang= in the address), translate the page, then let the app re-render. */
export function wireLangSwitch(rerender: () => void): void {
  document.querySelector('.lang-switch')!.addEventListener('click', (e) => {
    const lang = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-lang]')?.dataset.lang;
    if (!isLang(lang) || lang === getLang()) return;
    setLang(lang);
    storage.set(lang);
    // An address naming a language beats the saved choice on reload: keep it naming this one.
    const url = new URL(location.href);
    if (url.searchParams.has('lang')) {
      url.searchParams.set('lang', lang);
      history.replaceState(history.state, '', url);
    }
    translatePage();
    rerender();
  });
}
