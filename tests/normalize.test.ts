import { describe, it, expect } from 'vitest';
import { parseDance, groupByVillage, repairPlaces } from '../scripts/lib/normalize';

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
    expect(repairPlaces([both])[0].places.map((p) => p.local)).toEqual(['Corund', 'Lupeni']);
    const elsewhere = one('Ft.1', 'Farkaslaka', 'Elsewhere', 'Udvarhely');
    expect(repairPlaces([elsewhere, both])[1].places.map((p) => p.local)).toEqual(['Corund', 'Lupeni']);
  });

  it('drops names that are regions, not villages', () => {
    const region = parseDance(
      raw({ item_id: 'Ft.9', location_1: lvl('Orava', 'Szék'), location_2: lvl('Orava', 'Sic') }),
    );
    expect(repairPlaces([region])[0].places.map((p) => p.hu)).toEqual(['Szék']);
  });
});
