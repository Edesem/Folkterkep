// @vitest-environment happy-dom
import { afterEach, describe, it, expect } from 'vitest';
import { translatePage, wireLangSwitch } from '../src/lang-ui';
import { getLang, setLang } from '../src/lib/i18n';

const PAGE = `<div class="lang-switch">
  <button type="button" data-lang="en"></button><button type="button" data-lang="hu"></button>
</div>
<h2 data-i18n="lookHeading"></h2>
<p data-i18n-html="credit"></p>
<input data-i18n-placeholder="searchPlaceholder" data-i18n-aria-label="lookHeading" />`;

describe('translatePage', () => {
  afterEach(() => setLang('en'));

  it('translates the marked page text, attributes, title and language switch', () => {
    document.body.innerHTML = PAGE;
    setLang('hu');
    translatePage();
    expect(document.documentElement.lang).toBe('hu');
    expect(document.querySelector('h2')!.textContent).toBe('Megjelenés');
    expect(document.querySelector('p a')).not.toBeNull();
    expect(document.querySelector('input')!.getAttribute('placeholder')).not.toBe('');
    expect(document.querySelector('input')!.getAttribute('aria-label')).toBe('Megjelenés');
    const pressed = [...document.querySelectorAll('.lang-switch button')].map((b) => b.getAttribute('aria-pressed'));
    expect(pressed).toEqual(['false', 'true']);
  });
});

describe('wireLangSwitch', () => {
  afterEach(() => {
    setLang('en');
    localStorage.clear();
  });

  it('switches, saves and translates on a click, then lets the app re-render', () => {
    document.body.innerHTML = PAGE;
    let rerendered = 0;
    wireLangSwitch(() => rerendered++);
    document.querySelector<HTMLButtonElement>('[data-lang="hu"]')!.click();
    expect(getLang()).toBe('hu');
    expect(localStorage.getItem('lang')).toBe('hu');
    expect(document.querySelector('h2')!.textContent).toBe('Megjelenés');
    expect(rerendered).toBe(1);
    document.querySelector<HTMLButtonElement>('[data-lang="hu"]')!.click();
    expect(rerendered).toBe(1);
  });
});
