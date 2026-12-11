import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PALETTES } from '../src/lib/themes';
import { contrast, over, rgb } from './helpers/color';

const css = readFileSync('src/style.css', 'utf8');
/** Declarations of the rule(s) for `selector` in a stylesheet (selector lists allowed). */
const declarations = (selector: string, source = css) =>
  [...source.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(^|\n)([^{}@]+)\{([^}]*)\}/g)]
    .filter((m) => m[2].split(',').some((s) => s.trim() === selector))
    .map((m) => m[3])
    .join('\n');
const px = (decl: string, prop: string) => Number(new RegExp(`${prop}:\\s*([\\d.]+)px`).exec(decl)?.[1] ?? 0);

describe('tap targets', () => {
  it.each(['.seg button', '.legend-row.toggle', '.dialect', '.source'])(
    '%s is at least 24px high (WCAG 2.5.8)',
    (sel) => {
      expect(px(declarations(sel), 'min-height')).toBeGreaterThanOrEqual(24);
    },
  );
  it('are larger again on touch screens', () => {
    const touch = css.slice(css.indexOf('@media (pointer: coarse)'));
    expect(touch.length).toBeGreaterThan(0);
    for (const sel of ['.seg button', '.dialect', '.legend-row.toggle', '.icon-btn', '#search', '.layers summary'])
      expect(px(declarations(sel, touch), 'min-height'), sel).toBeGreaterThanOrEqual(44);
  });
  it('keeps small text at 12px or more', () => {
    for (const sel of ['.source', '.stats', '.dance-body p', '.dialect-count'])
      expect(px(declarations(sel), 'font-size'), sel).toBeGreaterThanOrEqual(12);
    expect(px(declarations('.maplibregl-ctrl-attrib'), 'font-size')).toBeGreaterThanOrEqual(12);
  });
});

describe('the open film dialog', () => {
  const archive = readFileSync('src/themes/archive.css', 'utf8');
  const kekfesto = readFileSync('src/themes/kekfesto.css', 'utf8');
  it.each([
    ['archive', archive],
    ['kekfesto', kekfesto],
  ])('centres the film and its record card against each other (%s)', (id, source) => {
    expect(declarations(`html[data-theme='${id}'] .player-frame`, source)).toContain('align-items: center');
  });
  it('does not push the film frame wider than its column (no layout border on it)', () => {
    expect(declarations("html[data-theme='archive'] .ratio", archive)).not.toMatch(/(^|\s)border:/);
  });
  it('has no punched hole on the Archive record card', () => {
    expect(archive).not.toContain('.record-card::after');
    expect(archive).not.toMatch(/punched hole/i);
  });
});

describe('the record card beside the film', () => {
  it('is not given a margin by an ID rule that the themes cannot override', () => {
    expect(declarations('#player-caption')).not.toMatch(/margin/);
  });
  it.each(['archive', 'kekfesto'])('keeps a clear gap from the film in %s', (id) => {
    const source = readFileSync(`src/themes/${id}.css`, 'utf8');
    const wide = declarations(`html[data-theme='${id}'] .record-card`, source.slice(0, source.indexOf('@media')));
    expect(px(wide.replace(/margin:\s*0 0 0 /, 'margin-left: '), 'margin-left')).toBeGreaterThanOrEqual(28);
  });
});

describe('the dialog padding is the same on both sides', () => {
  const sources = {
    archive: readFileSync('src/themes/archive.css', 'utf8'),
    kekfesto: readFileSync('src/themes/kekfesto.css', 'utf8'),
  };
  /** The outermost ring drawn round the film, as its box-shadow spread (px). */
  const ring = (decl: string) => Math.max(...[...decl.matchAll(/0 0 0 (\d+)px/g)].map((m) => Number(m[1])));
  it.each(['archive', 'kekfesto'] as const)('%s: the film frame is drawn exactly to the padding edge', (id) => {
    const src = sources[id];
    const wide = src.slice(0, src.indexOf('@media'));
    const film = declarations(`html[data-theme='${id}'] .ratio`, wide);
    expect(px(film, 'margin')).toBe(ring(film));
  });
  it.each(['archive', 'kekfesto'] as const)('%s: one padding value for all four sides, at least 24px', (id) => {
    const src = sources[id];
    const frame = declarations(`html[data-theme='${id}'] .player-frame`, src.slice(0, src.indexOf('@media')));
    expect(frame).toMatch(/(^|\s)padding: \d+px;/);
    expect(px(frame, 'padding')).toBeGreaterThanOrEqual(24);
  });
  it('archive: the compact film frame keeps the same rule', () => {
    const src = sources.archive;
    const film = declarations("html[data-theme='archive'] .ratio", src.slice(src.indexOf('@media')));
    expect(px(film, 'margin')).toBe(ring(film));
  });
});

describe('film-to-card gap matches the dialog edge gap', () => {
  it.each(['archive', 'kekfesto'])('%s: card margin equals the dialog padding', (id) => {
    const src = readFileSync(`src/themes/${id}.css`, 'utf8');
    const wide = src.slice(0, src.indexOf('@media'));
    const frame = declarations(`html[data-theme='${id}'] .player-frame`, wide);
    const card = declarations(`html[data-theme='${id}'] .record-card`, wide);
    expect(px(card.replace(/margin:\s*0 0 0 /, 'margin-left: '), 'margin-left')).toBe(px(frame, 'padding'));
  });
});

describe.each(['archive', 'kekfesto'] as const)('%s map labels', (id) => {
  const css = readFileSync(`src/themes/${id}.css`, 'utf8');
  const label = declarations(`html[data-theme='${id}'] .region-label`, css);
  const plate = /background:\s*rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)/.exec(label);
  const hexColor = /(?:^|[\s;])color:\s*#([0-9a-f]{3}|[0-9a-f]{6})\b/i.exec(label)![1];
  const text = rgb(`#${hexColor.length === 3 ? [...hexColor].map((c) => c + c).join('') : hexColor}`);
  it('sit on a solid plate, so the busy fills behind them do not matter', () => {
    expect(plate).not.toBeNull();
    expect(Number(plate![4])).toBeGreaterThanOrEqual(0.7);
  });
  it('are readable (7:1) on the plate over the brightest and the darkest region wash', () => {
    const p = PALETTES[id];
    const land = rgb(p.land);
    const washes = p.shades.flat().map((c) => over(rgb(c), p.fillOpacity[0], land));
    const sum = (c: number[]) => c[0] + c[1] + c[2];
    const sorted = [...washes].sort((a, b) => sum(b) - sum(a));
    const plateRgb = [Number(plate![1]), Number(plate![2]), Number(plate![3])];
    for (const under of [sorted[0], sorted[sorted.length - 1]])
      expect(contrast(text, over(plateRgb, Number(plate![4]), under))).toBeGreaterThanOrEqual(7);
  });
  it('outline city and river names in the ground colour so they hold up on the fills', () => {
    expect(declarations(`html[data-theme='${id}'] .city-name`, css)).toMatch(/-webkit-text-stroke/);
    expect(declarations(`html[data-theme='${id}'] .river-label`, css)).toMatch(/-webkit-text-stroke/);
  });
});

describe('narrow phones', () => {
  it('Kékfestő shrinks the lede at 380px and below, so the title card stays within compactCardHeight', () => {
    const css = readFileSync('src/themes/kekfesto.css', 'utf8');
    const narrow = css.slice(css.indexOf('@media (max-width: 380px)'));
    expect(narrow.length).toBeGreaterThan(0);
    expect(px(declarations("html[data-theme='kekfesto'] .lede", narrow), 'font-size')).toBeLessThanOrEqual(12.5);
  });
});

describe('custom properties', () => {
  const files = ['src/style.css', 'src/themes/archive.css', 'src/themes/kekfesto.css'];
  const all = files.map((f) => readFileSync(f, 'utf8')).join('\n');
  // Set from script, not read in CSS: --swatch and --regions-key are written by src/main.ts and read here.
  it.each(files)('%s defines no custom property that nothing reads', (file) => {
    const defined = new Set([...readFileSync(file, 'utf8').matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));
    for (const name of defined) {
      const uses = [...all.matchAll(new RegExp(`${name}(?![\\w-])`, 'g'))].length;
      expect(uses, name).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('small print stays readable', () => {
  const sheets = ['src/style.css', 'src/themes/archive.css', 'src/themes/kekfesto.css'].map((f) =>
    readFileSync(f, 'utf8'),
  );
  /** Every font size set in rules whose selector ends with `selector`, across the base and theme sheets. */
  const sizes = (selector: string) =>
    sheets.flatMap((source) =>
      [...source.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}@]+)\{([^}]*)\}/g)]
        .filter((m) => m[1].split(',').some((s) => s.trim().endsWith(selector)))
        .flatMap((m) => [...m[2].matchAll(/font(?:-size)?:[^;]*?(\d+(?:\.\d+)?)px/g)].map((x) => Number(x[1]))),
    );

  it('sets the map attribution at 12px or more in every look', () => {
    const found = sizes('.maplibregl-ctrl-attrib');
    expect(found.length).toBeGreaterThan(0);
    for (const px of found) expect(px).toBeGreaterThanOrEqual(12);
  });

  it('wraps the credit so its last line is not a lone word', () => {
    expect(declarations('.credit')).toContain('text-wrap: pretty;');
  });
});

describe('search results', () => {
  it('overlay the filters only while they are open, and stay in the flow when the card is collapsed', () => {
    // #sidebar clips its content: over a collapsed card (a phone) an overlaid list would be cut off.
    expect(declarations('.search-results')).not.toContain('position: absolute;');
    expect(declarations('#sidebar:not(.collapsed) .search-results')).toContain('position: absolute;');
  });
});

describe('the sticky village header in the panel', () => {
  it('stacks above the dance thumbnails that scroll under it', () => {
    expect(Number(/z-index:\s*(\d+)/.exec(declarations('.panel-head'))?.[1])).toBeGreaterThan(0);
  });
  it('is not out-stacked by the Archive film-strip sprockets and play button', () => {
    const archive = readFileSync('src/themes/archive.css', 'utf8');
    expect(declarations("html[data-theme='archive'] .video", archive)).toContain('isolation: isolate');
  });
  it('stays below the close button, which sits outside the scrolling body', () => {
    expect(declarations('#panel-body')).toContain('isolation: isolate');
  });
});

describe('typography', () => {
  const archive = readFileSync('src/themes/archive.css', 'utf8');
  const kekfesto = readFileSync('src/themes/kekfesto.css', 'utf8');
  const all = [css, archive, kekfesto].join('\n');
  it('sets small text at 12px or more: the legend note and the present-day city names', () => {
    for (const sel of ['.legend-note', '.city-local']) {
      const d = declarations(sel);
      const size = px(d, 'font-size') || Number(/font:[^;]*?([\d.]+)px/.exec(d)?.[1] ?? 0);
      expect(size, sel).toBeGreaterThanOrEqual(12);
    }
  });
  it('sets Kékfestő record values in the sans with lining, tabular figures, so 1 and 0 are not read as I and O', () => {
    const dd = declarations("html[data-theme='kekfesto'] dl.record dd", kekfesto);
    expect(dd).toContain('var(--sans)');
    expect(dd).toContain('font-variant-numeric: lining-nums tabular-nums');
  });
  it('keeps the typewriter face for catalogue data, not for village names', () => {
    for (const sel of ['.result-name', '.result-place', '.village-label'])
      expect(declarations(`html[data-theme='archive'] ${sel}`, archive), sel).not.toContain('var(--typed)');
  });
  it('gives section headings small caps rather than tracked capitals', () => {
    for (const sel of ['.sound-filter h2', '.filter-head h2', '.layers h2', '.theme-choice h2']) {
      expect(all).not.toMatch(new RegExp(`${sel.replace('.', '\\.')}[^{]*\\{[^}]*text-transform: uppercase`));
    }
    expect(declarations('.layers h2')).toContain('font-variant-caps: all-small-caps');
  });
});

describe('the base stylesheet', () => {
  const archive = readFileSync('src/themes/archive.css', 'utf8');
  const root = declarations(':root');
  it('is the Archive look, so the page is right before or without a theme attribute', () => {
    for (const token of ['--bg: #d3cfba;', '--card: #f3ebd3;', '--text: #2a1f16;', "--typed: 'Courier Prime'"])
      expect(root).toContain(token);
    expect(root).toContain('color-scheme: light;');
    expect(archive).not.toMatch(/html\[data-theme='archive'\] \{[^}]*--bg:/);
  });
  it('has none of the old dark starter look: no Inter or Fraunces, no glass blur', () => {
    expect(css).not.toMatch(/Inter|Fraunces/);
    expect(css).not.toContain('backdrop-filter');
    expect(archive).not.toContain('backdrop-filter');
  });
});

describe('on a phone', () => {
  const compact = css.slice(css.indexOf('@media (max-width: 960px) {'));
  it('drops the intro paragraph, and the tagline while a village is open, so the map keeps its room', () => {
    expect(declarations('.lede', compact)).toContain('display: none;');
    expect(compact).toMatch(/body:has\(#panel:not\(\[hidden\]\)\) \.tagline \{[^}]*display: none;/);
  });
  it('names the main dialects on the map by their first word only', () => {
    expect(declarations('.region-name-rest', compact)).toContain('display: none;');
  });
  it('plays the film as a full-screen sheet with Close in its top bar and the details folded', () => {
    for (const theme of ['archive', 'kekfesto']) {
      const sheet = readFileSync(`src/themes/${theme}.css`, 'utf8');
      const phone = sheet.slice(sheet.indexOf('@media (max-width: 960px) {'));
      const sel = (s: string) => declarations(`html[data-theme='${theme}'] ${s}`, phone);
      expect(sel('.player'), theme).toContain('padding: 0;');
      expect(sel('.player-frame'), theme).toContain('height: 100dvh;');
      expect(sel('.player-frame .close'), theme).toContain('position: absolute;');
      expect(sel('.player-frame .close'), theme).not.toContain('position: fixed;');
    }
    expect(compact).toMatch(/#player-details\[aria-expanded='false'\]\) #player-caption dl\.record/);
    expect(declarations('#player-details')).toContain('display: none;');
  });
});

describe('the record card and notes', () => {
  const archive = readFileSync('src/themes/archive.css', 'utf8');
  const kekfesto = readFileSync('src/themes/kekfesto.css', 'utf8');
  it('sets the record values in the text face, the typewriter face only for figures', () => {
    expect(declarations("html[data-theme='archive'] dl.record dd", archive)).not.toContain('var(--typed)');
    expect(declarations("html[data-theme='archive'] dl.record dd.record-num", archive)).toContain('var(--typed)');
  });
  it('draws the ruled lines on whole pixels, so every rule shows in the same colour', () => {
    const dd = declarations("html[data-theme='archive'] dl.record dd", archive);
    expect(dd).toMatch(/font: 400 15px\/20px /);
    expect(dd).not.toMatch(/\d\.\dpx/);
  });
  it('keeps the explanatory notes at 4.5:1 or more against the cards', () => {
    const token = (src: string, name: string) => new RegExp(`${name}: (#[0-9a-f]{6})`).exec(src)![1];
    const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const lum = (c: number[]) =>
      c
        .map((v) => v / 255)
        .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
        .reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
    const ratio = (a: string, b: string) => {
      const [x, y] = [lum(hex(a)), lum(hex(b))].sort((m, n) => n - m);
      return (x + 0.05) / (y + 0.05);
    };
    expect(ratio(token(css, '--muted'), token(css, '--card-solid'))).toBeGreaterThanOrEqual(4.5);
    expect(ratio(token(kekfesto, '--muted'), token(kekfesto, '--card-solid'))).toBeGreaterThanOrEqual(4.5);
    for (const sel of ['.legend-note', '.dialect-note', '.dialect-hint'])
      expect(declarations(sel), sel).toContain('color: var(--muted);');
  });
});

describe('the no-sound badge', () => {
  it.each(['archive', 'kekfesto'])('is restyled by the %s theme, so it never looks like a sound film', (theme) => {
    const source = readFileSync(`src/themes/${theme}.css`, 'utf8');
    const rule = declarations(`html[data-theme='${theme}'] .sound-badge.silent`, source);
    expect(rule).toMatch(/color:/);
    expect(rule).toMatch(/border(-style)?:[^;]*dashed/);
  });
});
