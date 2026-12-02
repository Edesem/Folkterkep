import { describe, expect, it } from 'vitest';
import { DIALECT_GROUPS } from '../src/lib/dialects';
import {
  DEFAULT_THEME,
  detectTheme,
  getPalette,
  isThemeId,
  PALETTES,
  setTheme,
  THEME_IDS,
  type Palette,
} from '../src/lib/themes';
import { SHADES_PER_GROUP } from '../src/lib/style';
import { contrast, over, rgb } from './helpers/color';

const palettes = THEME_IDS.map((id) => [id, PALETTES[id]] as const);

describe('theme ids', () => {
  it('offer the two directions', () => {
    expect([...THEME_IDS].sort()).toEqual(['archive', 'kekfesto']);
    expect(PALETTES.archive.id).toBe('archive');
  });
  it('recognise only known ids', () => {
    expect(isThemeId('kekfesto')).toBe(true);
    expect(isThemeId('neon')).toBe(false);
    expect(isThemeId(null)).toBe(false);
  });
  it('prefer the URL, then the saved choice, then the default', () => {
    expect(detectTheme('kekfesto', 'archive')).toBe('kekfesto');
    expect(detectTheme(null, 'kekfesto')).toBe('kekfesto');
    expect(isThemeId('classic')).toBe(false);
    expect(detectTheme('nonsense', 'archive')).toBe('archive');
    expect(detectTheme(null, null)).toBe(DEFAULT_THEME);
  });
  it('switch the active palette', () => {
    setTheme('kekfesto');
    expect(getPalette().id).toBe('kekfesto');
    setTheme(DEFAULT_THEME);
    expect(getPalette().id).toBe(DEFAULT_THEME);
  });
});

describe.each(palettes)('%s palette', (_id, p: Palette) => {
  const colors = p.shades.flat();
  it('gives each main dialect its own set of distinct shades', () => {
    expect(p.shades).toHaveLength(DIALECT_GROUPS.length);
    for (const s of p.shades) expect(s).toHaveLength(SHADES_PER_GROUP);
    expect(new Set(colors).size).toBe(DIALECT_GROUPS.length * SHADES_PER_GROUP);
  });
  it('keeps the three main dialects apart by hue at a glance (their middle shades are far apart)', () => {
    const mids = p.shades.map((s) => rgb(s[1]));
    for (let i = 0; i < mids.length; i++)
      for (let j = i + 1; j < mids.length; j++) {
        const d = Math.hypot(...mids[i].map((v, k) => v - mids[j][k]));
        expect(d).toBeGreaterThan(70);
      }
  });
  it('gives the 1914 border a colour no dialect region uses', () => {
    expect(colors).not.toContain(p.historic);
    expect(p.historic).not.toBe(p.border);
  });
  it('has one pattern kind per shade and one pattern ink per main dialect', () => {
    expect(p.patternKinds).toHaveLength(SHADES_PER_GROUP);
    expect(p.patternInks).toHaveLength(DIALECT_GROUPS.length);
  });

  describe('village dots', () => {
    const land = rgb(p.land);
    const washes = colors.map((c) => over(rgb(c), p.fillOpacity[0], land));
    const inside = [land, ...washes];
    const outside = inside.map((c) => over(rgb(p.outsideDim.color), p.outsideDim.opacity, c));
    const backgrounds = [...inside, ...outside, rgb(p.lake), rgb(p.river)];
    const standout = (bg: number[]) => Math.max(contrast(rgb(p.village), bg), contrast(rgb(p.villageStroke), bg));

    it('stand out (by fill or by ring) on land, region washes, outside the kingdom, lakes and rivers', () => {
      for (const bg of backgrounds) expect(standout(bg)).toBeGreaterThanOrEqual(3);
    });
    it('are told apart from the 1914 border', () => {
      expect(standout(rgb(p.historic))).toBeGreaterThanOrEqual(3);
      expect(p.village.toLowerCase()).not.toBe(p.historic.toLowerCase());
    });
    it('have a fill that stands out from their ring', () => {
      expect(contrast(rgb(p.village), rgb(p.villageStroke))).toBeGreaterThanOrEqual(2.5);
    });
    it('show the selected village in a colour of its own, with a ring that stands out from it', () => {
      expect(p.villageActive.toLowerCase()).not.toBe(p.village.toLowerCase());
      expect(contrast(rgb(p.villageActive), rgb(p.villageActiveStroke))).toBeGreaterThanOrEqual(3);
    });
  });
});

describe('the new directions', () => {
  it('Archive is a light, paper ground and Kékfestő a deep indigo one', () => {
    expect(contrast(rgb(PALETTES.archive.land), [255, 255, 255])).toBeLessThan(1.4);
    expect(contrast(rgb(PALETTES.kekfesto.land), [0, 0, 0])).toBeLessThan(2);
    const [r, g, b] = rgb(PALETTES.kekfesto.land);
    expect(b).toBeGreaterThan(r + 30);
    expect(b).toBeGreaterThan(g + 20);
  });
  it('avoid the flag colours for the 1914 border and the villages', () => {
    const isFlagRedOrGreen = ([r, g, b]: number[]) => (r > 170 && g < 70 && b < 70) || (g > 130 && r < 80 && b < 90);
    for (const id of ['archive', 'kekfesto'] as const) {
      const p = PALETTES[id];
      for (const c of [p.historic, p.village, p.villageActive, ...p.shades.flat()])
        expect(isFlagRedOrGreen(rgb(c)), `${id} ${c}`).toBe(false);
    }
  });
});

describe('Kékfestő keeps its motifs quiet', () => {
  const k = PALETTES.kekfesto;
  it('draws the motifs faint and small', () => {
    expect(k.patternOpacity).toBeLessThanOrEqual(0.5);
    expect(k.motifScale).toBeLessThanOrEqual(1.3);
  });
  it('fades the motifs in only once zoomed in, so small regions are not full of cut-off tiles', () => {
    expect(k.patternFade[0]).toBeGreaterThanOrEqual(6);
    expect(k.patternFade[1]).toBeGreaterThan(k.patternFade[0]);
  });
  it('keeps the washes light enough that labels stay readable', () => {
    expect(k.fillOpacity[0]).toBeLessThanOrEqual(0.38);
  });
});
describe('every palette gives a pattern fade-in', () => {
  it.each(THEME_IDS)('%s has an increasing zoom range', (id) => {
    const [a, b] = PALETTES[id].patternFade;
    expect(b).toBeGreaterThan(a);
  });
});
