// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setLang } from '../src/lib/i18n';
import { createTypeFilter } from '../src/type-filter';
import type { Village } from '../src/types';

const film = (type: string) => ({
  id: type,
  name: type,
  year: null,
  dialect: null,
  type,
  youtube: null,
  collectors: [],
});
const villages: Village[] = ['a', 'b', 'c'].map((id, i) => ({
  id,
  hu: id,
  local: id,
  county: '',
  country: 'HUN',
  lat: 47,
  lon: 19,
  dialects: [],
  dances: i < 2 ? [film('legényes'), film('csárdás')] : [film('csárdás')],
}));

describe('createTypeFilter', () => {
  let cleared: number;
  const root = () => document.getElementById('type-filter')!;
  const setup = () => {
    document.body.innerHTML = '<p id="type-filter" hidden></p>';
    cleared = 0;
    return createTypeFilter(
      root(),
      () => villages,
      () => cleared++,
    );
  };
  beforeEach(() => setLang('en'));
  afterEach(() => setLang('en'));

  it('says how many villages have films of the chosen type', () => {
    const f = setup();
    f.set('legényes');
    expect(root().querySelector('.type-filter-count')!.textContent).toBe('2 villages');
    setLang('hu');
    f.render();
    expect(root().querySelector('.type-filter-count')!.textContent).toBe('2 falu');
  });

  it('is hidden until a dance type is chosen', () => {
    const f = setup();
    expect(f.type).toBeNull();
    expect(root().hidden).toBe(true);
  });

  it('names the chosen dance type, with a button that clears it', () => {
    const f = setup();
    f.set('dance with implement');
    expect(f.type).toBe('dance with implement');
    expect(root().hidden).toBe(false);
    expect(root().querySelector('strong')!.textContent).toBe('Dance with implement');
    const clear = root().querySelector<HTMLButtonElement>('button')!;
    expect(clear.getAttribute('aria-label')).toBe('Show all dance types');
    clear.click();
    expect(f.type).toBeNull();
    expect(root().hidden).toBe(true);
    expect(cleared).toBe(1);
  });

  it('speaks Hungarian after a language switch, and escapes the type', () => {
    const f = setup();
    f.set('dance with implement');
    setLang('hu');
    f.render();
    expect(root().querySelector('strong')!.textContent).toBe('Eszközös');
    expect(root().textContent).toContain('Tánctípus');
    f.set('<b>x</b>');
    expect(root().innerHTML).not.toContain('<b>');
  });
});
