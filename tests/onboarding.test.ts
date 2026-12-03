import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { shouldShowTour, TOUR_STEPS } from '../src/lib/onboarding';
import { LANGS, STRINGS } from '../src/lib/i18n';

describe('shouldShowTour', () => {
  it('shows the tour on a first visit', () => {
    expect(shouldShowTour(null, '')).toBe(true);
  });

  it('does not show it again once it was finished or skipped', () => {
    expect(shouldShowTour('done', '')).toBe(false);
  });

  it('does not cover a shared link that opens a village: the reader came for that village', () => {
    expect(shouldShowTour(null, '?v=szek')).toBe(false);
    expect(shouldShowTour(null, '?lang=en&sound=1')).toBe(true);
    // An empty village opens nothing, so the reader still gets the tour.
    expect(shouldShowTour(null, '?v=')).toBe(true);
  });
});

describe('TOUR_STEPS', () => {
  it('keeps the tour short', () => {
    expect(TOUR_STEPS.length).toBeGreaterThanOrEqual(2);
    expect(TOUR_STEPS.length).toBeLessThanOrEqual(4);
  });

  it('has every step in every language, each a sentence or two', () => {
    for (const lang of LANGS)
      for (const { title, body } of TOUR_STEPS) {
        expect(STRINGS[lang][title]).toBeTruthy();
        expect(STRINGS[lang][body].length).toBeLessThan(220);
      }
  });

  it('is in the page as a modal dialog with Skip, Back and Next, and a button to see it again', () => {
    const html = readFileSync('index.html', 'utf8');
    expect(html).toMatch(/<div[^>]*id="tour"[^>]*role="dialog"/);
    expect(html).toMatch(/id="tour"[^>]*aria-modal="true"/);
    for (const id of ['tour-skip', 'tour-back', 'tour-next', 'tour-open']) expect(html).toContain(`id="${id}"`);
  });
});
