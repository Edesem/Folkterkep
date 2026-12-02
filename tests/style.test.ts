import { describe, it, expect } from 'vitest';
import { DIALECT_GROUPS } from '../src/lib/dialects';
import {
  buildStyle,
  dialectColors,
  groupColor,
  SHADE_CONFUSABLE,
  SHADES_PER_GROUP,
  HISTORIC_LAYERS,
  REGION_LAYERS,
  regionsKey,
} from '../src/lib/style';
import { PALETTES, setTheme, THEME_IDS } from '../src/lib/themes';
import { youtubeEmbedUrl } from '../src/lib/panel';

describe('buildStyle', () => {
  const style = buildStyle('data/', PALETTES.archive);
  const ids = style.layers.map((l) => l.id);

  it.each(THEME_IDS)('paints the %s theme background from its palette', (id) => {
    expect(buildStyle('data/', PALETTES[id]).layers[0]).toMatchObject({
      id: 'background',
      type: 'background',
      paint: { 'background-color': PALETTES[id].background },
    });
  });

  it('follows the active theme when no palette is passed', () => {
    setTheme('kekfesto');
    expect(buildStyle('data/').layers[0]).toMatchObject({
      paint: { 'background-color': PALETTES.kekfesto.background },
    });
    setTheme('archive');
  });

  it('draws countries, dialect regions, lakes, rivers, borders and then villages on top', () => {
    const order = [
      'countries',
      'dialect-fill',
      'dialect-pattern',
      'lakes',
      'rivers',
      'dialect-outline',
      'borders',
      'villages',
    ].map((id) => ids.indexOf(id));
    expect(order.every((i) => i > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it('names every dialect region layer, so the regions toggle can hide them all', () => {
    const regionLayers = style.layers.filter((l) => 'source' in l && l.source === 'dialects').map((l) => l.id);
    expect([...REGION_LAYERS].sort()).toEqual(regionLayers.sort());
  });

  it('names every 1914 kingdom layer, so the 1914 toggle can hide them all', () => {
    const historicLayers = style.layers.filter((l) => 'source' in l && l.source === 'historic').map((l) => l.id);
    expect([...HISTORIC_LAYERS].sort()).toEqual(historicLayers.sort());
  });

  it('builds the regions legend key from the dialect palette', () => {
    const key = regionsKey();
    expect(key.startsWith('linear-gradient(90deg, ')).toBe(true);
    expect([...key.matchAll(/#[0-9a-f]{6}/gi)].map((m) => m[0])).toEqual([0, 1, 2].map((i) => groupColor(i)));
    expect(key).toMatch(/ 0% /);
    expect(key).toMatch(/ 100%\)$/);
  });

  it('loads the static layers from the data folder', () => {
    const data = (id: string) => (style.sources[id] as { data: unknown }).data;
    for (const id of ['borders', 'countries', 'historic', 'lakes', 'rivers'])
      expect(data(id)).toBe(`data/${id}.geojson`);
  });

  it('starts the villages and dialect regions empty: the app fills them from the one copy it loads', () => {
    for (const id of ['villages', 'dialects'])
      expect((style.sources[id] as { data: unknown }).data).toEqual({ type: 'FeatureCollection', features: [] });
  });
});

describe('country borders', () => {
  it.each(THEME_IDS)('keep a visible width even fully zoomed out in the %s theme', (id) => {
    const borders = buildStyle('data/', PALETTES[id]).layers.find((l) => l.id === 'borders') as {
      paint: Record<string, unknown>;
    };
    const width = borders.paint['line-width'] as unknown[];
    expect(width[3]).toBe(5); // stop at zoom 5
    expect(width[4]).toBeCloseTo(2.5 * PALETTES[id].borderScale);
    expect(width[4]).toBeGreaterThanOrEqual(1);
  });
});

describe('dialect colours', () => {
  it('list one colour per main dialect and shade', () => {
    expect(dialectColors(PALETTES.archive)).toHaveLength(DIALECT_GROUPS.length * SHADES_PER_GROUP);
  });
  it('only list confusable pairs within a set of shades', () => {
    for (const [a, b] of SHADE_CONFUSABLE) {
      expect(a).toBeLessThan(SHADES_PER_GROUP);
      expect(b).toBeLessThan(SHADES_PER_GROUP);
    }
  });
  it('colour each region by its assigned palette slot', () => {
    const style = buildStyle('data/', PALETTES.archive);
    const fill = style.layers.find((l) => l.id === 'dialect-fill') as { paint: Record<string, unknown> };
    expect(JSON.stringify(fill.paint['fill-color'])).toContain(dialectColors(PALETTES.archive)[0]);
    expect(JSON.stringify(fill.paint['fill-color'])).toContain('"color"');
  });
  it('pattern each region by its slot too, with one image id per slot', () => {
    const pat = buildStyle('data/', PALETTES.archive).layers.find((l) => l.id === 'dialect-pattern') as {
      paint: Record<string, unknown>;
    };
    const expr = JSON.stringify(pat.paint['fill-pattern']);
    for (let i = 0; i < DIALECT_GROUPS.length * SHADES_PER_GROUP; i++) expect(expr).toContain(`"rg-${i}"`);
  });
});

describe('pattern layer', () => {
  it.each(THEME_IDS)('ramps up with zoom as the %s palette says', (id) => {
    const pat = buildStyle('data/', PALETTES[id]).layers.find((l) => l.id === 'dialect-pattern') as {
      paint: Record<string, unknown>;
    };
    expect(pat.paint['fill-opacity']).toEqual([
      'interpolate',
      ['linear'],
      ['zoom'],
      ...PALETTES[id].patternRamp.flat(),
    ]);
  });
});

describe('historic Kingdom of Hungary', () => {
  const style = buildStyle('data/', PALETTES.archive);
  const ids = style.layers.map((l) => l.id);
  const layer = (id: string) =>
    style.layers.find((l) => l.id === id) as { filter?: unknown; paint: Record<string, unknown> };

  it('has its own colour, unlike present-day borders and dialect regions', () => {
    expect(layer('historic-border').paint['line-color']).toBe(PALETTES.archive.historic);
  });

  it("uses the theme's dash for present-day borders, if it has one", () => {
    const b = buildStyle('data/', PALETTES.archive).layers.find((l) => l.id === 'borders') as {
      paint: Record<string, unknown>;
    };
    expect(b.paint['line-dasharray']).toEqual(PALETTES.archive.borderDash);
  });

  it('draws the old border above present-day borders but under the villages', () => {
    expect(ids.indexOf('historic-border')).toBeGreaterThan(ids.indexOf('borders'));
    expect(ids.indexOf('historic-border')).toBeLessThan(ids.indexOf('villages'));
  });

  it('dims the land outside the old kingdom and dashes the Croatia-Slavonia boundary', () => {
    expect(JSON.stringify(layer('historic-outside').filter)).toContain('outside');
    expect(layer('historic-croatia').paint['line-dasharray']).toBeDefined();
  });
});

describe('youtubeEmbedUrl', () => {
  it('uses the privacy-enhanced player and autoplays', () => {
    expect(youtubeEmbedUrl('PHWyq2qqiYg')).toBe('https://www.youtube-nocookie.com/embed/PHWyq2qqiYg?autoplay=1&rel=0');
  });
});

describe('region outlines', () => {
  const width = (id: 'archive' | 'kekfesto') => {
    const layer = buildStyle('data/', PALETTES[id]).layers.find((l) => l.id === 'dialect-outline')!;
    return (layer as { paint: { 'line-width': unknown[] } }).paint['line-width'];
  };
  it("scale with the palette's outline weight", () => {
    expect(width('archive')).toEqual(['interpolate', ['linear'], ['zoom'], 5, 1, 10, 2]);
    const k = PALETTES.kekfesto.outlineScale;
    expect(width('kekfesto')).toEqual(['interpolate', ['linear'], ['zoom'], 5, k, 10, 2 * k]);
  });
});
