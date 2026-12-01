import { describe, it, expect } from 'vitest';
import { buildStyle, CHARCOAL } from '../src/lib/style';
import { youtubeEmbedUrl } from '../src/lib/panel';

describe('buildStyle', () => {
  const style = buildStyle('data/');
  const ids = style.layers.map((l) => l.id);

  it('uses a charcoal dark background', () => {
    expect(CHARCOAL).toMatch(/^#2[0-9a-f]{5}$/i);
    expect(style.layers[0]).toMatchObject({ id: 'background', type: 'background', paint: { 'background-color': CHARCOAL } });
  });

  it('draws countries, rivers, borders and then villages on top', () => {
    const order = ['countries', 'rivers', 'borders', 'villages'].map((id) => ids.indexOf(id));
    expect(order.every((i) => i > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it('loads every layer from the static data folder', () => {
    expect(Object.values(style.sources).map((s) => (s as { data: string }).data).sort()).toEqual(
      ['data/borders.geojson', 'data/countries.geojson', 'data/rivers.geojson', { type: 'FeatureCollection', features: [] }].sort() as never,
    );
  });
});

describe('youtubeEmbedUrl', () => {
  it('uses the privacy-enhanced player and autoplays', () => {
    expect(youtubeEmbedUrl('PHWyq2qqiYg')).toBe('https://www.youtube-nocookie.com/embed/PHWyq2qqiYg?autoplay=1&rel=0');
  });
});
