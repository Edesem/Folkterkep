// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import {
  renderVillagePanel,
  displayDialect,
  findDanceByFilm,
  renderRecordCard,
  renderVillageTip,
} from '../src/lib/panel';
import { setLang } from '../src/lib/i18n';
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

  it('lets focus move to the village name when the panel opens, without adding a tab stop', () => {
    expect(render().querySelector('h2')!.getAttribute('tabindex')).toBe('-1');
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
    expect(a.getAttribute('aria-label')).toBe('Archive record Ft.8.1a-c');
    expect(a.title).toBe('Archive record Ft.8.1a-c');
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

  it('badges films that have sound', () => {
    const el = document.createElement('div');
    el.innerHTML = renderVillagePanel({
      ...village,
      dances: [{ ...village.dances[0], id: 'Ft.8.1a-c+' }, village.dances[0]],
    });
    const badges = el.querySelectorAll('.sound-badge:not(.silent)');
    expect(badges).toHaveLength(1);
    expect(badges[0].closest('li.dance')!.querySelector('.source')!.textContent).toBe('Ft.8.1a-c+');
    expect(el.querySelector('a.video')!.getAttribute('aria-label')).toMatch(/Film with sound/);
  });

  it('labels a film without sound, so it is not mistaken for a broken video', () => {
    const el = document.createElement('div');
    el.innerHTML = renderVillagePanel({
      ...village,
      dances: [{ ...village.dances[0], id: 'Ft.8.1a-c+' }, village.dances[0]],
    });
    const cards = el.querySelectorAll('li.dance');
    expect(cards[0].querySelector('.sound-badge')!.textContent).toMatch(/Sound/);
    expect(cards[0].querySelector('.sound-badge.silent')).toBeNull();
    const silent = cards[1].querySelector('.sound-badge.silent')!;
    expect(silent.textContent).toMatch(/No sound/);
    expect(silent.getAttribute('title')).toBe('Film without sound');
    expect(cards[1].querySelector('a.video')!.getAttribute('aria-label')).toMatch(/Film without sound/);
  });

  it('labels a silent film that has no video', () => {
    const el = document.createElement('div');
    el.innerHTML = renderVillagePanel({ ...village, dances: [{ ...village.dances[1], id: 'Ft.8.9' }] });
    expect(el.querySelector('.no-video')).not.toBeNull();
    expect(el.querySelector('.sound-badge.silent')).not.toBeNull();
  });

  it('says "No sound" in the page language', () => {
    const words: Record<string, string> = { hu: 'Néma', ro: 'Fără sunet', es: 'Sin sonido' };
    for (const [lang, word] of Object.entries(words)) {
      setLang(lang as 'hu');
      const el = document.createElement('div');
      el.innerHTML = renderVillagePanel({ ...village, dances: [village.dances[0]] });
      expect(el.querySelector('.sound-badge.silent')!.textContent).toContain(word);
    }
    setLang('en');
  });

  it('badges a sound film that has no video', () => {
    const el = document.createElement('div');
    el.innerHTML = renderVillagePanel({ ...village, dances: [{ ...village.dances[1], id: 'Ft.8.9+' }] });
    expect(el.querySelector('.no-video')).not.toBeNull();
    expect(el.querySelector('.sound-badge')).not.toBeNull();
    expect(el.querySelector('.dance-name')!.textContent).toBe('<b>csárdás</b>');
  });
});

describe('renderRecordCard', () => {
  const card = (d = village.dances[0]) => {
    const el = document.createElement('div');
    el.innerHTML = renderRecordCard(village, d);
    return el;
  };
  const fields = (el: HTMLElement) =>
    Object.fromEntries(
      [...el.querySelectorAll('dt')].map((dt) => [dt.textContent, dt.nextElementSibling!.textContent]),
    );

  it('lists the catalogue details of one film as labelled fields', () => {
    setLang('en');
    const f = fields(card());
    expect(f['Village']).toBe('Magyarvista');
    expect(f['Today']).toContain('Viştea');
    expect(f['Dance dialect']).toBe(displayDialect('kalotaszeg'));
    expect(f['Year filmed']).toBe('1951');
    expect(f['Collector']).toBe('Martin György');
    expect(f['Archive no.']).toBe('Ft.8.1a-c');
  });
  it('marks the archive number and the year as figures, set apart from the names', () => {
    const nums = [...card().querySelectorAll('dd.record-num')].map((dd) => dd.previousElementSibling!.textContent);
    expect(nums).toEqual(['Year filmed', 'Archive no.']);
  });
  it('links back to the film in the archive', () => {
    const a = card().querySelector<HTMLAnchorElement>('a.record-link')!;
    expect(a.href).toContain('neptanctudastar.abtk.hu');
    expect(decodeURIComponent(a.href)).toContain('Ft.8.1a-c');
    expect(a.rel).toContain('noopener');
  });
  it('offers the film on YouTube too, for when the embedded player cannot load', () => {
    const a = card().querySelector<HTMLAnchorElement>('a.youtube-link')!;
    expect(a.href).toBe('https://www.youtube.com/watch?v=PHWyq2qqiYg');
    expect(a.rel).toContain('noopener');
  });
  it('stacks the archive and YouTube links in their own block so they never run together', () => {
    const links = card().querySelector('.record-links')!;
    expect([...links.children].map((a) => a.tagName)).toEqual(['A', 'A']);
    const css = readFileSync('src/style.css', 'utf8');
    expect(css).toMatch(/\.record-links \{[^}]*display: flex;[^}]*flex-direction: column;/);
  });
  it('insets the dance index from the panel edge, like the dance list below it', () => {
    const css = readFileSync('src/style.css', 'utf8');
    expect(css).toMatch(/\.dance-index \{[^}]*padding: 10px 12px 12px;/);
  });
  it('titles the card with the dance', () => {
    expect(card().querySelector('.record-title')!.textContent).toBe('Legényes');
  });
  it('leaves out the fields a film has no value for, and escapes what is left', () => {
    const f = fields(card(village.dances[1]));
    expect(f['Year filmed']).toBeUndefined();
    expect(f['Collector']).toBeUndefined();
    expect(f['Dance dialect']).toBeUndefined();
    expect(card(village.dances[1]).innerHTML).not.toContain('<b>');
  });
  it('speaks Hungarian when asked', () => {
    setLang('hu');
    const f = fields(card());
    expect(f['Helység']).toBe('Magyarvista');
    expect(f['Felvétel éve']).toBe('1951');
    expect(f['Gyűjtő']).toBe('Martin György');
    setLang('en');
  });
  it('uses the plural label for several collectors', () => {
    const many = { ...village.dances[0], collectors: ['A', 'B'] };
    expect(fields(card(many))['Collectors']).toBe('A, B');
  });
  it('marks a sound film', () => {
    expect(fields(card({ ...village.dances[0], sound: true }))['Sound']).toBe('Yes');
  });
  it('says so when a film has no sound, instead of leaving the row out', () => {
    expect(fields(card(village.dances[0]))['Sound']).toBe('No');
    setLang('hu');
    expect(fields(card(village.dances[0]))['Hang']).toBe('Nem');
    setLang('en');
  });
});

describe('findDanceByFilm', () => {
  it('finds a film by the URL-encoded id read from a link', () => {
    const odd = { ...village, dances: [{ ...village.dances[0], youtube: 'a b/c' }] };
    expect(findDanceByFilm(odd, encodeURIComponent('a b/c'))?.youtube).toBe('a b/c');
  });
  it('finds the film with this YouTube id in the village', () => {
    expect(findDanceByFilm(village, 'PHWyq2qqiYg')?.id).toBe('Ft.8.1a-c');
    expect(findDanceByFilm(village, 'nope')).toBeUndefined();
  });
});

describe('renderVillageTip', () => {
  it('shows the Hungarian name, the present-day name and the film count, escaped', () => {
    setLang('en');
    const el = document.createElement('div');
    el.innerHTML = renderVillageTip({ ...village, hu: 'A<b>', local: 'B' });
    expect(el.querySelector('strong')!.textContent).toBe('A<b>');
    expect(el.querySelector('span')!.textContent).toBe('B');
    expect(el.querySelector('em')!.textContent).toBe('2 films');
    expect(el.querySelector('b')).toBeNull();
  });
  it('omits the second name when it is the same', () => {
    const el = document.createElement('div');
    el.innerHTML = renderVillageTip({ ...village, local: village.hu });
    expect(el.querySelector('span')).toBeNull();
  });
});

describe('renderVillagePanel grouping a long list by dance', () => {
  const film = (id: string, name: string) => ({ ...village.dances[1], id, name });
  const many: Village = {
    ...village,
    dances: [
      film('1', 'ritka tempó'),
      film('2', 'csárdás'),
      film('3', 'Ritka tempó'),
      film('4', 'lassú'),
      film('5', 'csárdás'),
      film('6', 'ritka tempó'),
      film('7', 'Árvátfalvi'),
    ],
  };
  const grouped = (v: Village) => {
    const el = document.createElement('div');
    el.innerHTML = renderVillagePanel(v);
    return el;
  };

  it('keeps a short list flat', () => {
    expect(render().querySelector('details.dance-group')).toBeNull();
  });

  it('groups the films of a long list by dance name, alphabetically, with a film count', () => {
    const groups = [...grouped(many).querySelectorAll('details.dance-group')];
    expect(groups.map((g) => g.querySelector('summary .group-name')!.textContent)).toEqual(['Csárdás', 'Ritka tempó']);
    expect(groups[1].querySelector('summary .group-count')!.textContent).toBe('3 films');
    expect([...groups[1].querySelectorAll('li.dance .source')].map((a) => a.textContent)).toEqual(['1', '3', '6']);
  });

  it('lists a dance with one film on its own, in alphabetical place, without a group header repeating its name', () => {
    const el = grouped(many);
    const order = [...el.children]
      .slice(1)
      .flatMap((c) =>
        c.matches('details')
          ? [c.querySelector('.group-name')!.textContent]
          : [...c.querySelectorAll('.dance-name')].map((n) => n.textContent),
      );
    expect(order).toEqual(['Árvátfalvi', 'Csárdás', 'Lassú', 'Ritka tempó']);
  });

  it('opens every group and still lists every film once', () => {
    const el = grouped(many);
    expect(el.querySelectorAll('details.dance-group')).toHaveLength(2);
    expect([...el.querySelectorAll('details.dance-group')].every((g) => g.hasAttribute('open'))).toBe(true);
    expect(el.querySelectorAll('li.dance')).toHaveLength(7);
  });

  it('puts names that differ only in spacing in one group', () => {
    const el = grouped({ ...many, dances: [...many.dances, film('8', ' ritka  tempó ')] });
    expect(el.querySelectorAll('details.dance-group')).toHaveLength(2);
  });

  it('counts films in the panel head, the same unit as the groups', () => {
    expect(grouped(many).querySelector('.panel-head .count')!.textContent).toMatch(/^7 films/);
  });

  it('numbers the films of a group, so takes with the same title can be told apart', () => {
    const groups = grouped(many).querySelectorAll('details.dance-group');
    const takes = [...groups[1].querySelectorAll('li.dance .take [aria-hidden="true"]')].map((x) => x.textContent);
    expect(takes).toEqual(['1/3', '2/3', '3/3']);
    // Screen readers get words instead of "1/3" (an aria-label on a plain span is not read).
    expect(groups[1].querySelector('.take .sr-only')!.textContent).toBe('film 1 of 3');
    // A film on its own needs no number.
    const flat = [...grouped(many).children].filter((c) => c.matches('ul.dances'));
    expect(flat.some((ul) => ul.querySelector('.take'))).toBe(false);
  });

  it('opens a long list with an index of its dance groups, each a button that names the group and its films', () => {
    const el = grouped({ ...many, dances: [...many.dances, film('8', 'lassú')] });
    const chips = [...el.querySelectorAll<HTMLButtonElement>('nav.dance-index button.dance-chip')];
    expect(chips.map((c) => [c.dataset.jump, c.textContent.replace(/\s+/g, ' ').trim()])).toEqual([
      ['0', 'Csárdás 2'],
      ['1', 'Lassú 2'],
      ['2', 'Ritka tempó 3'],
    ]);
    expect([...el.querySelectorAll('details.dance-group')].map((d) => d.getAttribute('data-group-index'))).toEqual([
      '0',
      '1',
      '2',
    ]);
    expect(el.querySelector('nav.dance-index')!.getAttribute('aria-label')).toBe('Dances in this village');
  });

  it('leaves out the index when only one dance has a group', () => {
    const el = grouped({ ...many, dances: many.dances.filter((d) => !/csárdás/i.test(d.name)) });
    expect(el.querySelector('nav.dance-index')).toBeNull();
  });

  it('escapes the group name', () => {
    const el = grouped({ ...many, dances: [...many.dances, film('8', '<b>x</b>'), film('9', '<b>x</b>')] });
    expect(el.querySelector('details.dance-group b')).toBeNull();
  });
});
