import { describe, it, expect } from 'vitest';
import {
  parseDance,
  groupByVillage,
  mergeSamePlace,
  repairPlaces,
  spreadSamePoint,
  dropHiddenFilms,
} from '../scripts/lib/normalize';

const lvl = (...names: string[]) => ({ level_1: names.map((name, i) => ({ id: i, name })) });

const raw = (over: Record<string, unknown> = {}) => ({
  id: 1,
  item_id: 'Ft.8.1a-c',
  name: 'legényes',
  _research_year: 1951,
  media_video_youtube_code: 'PHWyq2qqiYg',
  taxonomy_1: lvl('Kalotaszeg'),
  taxonomy_2: { level_1: [{ id: 1, name: "man's dance", level_2: [{ id: 2, name: 'legényes' }] }] },
  _filter_collectors: ['Martin György'],
  location_1: lvl('Magyarvista'),
  location_2: lvl('Viştea'),
  location_3: lvl('Kolozs'),
  location_4: lvl('ROU'),
  ...over,
});

describe('parseDance', () => {
  it('extracts the core dance fields', () => {
    const d = parseDance(raw());
    expect(d).toMatchObject({
      id: 'Ft.8.1a-c',
      name: 'legényes',
      year: 1951,
      youtube: 'PHWyq2qqiYg',
      dialect: 'Kalotaszeg',
      type: "man's dance",
      collectors: ['Martin György'],
    });
  });

  it('keeps the Hungarian and present-day place names with county and country', () => {
    expect(parseDance(raw()).places).toEqual([
      { hu: 'Magyarvista', local: 'Viştea', county: 'Kolozs', country: 'ROU' },
    ]);
  });

  it('pairs multiple places by index', () => {
    const d = parseDance(
      raw({
        location_1: lvl('Darnózseli', 'Lipót'),
        location_2: lvl('Darnózseli', 'Lipót'),
        location_3: lvl('Moson'),
        location_4: lvl('HUN'),
      }),
    );
    expect(d.places.map((p) => p.hu)).toEqual(['Darnózseli', 'Lipót']);
    expect(d.places[1]).toMatchObject({ county: 'Moson', country: 'HUN' });
  });

  it('flags a film the archive types "Hangosfilm" (sound film) as sound', () => {
    expect(parseDance(raw({ taxonomy_19: lvl('Hangosfilm') })).sound).toBe(true);
  });

  it('flags a record that lists several film types when one is "Hangosfilm"', () => {
    expect(parseDance(raw({ taxonomy_19: lvl('Némafilm', 'Hangosfilm') })).sound).toBe(true);
  });

  it('leaves `sound` out for a silent film ("Némafilm") or a record without a film type', () => {
    expect('sound' in parseDance(raw({ taxonomy_19: lvl('Némafilm') }))).toBe(false);
    expect('sound' in parseDance(raw())).toBe(false);
    expect('sound' in parseDance(raw({ taxonomy_19: null }))).toBe(false);
  });

  it('uses null for a missing dialect or video', () => {
    const d = parseDance(raw({ taxonomy_1: null, media_video_youtube_code: null }));
    expect(d.dialect).toBeNull();
    expect(d.youtube).toBeNull();
  });
});

describe('groupByVillage', () => {
  it('collects every dance recorded in a village under one entry', () => {
    const a = parseDance(raw());
    const b = parseDance(raw({ item_id: 'Ft.8.2a-b' }));
    const c = parseDance(raw({ item_id: 'Ft.13.1', location_1: lvl('Inaktelke'), location_2: lvl('Inucu') }));
    const villages = groupByVillage([a, b, c]);
    expect(villages).toHaveLength(2);
    const vista = villages.find((v) => v.hu === 'Magyarvista')!;
    expect(vista.dances.map((d) => d.id)).toEqual(['Ft.8.1a-c', 'Ft.8.2a-b']);
    expect(vista.dialects).toEqual(['Kalotaszeg']);
  });

  it('lists a multi-village dance under each village', () => {
    const d = parseDance(raw({ location_1: lvl('Darnózseli', 'Lipót'), location_2: lvl('Darnózseli', 'Lipót') }));
    expect(
      groupByVillage([d])
        .map((v) => v.hu)
        .sort(),
    ).toEqual(['Darnózseli', 'Lipót']);
  });
});

describe('repairPlaces', () => {
  // The archive sorts each location field of a multi-village film on its own, so the n-th
  // Hungarian name need not belong with the n-th present-day name.
  const one = (id: string, hu: string, local: string, county: string) =>
    parseDance(raw({ item_id: id, location_1: lvl(hu), location_2: lvl(local), location_3: lvl(county) }));
  const both = parseDance(
    raw({
      item_id: 'Ft.3',
      location_1: lvl('Farkaslaka', 'Korond'),
      location_2: lvl('Corund', 'Lupeni'),
      location_3: lvl('Udvarhely'),
    }),
  );

  it('pairs each Hungarian name with the present-day name its single-village films give it', () => {
    const fixed = repairPlaces([
      one('Ft.1', 'Farkaslaka', 'Lupeni', 'Udvarhely'),
      one('Ft.2', 'Korond', 'Corund', 'Udvarhely'),
      both,
    ]);
    expect(fixed[2].places.map((p) => `${p.hu}|${p.local}`)).toEqual(['Farkaslaka|Lupeni', 'Korond|Corund']);
  });

  it('takes the county and country with the present-day name', () => {
    const fixed = repairPlaces([one('Ft.1', 'Farkaslaka', 'Lupeni', 'Udvarhely'), both]);
    expect(fixed[1].places[0]).toEqual({ hu: 'Farkaslaka', local: 'Lupeni', county: 'Udvarhely', country: 'ROU' });
  });

  it('keeps the archive order when no single-village film settles the pair, or the film does not list that name', () => {
    const pair = parseDance(
      raw({
        item_id: 'Ft.5',
        location_1: lvl('Alfalu', 'Felfalu'),
        location_2: lvl('Sat', 'Oraş'),
        location_3: lvl('Csík'),
      }),
    );
    expect(repairPlaces([pair])[0].places.map((p) => p.local)).toEqual(['Sat', 'Oraş']);
    const elsewhere = one('Ft.1', 'Alfalu', 'Elsewhere', 'Csík');
    expect(repairPlaces([elsewhere, pair])[1].places.map((p) => p.local)).toEqual(['Sat', 'Oraş']);
  });

  it('uses the known place when the film lists fewer present-day names than Hungarian ones', () => {
    const short = parseDance(
      raw({
        item_id: 'Ft.4',
        location_1: lvl('Magyarvista', 'Méra'),
        location_2: lvl('Viştea'),
        location_3: lvl('Kolozs'),
      }),
    );
    const fixed = repairPlaces([one('Ft.1', 'Méra', 'Mera', 'Kolozs'), short]);
    expect(fixed[1].places.map((p) => `${p.hu}|${p.local}`)).toEqual(['Magyarvista|Viştea', 'Méra|Mera']);
  });

  it('gives the one Hungarian name left the one present-day name left, once the others are paired', () => {
    const film = parseDance(
      raw({
        item_id: 'Ft.690.30',
        location_1: lvl('Andrásháza', 'Bogártelke', 'Magyarvista', 'Méra'),
        location_2: lvl('Băgara', 'Mera', 'Rădaia', 'Viştea'),
        location_3: lvl('Kolozs'),
      }),
    );
    const known = [
      one('Ft.1', 'Bogártelke', 'Băgara', 'Kolozs'),
      one('Ft.2', 'Magyarvista', 'Viştea', 'Kolozs'),
      one('Ft.3', 'Méra', 'Mera', 'Kolozs'),
    ];
    const fixed = repairPlaces([...known, film])[3];
    expect(fixed.places.map((p) => `${p.hu}|${p.local}`)).toEqual([
      'Andrásháza|Rădaia',
      'Bogártelke|Băgara',
      'Magyarvista|Viştea',
      'Méra|Mera',
    ]);
  });

  it('leaves the archive pairing when more than one name is left unknown', () => {
    const film = parseDance(
      raw({
        item_id: 'Ft.6',
        location_1: lvl('Alfalu', 'Felfalu'),
        location_2: lvl('Sat', 'Oraş'),
        location_3: lvl('Csík'),
      }),
    );
    expect(repairPlaces([film])[0].places.map((p) => p.local)).toEqual(['Sat', 'Oraş']);
  });

  it('corrects the present-day name of places the archive names wrongly in every film', () => {
    const fixed = repairPlaces([one('Ft.1', 'Nádasdaróc', 'Cluj', 'Kolozs')]);
    expect(fixed[0].places[0].local).toBe('Dorolțu');
  });

  it('never moves a place to another country than the film gives', () => {
    const polish = parseDance(
      raw({
        item_id: 'Ft.8',
        location_1: lvl('Orava', 'Spiš'),
        location_2: null,
        location_3: null,
        location_4: lvl('POL'),
      }),
    );
    const slovak = parseDance(
      raw({
        item_id: 'Ft.7',
        location_1: lvl('Orava'),
        location_2: lvl('Orava'),
        location_3: null,
        location_4: lvl('SVK'),
      }),
    );
    expect(repairPlaces([slovak, polish])[1].places.map((p) => p.country)).toEqual(['POL', 'POL']);
  });

  it('keeps place names that are regions (Orava, Spiš), as the archive gives them', () => {
    const region = parseDance(
      raw({ item_id: 'Ft.9', location_1: lvl('Orava', 'Szék'), location_2: lvl('Orava', 'Sic') }),
    );
    expect(repairPlaces([region])[0].places.map((p) => p.hu)).toEqual(['Orava', 'Szék']);
  });
});

describe('mergeSamePlace', () => {
  const v = (hu: string, local: string, films: number, lat = 46.5) => ({
    key: `${hu}|${local}|ROU`,
    hu,
    local,
    county: 'Kolozs',
    country: 'ROU',
    lat,
    lon: 23.4,
    dialects: films > 1 ? ['Mezőség'] : [],
    dances: Array.from({ length: films }, (_, i) => ({ id: `${local}.${i}` })),
  });

  it('merges records of one Hungarian name on the same point into the one with the most films', () => {
    const merged = mergeSamePlace([
      v('Magyarpalatka', 'Magyarpalatka', 1),
      v('Magyarpalatka', 'Pălatca', 3),
      v('Szék', 'Sic', 2),
    ]);
    expect(merged.map((x) => `${x.key}:${x.dances.length}`)).toEqual(['Magyarpalatka|Pălatca|ROU:4', 'Szék|Sic|ROU:2']);
    expect(merged[0].dances.map((d) => d.id)).toEqual(['Pălatca.0', 'Pălatca.1', 'Pălatca.2', 'Magyarpalatka.0']);
  });

  it('keeps apart records of one name in different places, and different names on one point', () => {
    expect(mergeSamePlace([v('Méra', 'Mera', 3), v('Méra', 'Viştea', 1, 46.6)])).toHaveLength(2);
    expect(mergeSamePlace([v('Elek', 'Elek', 3), v('Kincses', 'Elek', 1)])).toHaveLength(2);
  });

  it('treats names that differ only in the spaces around a dash as one name', () => {
    const merged = mergeSamePlace([v('Szádvárborsa-Borzova', 'B', 5), v('Szádvárborsa - Borzova', 'C', 2)]);
    expect(merged.map((x) => `${x.hu}:${x.dances.length}`)).toEqual(['Szádvárborsa-Borzova:7']);
    expect(mergeSamePlace([v('A – B', 'B', 1), v('A-B', 'B', 2)])).toHaveLength(1);
  });

  it('treats names one letter apart as one name (an old spelling), but not more', () => {
    expect(mergeSamePlace([v('Lipót', 'Lipót', 6), v('Lipótt', 'Lipótt', 2)]).map((x) => x.hu)).toEqual(['Lipót']);
    expect(mergeSamePlace([v('Pienini', 'Pienini', 1), v('Pieniny', 'Pieniny', 1)])).toHaveLength(1);
    expect(mergeSamePlace([v('Kiskálló', 'Nagykálló', 3), v('Nagykálló', 'Nagykálló', 2)])).toHaveLength(2);
    expect(mergeSamePlace([v('Arak', 'Halászi', 3), v('Arka', 'Halászi', 2)])).toHaveLength(2);
  });

  it('lists a film once when it names both spellings of the village', () => {
    const merged = mergeSamePlace([v('A', 'A', 2), v('A', 'B', 1)].map((x) => ({ ...x, dances: [{ id: 'same' }] })));
    expect(merged[0].dances).toEqual([{ id: 'same' }]);
  });

  it('keeps every dialect of the merged records', () => {
    const merged = mergeSamePlace([
      v('A', 'A', 1),
      { ...v('A', 'B', 2), dialects: ['X'] },
      { ...v('A', 'C', 1), dialects: ['Y'] },
    ]);
    expect(merged[0].dialects).toEqual(['X', 'Y']);
  });
});

describe('spreadSamePoint', () => {
  const v = (hu: string, films: number, lat = 46.5, lon = 23.4) => ({
    hu,
    lat,
    lon,
    dances: Array.from({ length: films }, (_, i) => ({ id: `${hu}.${i}` })),
  });
  const km = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) =>
    6371 *
    Math.hypot(
      ((b.lon - a.lon) * Math.PI * Math.cos((a.lat * Math.PI) / 180)) / 180,
      ((b.lat - a.lat) * Math.PI) / 180,
    );

  it('keeps the village with the most films on a shared point and rings the others around it', () => {
    const out = spreadSamePoint([v('Hidegségpatak', 12), v('Gyimesközéplok', 53), v('Setétpataka', 10)], 1.2);
    const at = Object.fromEntries(out.map((x) => [x.hu, x]));
    expect([at.Gyimesközéplok.lat, at.Gyimesközéplok.lon]).toEqual([46.5, 23.4]);
    for (const hu of ['Hidegségpatak', 'Setétpataka']) expect(km(at.Gyimesközéplok, at[hu])).toBeCloseTo(1.2, 1);
    expect(km(at.Hidegségpatak, at.Setétpataka)).toBeGreaterThan(1.5);
    expect(out.map((x) => x.hu)).toEqual(['Hidegségpatak', 'Gyimesközéplok', 'Setétpataka']);
  });

  it('leaves villages on points of their own where they are', () => {
    const lone = [v('A', 1), v('B', 1, 46.6)];
    expect(spreadSamePoint(lone, 1.2)).toEqual(lone);
  });

  it('places the same way on every run', () => {
    const group = () => [v('A', 2), v('B', 1), v('C', 1)];
    expect(spreadSamePoint(group(), 1.2)).toEqual(spreadSamePoint(group().reverse(), 1.2).reverse());
  });
});

describe('dropHiddenFilms', () => {
  const film = (id: string, youtube: string | null) =>
    parseDance(raw({ item_id: id, media_video_youtube_code: youtube }));

  it('removes the films whose YouTube video is on the hidden list and keeps the rest', () => {
    const kept = dropHiddenFilms([film('a', 'PRIVATE1'), film('b', 'PUBLIC22'), film('c', null)], ['PRIVATE1']);
    expect(kept.map((d) => d.id)).toEqual(['b', 'c']);
  });

  it('leaves every film alone when the list is empty', () => {
    const all = [film('a', 'PRIVATE1'), film('b', 'PUBLIC22')];
    expect(dropHiddenFilms(all, [])).toEqual(all);
  });

  it('leaves a village without films once all of its films are hidden', () => {
    const groups = groupByVillage(dropHiddenFilms([film('a', 'PRIVATE1')], ['PRIVATE1']));
    expect(groups).toEqual([]);
  });
});
