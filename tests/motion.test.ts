import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COMPACT_QUERY, SIDE_SHEET_QUERY } from '../src/lib/layout';

const css = readFileSync('src/style.css', 'utf8');
/** Body of the first block that opens with `head {`, braces balanced. */
const block = (head: string, source = css) => {
  const start = source.indexOf(`${head} {`);
  if (start < 0) throw new Error(`no "${head}" block in style.css`);
  let depth = 0;
  for (let i = source.indexOf('{', start); i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}' && --depth === 0) return source.slice(source.indexOf('{', start) + 1, i);
  }
  throw new Error(`unclosed "${head}" block`);
};
const compactCss = block(`@media ${COMPACT_QUERY}`);
const reducedCss = block('@media (prefers-reduced-motion: reduce)');
const ARRIVE = 'cubic-bezier(0.16, 1, 0.3, 1)';

describe('motion in style.css', () => {
  it('the village panel slides in from the right edge it is docked to', () => {
    expect(block('#panel:not([hidden])')).toContain(`animation: panel-arrive 320ms ${ARRIVE};`);
    expect(block('@keyframes panel-arrive')).toMatch(/from \{[^}]*translateX\(/);
  });
  it('on small screens the sheet rises from the bottom instead', () => {
    expect(block('#panel:not([hidden])', compactCss)).toContain('animation-name: panel-rise;');
    expect(block('@keyframes panel-rise')).toMatch(/from \{[^}]*translateY\(/);
  });
  it('a landscape phone docks the panel right again, so it slides from the right', () => {
    expect(block('#panel:not([hidden])', block(`@media ${SIDE_SHEET_QUERY}`))).toContain(
      'animation-name: panel-arrive;',
    );
  });
  it('the notice that filters were cleared fades in where it appears', () => {
    expect(block('.notice:not([hidden])')).toContain(`animation: notice-in 200ms ${ARRIVE};`);
  });
  it('reduced motion keeps the panel and notice arriving, but only as a fade', () => {
    expect(reducedCss).toMatch(/#panel:not\(\[hidden\]\),\s*\.notice:not\(\[hidden\]\) \{\s*animation-name: fade-in;/);
    expect(block('@keyframes fade-in')).not.toContain('transform');
  });
});
