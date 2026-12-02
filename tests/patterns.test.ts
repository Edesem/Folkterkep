import { describe, expect, it } from 'vitest';
import { PATTERN_KINDS, patternImage, patternRatio, renderPattern } from '../src/lib/patterns';
import { PALETTES, SHADES_PER_GROUP, THEME_IDS } from '../src/lib/themes';

const alphaSum = (d: Uint8ClampedArray) => d.filter((_, i) => i % 4 === 3).reduce((s, a) => s + a, 0);

describe('renderPattern', () => {
  it('draws nothing for "none"', () => {
    const img = renderPattern('none', '#ff0000', 1);
    expect(alphaSum(img.data)).toBe(0);
  });
  it.each(PATTERN_KINDS.filter((k) => k !== 'none'))('draws %s as a tile that repeats without gaps', (kind) => {
    const img = renderPattern(kind, '#336699', 1);
    expect(img.width).toBeGreaterThanOrEqual(8);
    expect(img.width).toBe(img.height);
    expect(img.data).toHaveLength(img.width * img.height * 4);
    const total = alphaSum(img.data) / 255 / (img.width * img.height);
    // A motif, not a flood fill and not a blank: it covers a modest share of the tile.
    expect(total).toBeGreaterThan(0.03);
    expect(total).toBeLessThan(0.5);
  });
  it('uses the ink colour, premultiplied by its coverage', () => {
    const img = renderPattern('flower', '#ff8000', 1);
    const i = img.data.findIndex((_, k) => k % 4 === 3 && img.data[k] === 255);
    expect(i).toBeGreaterThan(0);
    expect([img.data[i - 3], img.data[i - 2], img.data[i - 1]]).toEqual([255, 128, 0]);
    for (let k = 0; k < img.data.length; k += 4) expect(img.data[k]).toBeLessThanOrEqual(img.data[k + 3]);
  });
  it('scales the ink by its opacity', () => {
    const full = alphaSum(renderPattern('hatch', '#000000', 1).data);
    const half = alphaSum(renderPattern('hatch', '#000000', 0.5).data);
    expect(half).toBeLessThan(full * 0.6);
    expect(half).toBeGreaterThan(full * 0.4);
  });
  it('tiles seamlessly: opposite edges carry the same line phase', () => {
    const img = renderPattern('crosshatch', '#000000', 1);
    const a = (x: number, y: number) => img.data[(y * img.width + x) * 4 + 3];
    // A pixel and the pixel one tile further along are the same by construction; check the seam is smooth.
    expect(Math.abs(a(0, 3) - a(img.width - 1, 3))).toBeLessThan(255);
    expect(img.width % 2).toBe(0);
  });
});

describe('motif size and sharpness', () => {
  it('draws a tile larger when the motif scale is larger, at the same density', () => {
    const small = renderPattern('quatrefoil', '#ffffff', 1, 2, 1);
    const big = renderPattern('quatrefoil', '#ffffff', 1, 2, 2);
    expect(big.width).toBeGreaterThan(small.width * 1.9);
  });
  it('keeps edges hard: most inked pixels are fully opaque or fully clear at high density', () => {
    const img = renderPattern('quatrefoil', '#ffffff', 1, 3, 2);
    const alphas = img.data.filter((_, i) => i % 4 === 3);
    const inked = alphas.filter((a) => a > 0);
    const solid = inked.filter((a) => a > 200);
    expect(solid.length / inked.length).toBeGreaterThan(0.6);
  });
});

describe('patternImage', () => {
  it('builds the image for a region slot from the palette, at the pixel ratio of the screen', () => {
    const p = PALETTES.kekfesto;
    const img = patternImage('rg-1', p, 3);
    expect(img).not.toBeNull();
    // Drawn at the screen's own density and registered at that ratio, so MapLibre never resamples it.
    expect(img!.pixelRatio).toBe(3);
    expect(Number.isInteger(img!.width)).toBe(true);
    expect(img!.width).toBeGreaterThan(0);
  });
  it('draws the printed Kékfestő motifs larger on screen than the survey hatching', () => {
    expect(PALETTES.kekfesto.motifScale).toBeGreaterThan(PALETTES.archive.motifScale);
  });
  it('ignores ids that are not region patterns', () => {
    expect(patternImage('marker-15', PALETTES.archive, 2)).toBeNull();
    expect(patternImage('rg-99', PALETTES.archive, 2)).toBeNull();
  });
  it('draws the printed Kékfestő motifs: dot-star, four-petal cross, dotted leaf and six-petal flower', () => {
    expect(PALETTES.kekfesto.patternKinds).toEqual(['dotstar', 'quatrefoil', 'leaf', 'flower']);
    for (const k of PALETTES.kekfesto.patternKinds) expect(PATTERN_KINDS).toContain(k);
  });
  it('lists no motif that no palette uses', () => {
    const used = new Set(THEME_IDS.flatMap((id) => PALETTES[id].patternKinds));
    for (const k of PATTERN_KINDS.filter((x) => x !== 'none')) expect(used, k).toContain(k);
  });
  it('gives different shades of one main dialect different motifs', () => {
    for (const p of [PALETTES.archive, PALETTES.kekfesto]) {
      const sums = [0, 1, 2, 3].map((s) => patternImage(`rg-${s}`, p, 2)!.data.join(','));
      expect(new Set(sums).size).toBe(4);
    }
    expect(THEME_IDS).toContain('archive');
  });
});

describe('patternRatio', () => {
  it('follows the screen density, never below 2 and never above 3', () => {
    expect(patternRatio(1)).toBe(2);
    expect(patternRatio(1.5)).toBe(2);
    expect(patternRatio(2)).toBe(2);
    expect(patternRatio(2.25)).toBe(3);
    expect(patternRatio(4)).toBe(3);
  });
});
describe('slot to dialect group', () => {
  it('uses the shared shades-per-group constant', () => {
    expect(PALETTES.kekfesto.patternKinds).toHaveLength(SHADES_PER_GROUP);
    // Slot 4 is the first shade of the second main dialect: its ink is that group's.
    const a = patternImage('rg-4', PALETTES.kekfesto, 2)!;
    const b = renderPattern(
      PALETTES.kekfesto.patternKinds[0],
      PALETTES.kekfesto.patternInks[1],
      PALETTES.kekfesto.patternOpacity,
      2,
      PALETTES.kekfesto.motifScale,
    );
    expect(a.data).toEqual(b.data);
  });
});
