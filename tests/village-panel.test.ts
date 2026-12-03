// @vitest-environment happy-dom
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import { createVillagePanel, type VillagePanelOptions } from '../src/village-panel';
import { setLang } from '../src/lib/i18n';
import type { DanceRecord, Village } from '../src/types';

const dance = (id: string): DanceRecord => ({
  id,
  name: id,
  year: null,
  dialect: null,
  type: null,
  youtube: null,
  collectors: [],
});
const village = (id: string, films: string[]): Village => ({
  id,
  hu: id,
  local: id,
  county: '',
  country: 'HUN',
  lat: 47,
  lon: 19,
  dialects: [],
  dances: films.map(dance),
});

describe('village panel', () => {
  let shown: Village[];
  let o: VillagePanelOptions;
  let featureState: ReturnType<typeof vi.fn>;
  let tip: {
    setLngLat: ReturnType<typeof vi.fn>;
    setHTML: ReturnType<typeof vi.fn>;
    addTo: ReturnType<typeof vi.fn>;
    remove: ReturnType<typeof vi.fn>;
  };
  let hoverTip: { remove: ReturnType<typeof vi.fn> };
  let onChange: ReturnType<typeof vi.fn<() => void>>;
  let declutter: ReturnType<typeof vi.fn<() => void>>;
  const $ = (id: string) => document.getElementById(id)!;

  beforeEach(() => {
    setLang('en');
    document.body.innerHTML =
      '<aside id="panel" hidden><button id="panel-close"></button><div id="panel-body"></div></aside>';
    shown = [village('Szék', ['a', 'b', 'c', 'd']), village('Bük', ['e'])];
    featureState = vi.fn();
    tip = { setLngLat: vi.fn(), setHTML: vi.fn(), addTo: vi.fn(), remove: vi.fn() };
    tip.setLngLat.mockReturnValue(tip);
    tip.setHTML.mockReturnValue(tip);
    hoverTip = { remove: vi.fn() };
    onChange = vi.fn<() => void>();
    declutter = vi.fn<() => void>();
    o = {
      root: $('panel'),
      body: $('panel-body'),
      closeButton: $('panel-close'),
      map: { setFeatureState: featureState } as unknown as VillagePanelOptions['map'],
      tip: tip as unknown as VillagePanelOptions['tip'],
      hoverTip: hoverTip as unknown as VillagePanelOptions['hoverTip'],
      villages: () => shown,
      onChange,
      labels: { declutter },
    };
  });
  afterEach(() => vi.restoreAllMocks());

  it('opens a shown village: its films, its label on the map and its dot marked', () => {
    const panel = createVillagePanel(o);
    panel.open('Szék', true);
    expect(panel.openId).toBe('Szék');
    expect(panel.current()?.hu).toBe('Szék');
    expect($('panel').hidden).toBe(false);
    expect($('panel-body').querySelectorAll('li.dance')).toHaveLength(4);
    expect(document.activeElement?.textContent).toBe('Szék');
    expect(featureState).toHaveBeenLastCalledWith({ source: 'villages', id: 'Szék' }, { active: true });
    expect(tip.addTo).toHaveBeenCalled();
    expect(hoverTip.remove).toHaveBeenCalled();
    expect(onChange).toHaveBeenCalledOnce();
  });

  it("makes the other map labels give way to the open village's tag, and come back when it closes", () => {
    const panel = createVillagePanel(o);
    panel.open('Szék');
    expect(declutter).toHaveBeenCalledTimes(1);
    expect(declutter.mock.invocationCallOrder[0]).toBeGreaterThan(tip.addTo.mock.invocationCallOrder[0]);
    panel.close();
    expect(declutter).toHaveBeenCalledTimes(2);
  });

  it('jumps to a dance group from the index at the top of the panel, opening it', () => {
    const panel = createVillagePanel(o);
    panel.open('Szék');
    $('panel-body').insertAdjacentHTML(
      'afterbegin',
      '<nav class="dance-index"><button class="dance-chip" data-jump="1">B</button></nav><details data-group-index="1"></details>',
    );
    const body = $('panel-body');
    const group = body.querySelector<HTMLDetailsElement>('details[data-group-index="1"]')!;
    // The group sits 300px down the screen, the list starts at 100px and has scrolled 40px already.
    group.getBoundingClientRect = () => ({ top: 300 }) as DOMRect;
    body.getBoundingClientRect = () => ({ top: 100 }) as DOMRect;
    body.scrollTop = 40;
    let to: number | undefined;
    body.scrollTo = ((opts: ScrollToOptions) => {
      to = opts.top;
    }) as typeof body.scrollTo;
    body.querySelector<HTMLButtonElement>('.dance-chip')!.click();
    expect(group.open).toBe(true);
    // Its heading lands just under the village header (no header in this page, so at the list's top).
    expect(to).toBe(240);
  });

  describe('arriving', () => {
    it('slides in only when it was closed, then measures the labels again where it landed', () => {
      const panel = createVillagePanel(o);
      panel.open('Szék');
      expect($('panel').classList.contains('arriving')).toBe(true);
      $('panel').dispatchEvent(new Event('animationend'));
      expect($('panel').classList.contains('arriving')).toBe(false);
      expect(declutter).toHaveBeenCalledTimes(2);
      panel.open('Bük');
      expect($('panel').classList.contains('arriving')).toBe(false);
    });
    it('keeps still when a filter change reopens it', () => {
      const panel = createVillagePanel(o);
      panel.open('Szék');
      $('panel').dispatchEvent(new Event('animationend'));
      panel.reopen('Szék', []);
      expect($('panel').classList.contains('arriving')).toBe(false);
    });
    it('keeps still when a filter change closes and opens it in the same task', async () => {
      const panel = createVillagePanel(o);
      panel.open('Szék');
      $('panel').dispatchEvent(new Event('animationend'));
      panel.close();
      panel.open('Bük');
      expect($('panel').classList.contains('arriving')).toBe(false);
      panel.close();
      await Promise.resolve();
      panel.open('Bük');
      expect($('panel').classList.contains('arriving')).toBe(true);
    });
    it('still slides in when a filter change closes an already closed panel, then opens it', () => {
      const panel = createVillagePanel(o);
      panel.close();
      panel.open('Bük');
      expect($('panel').classList.contains('arriving')).toBe(true);
    });
    it('settles when a rotation cancels the slide-in, instead of starting it again', () => {
      const panel = createVillagePanel(o);
      panel.open('Szék');
      $('panel').dispatchEvent(new Event('animationcancel'));
      expect($('panel').classList.contains('arriving')).toBe(false);
      expect(declutter).toHaveBeenCalledTimes(2);
    });
    it('ignores the end of an animation inside it', () => {
      const panel = createVillagePanel(o);
      panel.open('Szék');
      $('panel-body').dispatchEvent(new Event('animationend', { bubbles: true }));
      expect($('panel').classList.contains('arriving')).toBe(true);
    });
  });

  it('ignores a village the filter hides', () => {
    const panel = createVillagePanel(o);
    panel.open('Nowhere');
    expect(panel.openId).toBeNull();
    expect($('panel').hidden).toBe(true);
  });

  it('closes with its button: label removed, dot unmarked', () => {
    const panel = createVillagePanel(o);
    panel.open('Szék');
    panel.open('Bük');
    expect(featureState).toHaveBeenCalledWith({ source: 'villages', id: 'Szék' }, { active: false });
    $('panel-close').click();
    expect(panel.openId).toBeNull();
    expect(panel.current()).toBeUndefined();
    expect($('panel').hidden).toBe(true);
    expect(tip.remove).toHaveBeenCalled();
    expect(featureState).toHaveBeenLastCalledWith({ source: 'villages', id: 'Bük' }, { active: false });
  });

  it('re-renders the open village in the new language, keeping the scroll position', () => {
    const panel = createVillagePanel(o);
    panel.open('Szék');
    $('panel-body').scrollTop = 40;
    setLang('hu');
    panel.rerender();
    expect($('panel-body').scrollTop).toBe(40);
    expect(tip.setHTML).toHaveBeenCalledTimes(2);
  });

  it('marks the open dot again on a new map style', () => {
    const panel = createVillagePanel(o);
    panel.open('Bük');
    featureState.mockClear();
    panel.remark();
    expect(featureState).toHaveBeenCalledWith({ source: 'villages', id: 'Bük' }, { active: true });
  });

  describe('keeping the reader at the same film across a filter change', () => {
    // Films 100 px tall, one below the other; the list's top edge at 0.
    const layOut = () => {
      $('panel-body')
        .querySelectorAll<HTMLElement>('li.dance')
        .forEach((li, i) => {
          li.getBoundingClientRect = () => ({ top: i * 100, bottom: (i + 1) * 100 }) as DOMRect;
        });
      vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (this: HTMLElement) {
        return this.matches('li.dance') ? [...this.parentElement!.children].indexOf(this) * 100 : 0;
      });
    };

    it('reads the place while the panel is still open: the film at the top and the ones after it', () => {
      const panel = createVillagePanel(o);
      panel.open('Szék');
      layOut();
      $('panel-body').getBoundingClientRect = () => ({ top: 150 }) as DOMRect;
      expect(panel.place()).toEqual(['b', 'c', 'd']);
    });

    it('lands on the first film of the place still listed', () => {
      const panel = createVillagePanel(o);
      panel.open('Szék');
      // The filter dropped film b.
      shown = [village('Szék', ['a', 'c', 'd'])];
      layOut();
      panel.reopen('Szék', ['b', 'c', 'd']);
      expect($('panel-body').scrollTop).toBe(100);
    });
  });
});
