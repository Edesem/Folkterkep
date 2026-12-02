// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { renderVillagePanel, displayDialect } from '../src/lib/panel';
import type { Village } from '../src/types';

const village: Village = {
  id: 'x',
  hu: 'Magyarvista',
  local: 'Viştea',
  county: 'Kolozs',
  country: 'ROU',
  lat: 46.8,
  lon: 23.4,
  dialects: ['kalotaszeg'],
  dances: [
    {
      id: 'Ft.8.1a-c',
      name: 'legényes',
      year: 1951,
      dialect: 'kalotaszeg',
      type: "man's dance",
      youtube: 'PHWyq2qqiYg',
      collectors: ['Martin György'],
    },
    { id: 'Ft.8.9', name: '<b>csárdás</b>', year: null, dialect: null, type: null, youtube: null, collectors: [] },
  ],
};

const render = () => {
  const el = document.createElement('div');
  el.innerHTML = renderVillagePanel(village);
  return el;
};

describe('renderVillagePanel', () => {
  it('titles the panel with the Hungarian name and shows the present-day name and country', () => {
    const el = render();
    expect(el.querySelector('h2')!.textContent).toBe('Magyarvista');
    expect(el.textContent).toContain('Viştea');
    expect(el.textContent).toContain('Romania');
    expect(el.textContent).toContain('Kolozs county');
  });

  it('lists every dance recorded in the village', () => {
    expect(render().querySelectorAll('li.dance')).toHaveLength(2);
  });

  it('links each video to YouTube with a thumbnail', () => {
    const a = render().querySelector<HTMLAnchorElement>('li.dance a.video')!;
    expect(a.href).toBe('https://www.youtube.com/watch?v=PHWyq2qqiYg');
    expect(a.querySelector('img')!.getAttribute('src')).toBe('https://i.ytimg.com/vi/PHWyq2qqiYg/mqdefault.jpg');
  });

  it('links each dance to its record in the Néptánc Tudástár archive', () => {
    const a = render().querySelector<HTMLAnchorElement>('li.dance a.source')!;
    expect(a.href).toBe('https://neptanctudastar.abtk.hu/en/dances?ItemId=%22Ft.8.1a-c%22');
    expect(a.textContent).toBe('Ft.8.1a-c');
  });

  it('marks dances without a video', () => {
    const items = render().querySelectorAll('li.dance');
    expect(items[1].querySelector('a.video')).toBeNull();
    expect(items[1].textContent).toContain('No video');
  });

  it('omits the dance type when it only repeats the dance name', () => {
    const el = document.createElement('div');
    el.innerHTML = renderVillagePanel({
      ...village,
      dances: [{ ...village.dances[0], name: 'legényes', type: 'Legényes' }],
    });
    expect(el.querySelector('.meta')!.textContent).toBe('Kalotaszeg · recorded 1951');
  });

  it('shortens long collector lists', () => {
    const el = document.createElement('div');
    el.innerHTML = renderVillagePanel({
      ...village,
      dances: [{ ...village.dances[0], collectors: ['A', 'B', 'C', 'D', 'E'] }],
    });
    expect(el.querySelector('.collectors')!.textContent).toBe('Collected by A, B, C and 2 others');
  });

  it('escapes text from the archive', () => {
    const el = render();
    expect(el.querySelector('li.dance b')).toBeNull();
    expect(el.textContent).toContain('<b>csárdás</b>');
  });
});

describe('displayDialect', () => {
  it('names sub-regions, capitalising an unknown id', () => {
    expect(displayDialect('north-west')).toBe('North-west (West Palóc)');
    expect(displayDialect('mezoseg')).toBe('Mezőség');
    expect(displayDialect('other')).toBe('Other');
  });

  it('badges films that have their original sound', () => {
    const el = document.createElement('div');
    el.innerHTML = renderVillagePanel({
      ...village,
      dances: [{ ...village.dances[0], id: 'Ft.8.1a-c+' }, village.dances[0]],
    });
    const badges = el.querySelectorAll('.sound-badge');
    expect(badges).toHaveLength(1);
    expect(badges[0].closest('li.dance')!.querySelector('.source')!.textContent).toBe('Ft.8.1a-c+');
    expect(el.querySelector('a.video')!.getAttribute('aria-label')).toMatch(/original sound/);
    expect(el.querySelectorAll('a.video')[1].getAttribute('aria-label')).not.toMatch(/sound/);
  });

  it('badges a sound film that has no video', () => {
    const el = document.createElement('div');
    el.innerHTML = renderVillagePanel({ ...village, dances: [{ ...village.dances[1], id: 'Ft.8.9+' }] });
    expect(el.querySelector('.no-video')).not.toBeNull();
    expect(el.querySelector('.sound-badge')).not.toBeNull();
    expect(el.querySelector('.dance-name')!.textContent).toBe('<b>csárdás</b>');
  });
});
