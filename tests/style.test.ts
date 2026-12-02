import { describe, it, expect } from 'vitest';
import { DIALECT_GROUPS } from '../src/lib/dialects';
import {
  buildStyle,
  CHARCOAL,
  COLORS,
  DIALECT_COLORS,
  DIALECT_SHADES,
  groupColor,
  SHADE_CONFUSABLE,
  SHADES_PER_GROUP,
  HISTORIC_COLOR,
  HISTORIC_LAYERS,
  OUTSIDE_DIM,
  REGION_LAYERS,
  regionsKey,
} from '../src/lib/style';
import { youtubeEmbedUrl } from '../src/lib/panel';

describe('buildStyle', () => {
  const style = buildStyle('data/');
  const ids = style.layers.map((l) => l.id);

  it('uses a charcoal dark background', () => {
    expect(CHARCOAL).toMatch(/^#2[0-9a-f]{5}$/i);
    expect(style.layers[0]).toMatchObject({
      id: 'background',
      type: 'background',
      paint: { 'background-color': CHARCOAL },
    });
  });

  it('draws countries, dialect regions, lakes, rivers, borders and then villages on top', () => {
    const order = ['countries', 'dialect-fill', 'lakes', 'rivers', 'dialect-outline', 'borders', 'villages'].map((id) =>
      ids.indexOf(id),
    );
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
    expect([...key.matchAll(/#[0-9a-f]{6}/gi)].map((m) => m[0])).toEqual([0, 1, 2].map(groupColor));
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
  const borders = buildStyle('data/').layers.find((l) => l.id === 'borders') as { paint: Record<string, unknown> };
  it('are solid lines at least 2px wide even fully zoomed out', () => {
    expect(borders.paint['line-dasharray']).toBeUndefined();
    const width = borders.paint['line-width'] as unknown[];
    expect(width[3]).toBe(5); // stop at zoom 5
    expect(width[4]).toBeGreaterThanOrEqual(2);
  });
});

describe('dialect colours', () => {
  it('give each main dialect its own set of distinct shades', () => {
    expect(DIALECT_SHADES).toHaveLength(DIALECT_GROUPS.length);
    for (const shades of DIALECT_SHADES) expect(shades).toHaveLength(SHADES_PER_GROUP);
    expect(new Set(DIALECT_COLORS).size).toBe(DIALECT_GROUPS.length * SHADES_PER_GROUP);
  });
  it('only list confusable pairs within a set of shades', () => {
    for (const [a, b] of SHADE_CONFUSABLE) {
      expect(a).toBeLessThan(SHADES_PER_GROUP);
      expect(b).toBeLessThan(SHADES_PER_GROUP);
    }
  });
  it('colour each region by its assigned palette slot', () => {
    const fill = buildStyle('data/').layers.find((l) => l.id === 'dialect-fill') as { paint: Record<string, unknown> };
    expect(JSON.stringify(fill.paint['fill-color'])).toContain(DIALECT_COLORS[0]);
    expect(JSON.stringify(fill.paint['fill-color'])).toContain('"color"');
  });
});

describe('historic Kingdom of Hungary', () => {
  const style = buildStyle('data/');
  const ids = style.layers.map((l) => l.id);
  const layer = (id: string) =>
    style.layers.find((l) => l.id === id) as { filter?: unknown; paint: Record<string, unknown> };

  it('has its own colour, unlike present-day borders and dialect regions', () => {
    expect(HISTORIC_COLOR).not.toBe(COLORS.border);
    expect(DIALECT_COLORS).not.toContain(HISTORIC_COLOR);
    expect(layer('historic-border').paint['line-color']).toBe(HISTORIC_COLOR);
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

describe('village dots', () => {
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const luminance = (c: number[]) => {
    const [r, g, b] = c.map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a: number[], b: number[]) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  const over = (top: number[], alpha: number, under: number[]) => top.map((v, i) => v * alpha + under[i] * (1 - alpha));
  const land = rgb(COLORS.land);
  /** Each dialect colour at the strongest fill opacity used on the map, over the land colour. */
  const regions = DIALECT_COLORS.map((c) => over(rgb(c), 0.34, land));
  const inside = [land, ...regions];
  /** Outside the 1914 kingdom, the same ground under the dimming layer. */
  const outside = inside.map((c) => over(rgb(OUTSIDE_DIM.color), OUTSIDE_DIM.opacity, c));
  const backgrounds = [...inside, ...outside, rgb(COLORS.lake), rgb(COLORS.river)];

  it('are set apart from the 1914 border by their ring', () => {
    expect(COLORS.village.toLowerCase()).not.toBe(HISTORIC_COLOR.toLowerCase());
    expect(contrast(rgb(COLORS.villageStroke), rgb(HISTORIC_COLOR))).toBeGreaterThanOrEqual(3);
  });

  it('show the selected village as a gold dot with a ring that stands out from it', () => {
    expect(contrast(rgb(COLORS.villageActive), rgb(COLORS.villageActiveStroke))).toBeGreaterThanOrEqual(3);
  });

  it('have a ring that stands out on land (inside and outside the 1914 kingdom), dialect region fills, lakes and rivers', () => {
    for (const bg of backgrounds) expect(contrast(rgb(COLORS.villageStroke), bg)).toBeGreaterThanOrEqual(3);
  });

  it('have a fill that stands out from their ring', () => {
    expect(contrast(rgb(COLORS.village), rgb(COLORS.villageStroke))).toBeGreaterThanOrEqual(2.5);
  });
});
