// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { DIALECT_GROUPS } from '../src/lib/dialects';
import {
  archiveBase,
  countryName,
  detectLang,
  displayDialect,
  displayGroup,
  displayType,
  LANGS,
  setLang,
  STRINGS,
  t,
  tn,
} from '../src/lib/i18n';
import { renderVillagePanel } from '../src/lib/panel';
import type { Village } from '../src/types';

afterEach(() => setLang('en'));

describe('detectLang', () => {
  it('keeps an explicit choice', () => {
    expect(detectLang('en')).toBe('en');
    expect(detectLang('hu')).toBe('hu');
  });
  it('opens in Hungarian when nothing was chosen and the browser names no supported language', () => {
    expect(detectLang(null)).toBe('hu');
    expect(detectLang('fr')).toBe('hu');
    expect(detectLang(null, [])).toBe('hu');
    expect(detectLang(null, ['fr-FR', 'de'])).toBe('hu');
  });
  it('otherwise follows the first supported language the browser asks for', () => {
    expect(detectLang(null, ['ro-RO'])).toBe('ro');
    expect(detectLang(null, ['es-419', 'en'])).toBe('es');
    expect(detectLang(null, ['fr', 'EN-gb', 'hu'])).toBe('en');
    expect(detectLang('hu', ['en-US'])).toBe('hu');
  });
});

describe('the languages', () => {
  it('are Hungarian, English, Romanian and Spanish, in that order', () => {
    expect(LANGS).toEqual(['hu', 'en', 'ro', 'es']);
  });
  it('each have exactly the English keys, with the same {placeholders}', () => {
    const holes = (v: unknown) =>
      JSON.stringify(v)
        .match(/\{\w+\}/g)
        ?.sort() ?? [];
    for (const lang of LANGS) {
      expect(Object.keys(STRINGS[lang]).sort()).toEqual(Object.keys(STRINGS.en).sort());
      for (const [k, v] of Object.entries(STRINGS.en))
        expect([lang, k, ...new Set(holes(STRINGS[lang][k as keyof typeof STRINGS.en]))]).toEqual([
          lang,
          k,
          ...new Set(holes(v)),
        ]);
    }
  });
});

describe('Romanian and Spanish', () => {
  it('translate the interface, country names and counts', () => {
    setLang('ro');
    expect(t('themeHeading')).toBe('Temă');
    expect(countryName('HUN')).toBe('Ungaria');
    expect(tn('villages', 1)).toBe('1 sat');
    expect(tn('villages', 3)).toBe('3 sate');
    expect(tn('villages', 25)).toBe('25 de sate');
    expect(displayDialect('isolates')).toBe('Sate neclasificate');
    setLang('es');
    expect(t('themeHeading')).toBe('Tema');
    expect(countryName('ROU')).toBe('Rumanía');
    expect(tn('villages', 1)).toBe('1 pueblo');
    expect(tn('villages', 2)).toBe('2 pueblos');
  });
  it('translate dialect names, keep the Hungarian dance-type names and link to the English archive', () => {
    setLang('es');
    expect(displayDialect('upper-tisza')).toBe('Alto Tisza');
    expect(displayGroup(DIALECT_GROUPS[2])).toBe('Dialecto de Transilvania');
    expect(displayType('circle dance')).toBe('körtánc');
    expect(archiveBase()).toBe('https://neptanctudastar.abtk.hu/en/dances');
    setLang('ro');
    expect(displayDialect('upper-tisza')).toBe('Tisa Superioară');
    expect(displayGroup(DIALECT_GROUPS[2])).toBe('Dialectul transilvănean');
    expect(displayType('circle dance')).toBe('körtánc');
  });
  it('name every dialect group and sub-region in every language', () => {
    for (const g of DIALECT_GROUPS)
      for (const x of [g, ...g.subs]) for (const lang of LANGS) expect(x[lang], `${x.id} ${lang}`).toBeTruthy();
  });
});

describe('the page before any script has run', () => {
  const html = readFileSync('index.html', 'utf8');
  it('is Hungarian, with the switch reading HU, EN, RO, ES', () => {
    expect(html).toMatch(/<html lang="hu">/);
    expect([...html.matchAll(/data-lang="(\w+)"/g)].map((m) => m[1])).toEqual(['hu', 'en', 'ro', 'es']);
    expect(html).toMatch(/data-lang="hu" lang="hu" aria-pressed="true"/);
    expect(html).toMatch(/data-lang="en" lang="en" aria-pressed="false"/);
  });
  it('carries the Hungarian text of every marked element', () => {
    setLang('hu');
    const pairs = [...html.matchAll(/data-i18n="(\w+)"[^>]*>([^<]*)</g)]
      .map((m) => [m[1], m[2].trim().replace(/\s+/g, ' ')])
      .filter(([, text]) => text);
    expect(pairs.length).toBeGreaterThan(20);
    expect(pairs).toEqual(pairs.map(([key]) => [key, t(key as Parameters<typeof t>[0])]));
    setLang('en');
  });
});

describe('Hungarian', () => {
  it('uses Hungarian names for dialects and the archive names for dance types, falling back to the English name', () => {
    setLang('hu');
    expect(displayDialect('upper-tisza')).toBe('Felső-Tisza-vidék');
    expect(displayDialect('north-east')).toBe('Északkeleti Felvidék');
    expect(displayDialect('isolates')).toBe('Besorolatlan falvak');
    expect(displayGroup(DIALECT_GROUPS[2])).toBe('Erdélyi táncdialektus');
    expect(displayType('circle dance')).toBe('körtánc');
    expect(displayType('csárdás')).toBe('csárdás');
    expect(countryName('ROU')).toBe('Románia');
  });

  it('groups digits the Hungarian way (only from five digits)', () => {
    setLang('hu');
    expect(tn('danceFilms', 3485)).toBe('3485 táncfilm');
    expect(tn('danceFilms', 12345).replace(/\s/g, ' ')).toBe('12 345 táncfilm');
    setLang('en');
    expect(tn('danceFilms', 3485)).toBe('3,485 dance films');
    expect(tn('films', 1)).toBe('1 film');
  });

  it('renders the village panel in Hungarian, linking to the Hungarian archive', () => {
    setLang('hu');
    const v: Village = {
      id: 'x',
      hu: 'Magyarvista',
      local: 'Viştea',
      county: 'Kolozs',
      country: 'ROU',
      lat: 0,
      lon: 0,
      dialects: ['kalotaszeg'],
      dances: [
        {
          id: 'Ft.8.1a-c',
          name: 'legényes',
          year: 1951,
          dialect: 'upper-tisza',
          type: 'circle dance',
          youtube: null,
          collectors: ['A', 'B', 'C', 'D', 'E'],
        },
      ],
    };
    const el = document.createElement('div');
    el.innerHTML = renderVillagePanel(v);
    expect(el.querySelector('.place')!.textContent).toBe('Viştea, Románia · Kolozs vármegye');
    expect(el.querySelector('.count')!.textContent).toBe('1 film · Kalotaszeg');
    expect(el.querySelector('.meta')!.textContent).toBe('körtánc · Felső-Tisza-vidék · felvétel: 1951');
    expect(el.querySelector('.collectors')!.textContent).toBe('Gyűjtötte: A, B, C és további 2 gyűjtő');
    expect(el.textContent).toContain('Nincs videó');
    expect(el.querySelector<HTMLAnchorElement>('a.source')!.href).toContain('/hu/dances?ItemId=');
  });
});

describe('dialect regions wording', () => {
  it('says in both languages that the regions are approximate', () => {
    setLang('en');
    expect(t('dialectRegions')).toMatch(/approximate/);
    expect(t('regionsNote')).toMatch(/no boundaries/);
    setLang('hu');
    expect(t('dialectRegions')).toMatch(/közelítő/);
    expect(displayDialect('isolates')).toBe('Besorolatlan falvak');
    setLang('en');
  });
});

describe('English', () => {
  it('shows English names', () => {
    expect(displayDialect('upper-tisza')).toBe('Upper Tisza');
    expect(displayDialect('isolates')).toBe('Unclassified villages');
    expect(displayType('gyermekjáték')).toBe('gyermekjáték');
  });
});

describe('load error message', () => {
  it('tells the user the map data could not be loaded, in both languages', () => {
    expect(t('loadError')).toMatch(/could not be loaded/);
    setLang('hu');
    expect(t('loadError')).toMatch(/nem sikerült betölteni/);
  });
});

describe('the Folktérkép brand', () => {
  it('names the project Folktérkép in every language, and explains it with a tagline per language', () => {
    setLang('en');
    const en = { title: t('title'), tagline: t('tagline') };
    setLang('hu');
    const hu = { title: t('title'), tagline: t('tagline') };
    expect(en.title).toBe('Folktérkép');
    expect(hu.title).toBe('Folktérkép');
    expect(en.tagline).toBe('Hungarian village folk dances, on the map and on film');
    expect(hu.tagline).toBe('Magyar falusi néptáncok térképen és filmen');
  });

  it('is the name in the page markup too, before any script has run', () => {
    const html = readFileSync('index.html', 'utf8');
    expect(html).toContain('<title>Folktérkép');
    expect(html).toContain('<h1 data-i18n="title">Folktérkép</h1>');
    expect(html).toContain('data-i18n="tagline"');
  });
});

describe('the theme switch', () => {
  it('is called Theme in English and Téma in Hungarian', () => {
    setLang('en');
    expect(t('themeHeading')).toBe('Theme');
    setLang('hu');
    expect(t('themeHeading')).toBe('Téma');
    setLang('en');
  });

  it('is labelled Téma in the (Hungarian) page markup, before any script has run', () => {
    const html = readFileSync('index.html', 'utf8');
    expect(html).toContain('<h2 data-i18n="themeHeading">Téma</h2>');
    expect(html).toContain('aria-label="Téma" data-i18n-aria-label="themeHeading"');
    expect(html).not.toContain('lookHeading');
  });
});

describe('help the page gives in both languages', () => {
  const html = readFileSync('index.html', 'utf8');
  it('offers YouTube under the film when it does not play', () => {
    setLang('en');
    expect(t('notPlaying')).toBe('Film not playing?');
    setLang('hu');
    expect(t('notPlaying')).toBe('Nem indul a film?');
    setLang('en');
    expect(html).toMatch(/<span data-i18n="notPlaying">Nem indul a film\?<\/span>\s*<a id="player-youtube"/);
  });
  it('names the N and P village keys while the map has keyboard focus', () => {
    setLang('en');
    expect(t('keyHint')).toBe('N / P: next or previous village in view');
    setLang('hu');
    expect(t('keyHint')).toBe('N / P: következő vagy előző látható falu');
    setLang('en');
    expect(html).toContain('<p id="key-hint" class="key-hint" data-i18n="keyHint" aria-hidden="true">');
    const css = readFileSync('src/style.css', 'utf8');
    expect(css).toMatch(/body:has\(\.maplibregl-canvas:focus-visible\) \.key-hint \{[^}]*display: block;/);
  });
});

describe('the map region view switch', () => {
  it('names its choices in both languages, and starts on the main dialects', () => {
    setLang('en');
    expect([t('regionView'), t('mainDialects'), t('allSubDialects')]).toEqual([
      'Regions on the map',
      'Main dialects',
      'All sub-dialects',
    ]);
    setLang('hu');
    expect([t('regionView'), t('mainDialects'), t('allSubDialects')]).toEqual([
      'Régiók a térképen',
      'Fődialektusok',
      'Összes aldialektus',
    ]);
    setLang('en');
    const html = readFileSync('index.html', 'utf8');
    expect(html).toMatch(/<button type="button" data-subs="main" aria-pressed="true"/);
    expect(html).toMatch(/<button type="button" data-subs="all" aria-pressed="false"/);
  });
});

describe('the note under the dance dialects heading', () => {
  it('says the areas are approximate and that a dialect opens to its sub-dialects, in both languages', () => {
    setLang('en');
    expect(t('dialectNote')).toBe('Areas are approximate. Open a dialect to see its sub-dialects.');
    setLang('hu');
    expect(t('dialectNote')).toBe('A területek közelítők. Egy dialektust kinyitva látszanak az aldialektusai.');
    setLang('en');
    const html = readFileSync('index.html', 'utf8');
    expect(html.indexOf('data-i18n="dialectNote"')).toBeGreaterThan(html.indexOf('data-i18n="dialectsHeading"'));
    expect(html.indexOf('data-i18n="dialectNote"')).toBeLessThan(html.indexOf('id="dialects"'));
  });
});

describe('the Map layers labels', () => {
  it('name the toggles and the key in both languages', () => {
    setLang('en');
    expect([t('layersToggles'), t('mapKey')]).toEqual(['Layers', 'Key']);
    setLang('hu');
    expect([t('layersToggles'), t('mapKey')]).toEqual(['Rétegek', 'Jelmagyarázat']);
    setLang('en');
  });
});

describe('the keyboard help', () => {
  it('names the keys in both languages, in the sidebar footer, for screens with a keyboard', () => {
    setLang('en');
    expect(t('keysHelp')).toBe('Keys: N / P next or previous village · ← → films · Esc close');
    setLang('hu');
    expect(t('keysHelp')).toBe('Billentyűk: N / P következő vagy előző falu · ← → filmek · Esc bezárás');
    setLang('en');
    const html = readFileSync('index.html', 'utf8');
    expect(html.indexOf('data-i18n="keysHelp"')).toBeGreaterThan(html.indexOf('data-i18n-html="credit"'));
    const css = readFileSync('src/style.css', 'utf8');
    expect(css).toMatch(/@media \(pointer: coarse\) \{[\s\S]*?\.keys-help \{\s*display: none;/);
  });
});

describe('the support note', () => {
  it('credits the developer and links Ko-fi in every language, saying what donations pay for', () => {
    for (const lang of LANGS) {
      const s = STRINGS[lang].support;
      expect(s).toContain('href="https://leventezoltan.com"');
      expect(s).toContain('href="https://ko-fi.com/leventezoltan"');
      expect(s.match(/target="_blank" rel="noopener"/g)).toHaveLength(2);
    }
    setLang('en');
    expect(t('support')).toMatch(/maintain the site and development costs/);
    setLang('hu');
    expect(t('support')).toMatch(/fenntartás/);
    expect(t('support')).toContain('>Zoltán Levente</a>');
    setLang('en');
    const html = readFileSync('index.html', 'utf8');
    expect(html).toContain('data-i18n-html="support"');
    expect(html.indexOf('data-i18n-html="support"')).toBeGreaterThan(html.indexOf('data-i18n-html="credit"'));
  });
});
