// @vitest-environment happy-dom
import { beforeEach, describe, it, expect, vi } from 'vitest';
import { wirePageKeys, type PageKeysOptions } from '../src/page-keys';
import { setLang } from '../src/lib/i18n';
import { translatePage } from '../src/lang-ui';

const press = (target: EventTarget, key: string, init: KeyboardEventInit = {}) => {
  const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(e);
  return e;
};

/** A 1000×500 px map showing lon 10–30, lat 40–50 (linear, which is enough here). */
const fakeMap = (canvas: HTMLCanvasElement) => ({
  getCanvas: () => canvas,
  unproject: ([x, y]: [number, number]) => ({ toArray: (): [number, number] => [10 + x / 50, 50 - y / 50] }),
});

describe('page keys', () => {
  let canvas: HTMLCanvasElement;
  let ctl: AbortController | undefined;
  let o: PageKeysOptions & {
    open: ReturnType<typeof vi.fn<(id: string) => void>>;
    escape: ReturnType<typeof vi.fn<() => void>>;
  };
  const wire = () => wirePageKeys(o, ctl!.signal);

  beforeEach(() => {
    ctl?.abort();
    ctl = new AbortController();
    setLang('en');
    document.body.innerHTML =
      '<canvas tabindex="0"></canvas><input id="q"><input id="box" type="checkbox"><h2 tabindex="-1">Szék</h2>' +
      '<div role="dialog"><button id="in-film">Next</button></div>';
    canvas = document.querySelector('canvas')!;
    Object.defineProperties(canvas, { clientWidth: { value: 1000 }, clientHeight: { value: 500 } });
    o = {
      map: fakeMap(canvas) as unknown as PageKeysOptions['map'],
      // The sidebar covers lon 10–15 and the panel lon 28–30.
      cover: () => ({ top: 0, bottom: 0, left: 250, right: 100 }),
      villages: () => [
        { id: 'under-sidebar', lon: 12, lat: 45 },
        { id: 'west', lon: 16, lat: 45 },
        { id: 'east', lon: 25, lat: 45 },
        { id: 'under-panel', lon: 29, lat: 45 },
      ],
      current: () => null,
      open: vi.fn<(id: string) => void>(),
      escape: vi.fn<() => void>(),
    };
    wire();
  });

  it('opens the next village in view on N and the previous on P, skipping those under the sidebar and the panel', () => {
    expect(press(canvas, 'n').defaultPrevented).toBe(true);
    press(document.querySelector('h2')!, 'P', { shiftKey: true });
    press(document.getElementById('box')!, 'n');
    expect(o.open.mock.calls).toEqual([['west'], ['east'], ['west']]);
  });

  it('leaves typing, shortcuts and the film player alone', () => {
    press(document.getElementById('q')!, 'n');
    press(document.getElementById('q')!, 'Escape');
    press(canvas, 'n', { ctrlKey: true });
    press(canvas, 'x');
    press(document.getElementById('in-film')!, 'n');
    expect(o.open).not.toHaveBeenCalled();
    expect(o.escape).not.toHaveBeenCalled();
  });

  it('closes on Escape', () => {
    press(canvas, 'Escape');
    expect(o.escape).toHaveBeenCalledOnce();
  });

  it('names the keys in the map label, in the page language', () => {
    const en = canvas.getAttribute('aria-label');
    expect(en).toMatch(/N.*P/);
    setLang('hu');
    translatePage();
    expect(canvas.getAttribute('aria-label')).not.toBe(en);
  });
});
