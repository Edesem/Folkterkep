// @vitest-environment happy-dom
import { afterEach, describe, it, expect, vi } from 'vitest';
import { initLang, translatePage, wireLangSwitch } from '../src/lang-ui';
import { getLang, setLang } from '../src/lib/i18n';

const PAGE = `<div class="lang-switch">
  <button type="button" data-lang="hu"></button><button type="button" data-lang="en"></button>
</div>
<h1 data-i18n="title"></h1>
<p data-i18n="tagline"></p>
<h2 data-i18n="themeHeading"></h2>
<p data-i18n-html="credit"></p>
<input data-i18n-placeholder="searchPlaceholder" data-i18n-aria-label="themeHeading" />`;

describe('translatePage', () => {
  afterEach(() => setLang('en'));

  it('translates the marked page text, attributes, title and language switch', () => {
    document.body.innerHTML = PAGE;
    setLang('hu');
    translatePage();
    expect(document.documentElement.lang).toBe('hu');
    expect(document.querySelector('h2')!.textContent).toBe('Téma');
    expect(document.querySelector('p a')).not.toBeNull();
    expect(document.querySelector('input')!.getAttribute('placeholder')).not.toBe('');
    expect(document.querySelector('input')!.getAttribute('aria-label')).toBe('Téma');
    const pressed = [...document.querySelectorAll('.lang-switch button')].map((b) => b.getAttribute('aria-pressed'));
    expect(pressed).toEqual(['true', 'false']);
  });
});

describe('the document title', () => {
  afterEach(() => setLang('en'));

  it('is Folktérkép followed by the tagline in the current language', () => {
    document.body.innerHTML = PAGE;
    translatePage();
    expect(document.title).toBe('Folktérkép – Hungarian village folk dances, on the map and on film');
    setLang('hu');
    translatePage();
    expect(document.title).toBe('Folktérkép – Magyar falusi néptáncok térképen és filmen');
    expect(document.querySelector('h1')!.textContent).toBe('Folktérkép');
    expect(document.querySelector('p')!.textContent).toBe('Magyar falusi néptáncok térképen és filmen');
  });
});

describe('wireLangSwitch', () => {
  afterEach(() => {
    setLang('en');
    localStorage.clear();
  });

  it('keeps a ?lang= in the address in step with the chosen language, so a reload keeps it', () => {
    history.replaceState(null, '', '/?lang=hu&v=x#kekfesto');
    document.body.innerHTML = PAGE;
    setLang('hu');
    wireLangSwitch(() => {});
    document.querySelector<HTMLButtonElement>('[data-lang="en"]')!.click();
    expect(location.search).toBe('?lang=en&v=x');
    expect(location.hash).toBe('#kekfesto');
    history.replaceState(null, '', '/');
  });

  it('adds no ?lang= to an address that had none', () => {
    history.replaceState(null, '', '/?v=x');
    document.body.innerHTML = PAGE;
    wireLangSwitch(() => {});
    document.querySelector<HTMLButtonElement>('[data-lang="hu"]')!.click();
    expect(location.search).toBe('?v=x');
    history.replaceState(null, '', '/');
  });

  it('switches, saves and translates on a click, then lets the app re-render', () => {
    document.body.innerHTML = PAGE;
    let rerendered = 0;
    wireLangSwitch(() => rerendered++);
    document.querySelector<HTMLButtonElement>('[data-lang="hu"]')!.click();
    expect(getLang()).toBe('hu');
    expect(localStorage.getItem('lang')).toBe('hu');
    expect(document.querySelector('h2')!.textContent).toBe('Téma');
    expect(rerendered).toBe(1);
    document.querySelector<HTMLButtonElement>('[data-lang="hu"]')!.click();
    expect(rerendered).toBe(1);
  });
});

describe('initLang', () => {
  afterEach(() => {
    setLang('en');
    localStorage.clear();
    vi.unstubAllGlobals();
    history.replaceState(null, '', '/');
  });
  const browser = (languages: string[]) => vi.stubGlobal('navigator', { ...navigator, languages });

  it('follows the browser language when nothing was chosen', () => {
    document.body.innerHTML = PAGE;
    browser(['es-ES', 'en']);
    initLang();
    expect(getLang()).toBe('es');
    expect(document.documentElement.lang).toBe('es');
  });

  it('falls back to Hungarian for an unsupported browser language', () => {
    document.body.innerHTML = PAGE;
    browser(['fr-FR']);
    initLang();
    expect(getLang()).toBe('hu');
  });

  it('prefers a saved choice, and an address choice above both', () => {
    document.body.innerHTML = PAGE;
    browser(['es-ES']);
    localStorage.setItem('lang', 'ro');
    initLang();
    expect(getLang()).toBe('ro');
    history.replaceState(null, '', '/?lang=en');
    initLang();
    expect(getLang()).toBe('en');
  });
});
