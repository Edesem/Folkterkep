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

import { readFileSync } from 'node:fs';
import { SHADES_PER_GROUP } from '../src/lib/style';
import { contrast, hue, hueGap, over, rgb } from './helpers/color';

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

  it("keeps every region colour off the village dots' hue, so a swatch is not read as a village", () => {
    // Only a coloured dot has a hue to clash with (Archive's dots are near-white).
    const [r, g, b] = rgb(p.village);
    if (Math.max(r, g, b) - Math.min(r, g, b) < 80) return;
    const dot = hue(rgb(p.village));
    for (const c of colors) expect(hueGap(hue(rgb(c)), dot)).toBeGreaterThan(25);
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

/** Opacity of a pattern at a zoom: the tile's own opacity times the layer's ramp (linear between stops). */
const effectiveOpacity = (p: Palette, zoom: number): number => {
  const r = p.patternRamp;
  let layer = r[r.length - 1][1];
  if (zoom <= r[0][0]) layer = r[0][1];
  else
    for (let i = 1; i < r.length; i++)
      if (zoom <= r[i][0]) {
        const [z0, o0] = r[i - 1];
        const [z1, o1] = r[i];
        layer = o0 + ((o1 - o0) * (zoom - z0)) / (z1 - z0);
        break;
      }
  return p.patternOpacity * layer;
};

describe.each(['archive', 'kekfesto'] as const)('%s keeps its patterns quiet', (id) => {
  const p = PALETTES[id];
  it('shows no pattern zoomed out, where regions are small and tiles would be cut off', () => {
    expect(p.patternRamp[0][1]).toBe(0);
    expect(p.patternRamp[0][0]).toBeGreaterThanOrEqual(5.5);
    expect(effectiveOpacity(p, 5.5)).toBe(0);
  });
  it('grows steadily more visible as you zoom in, but only a little', () => {
    const at = [7, 8, 9, 10, 11].map((z) => effectiveOpacity(p, z));
    for (let i = 1; i < at.length; i++) expect(at[i]).toBeGreaterThanOrEqual(at[i - 1]);
    expect(at[1]).toBeGreaterThanOrEqual(0.35);
    expect(at[1]).toBeLessThanOrEqual(0.55);
    expect(at[4]).toBeLessThanOrEqual(0.75);
    expect(at[4] / at[1]).toBeLessThanOrEqual(1.6);
  });
  it('has a ramp that starts at nothing, rises in zoom order and ends fully on', () => {
    const r = p.patternRamp;
    expect(r[r.length - 1][1]).toBe(1);
    for (let i = 1; i < r.length; i++) {
      expect(r[i][0]).toBeGreaterThan(r[i - 1][0]);
      expect(r[i][1]).toBeGreaterThanOrEqual(r[i - 1][1]);
    }
  });
  it('keeps the washes light enough that labels stay readable', () => {
    expect(p.fillOpacity[0]).toBeLessThanOrEqual(0.42);
  });
});
describe('Kékfestő motifs are small', () => {
  it('are drawn near their design size', () => {
    expect(PALETTES.kekfesto.motifScale).toBeLessThanOrEqual(1.3);
  });
});

describe('the pre-paint script in index.html', () => {
  const html = readFileSync('index.html', 'utf8');
  it('lists exactly the theme ids and the default theme of themes.ts', () => {
    const ids = /var ids = \[([^\]]*)\]/
      .exec(html)![1]
      .match(/'([^']+)'/g)!
      .map((x) => x.slice(1, -1));
    expect(ids).toEqual([...THEME_IDS]);
    expect(html).toContain(`: '${DEFAULT_THEME}';`);
    expect(html).toContain(`dataset.theme = '${DEFAULT_THEME}'`);
  });
  it('treats an empty ?theme= like a missing one, as initTheme does', () => {
    const ui = readFileSync('src/theme-ui.ts', 'utf8');
    expect(html).toContain("get('theme') || location.hash");
    expect(ui).toContain("get('theme') || location.hash");
  });
});

describe('Kékfestő dialect regions on the indigo ground', () => {
  const p = PALETTES.kekfesto;
  const land = rgb(p.land);
  it('use no hue close to the ground, so a region never melts into it', () => {
    for (const c of p.shades.flat()) expect(hueGap(hue(rgb(c)), hue(land)), c).toBeGreaterThanOrEqual(30);
  });
  it('are edged in inks of at least 3:1 against the ground, drawn wide enough to read', () => {
    for (const ink of p.patternInks) expect(contrast(rgb(ink), land), ink).toBeGreaterThanOrEqual(3);
    expect(p.outlineScale).toBeGreaterThanOrEqual(1.5);
  });
});
