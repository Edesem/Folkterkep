// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { setLang } from '../src/lib/i18n';
import { HomeControl } from '../src/home-control';
import { translatePage } from '../src/lang-ui';

describe('HomeControl', () => {
  afterEach(() => setLang('en'));

  it('is a map control button that shows the whole kingdom, named in the interface language', () => {
    let homed = 0;
    const c = new HomeControl(() => homed++);
    const el = c.onAdd();
    document.body.append(el);
    expect(el.classList.contains('maplibregl-ctrl-group')).toBe(true);
    const btn = el.querySelector('button')!;
    expect(btn.getAttribute('aria-label')).toBe('Show the whole kingdom');
    expect(btn.querySelector('svg')).not.toBeNull();
    btn.click();
    expect(homed).toBe(1);
    // The language switch relabels it with the rest of the page.
    setLang('hu');
    translatePage();
    expect(btn.getAttribute('aria-label')).toBe('Az egész királyság');
    expect(btn.title).toBe('Az egész királyság');
  });

  it('comes off the map cleanly', () => {
    const c = new HomeControl(() => {});
    const host = document.createElement('div');
    host.append(c.onAdd());
    c.onRemove();
    expect(host.children).toHaveLength(0);
  });
});
