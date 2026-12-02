// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { createRegionView } from '../src/region-view';

describe('createRegionView', () => {
  let why: string[];
  const html = `<div id="region-view" role="group">
    <button type="button" data-subs="main" aria-pressed="true"></button>
    <button type="button" data-subs="all" aria-pressed="false"></button></div>`;
  const view = () => createRegionView(document.getElementById('region-view')!, (w) => why.push(w));
  const pressed = () => [...document.querySelectorAll('button')].map((b) => b.getAttribute('aria-pressed'));
  beforeEach(() => {
    document.body.innerHTML = html;
    why = [];
  });

  it('starts on the main dialects, and switches to all sub-dialects and back', () => {
    const v = view();
    expect(v.allSubs).toBe(false);
    document.querySelector<HTMLButtonElement>('[data-subs="all"]')!.click();
    expect(v.allSubs).toBe(true);
    expect(pressed()).toEqual(['false', 'true']);
    expect(why).toEqual(['switch']);
    document.querySelector<HTMLButtonElement>('[data-subs="all"]')!.click();
    expect(why).toEqual(['switch']);
    document.querySelector<HTMLButtonElement>('[data-subs="main"]')!.click();
    expect(v.allSubs).toBe(false);
    expect(why).toEqual(['switch', 'switch']);
  });

  it('can be set from a shared address without reporting a change', () => {
    const v = view();
    v.setAll(true);
    expect(pressed()).toEqual(['false', 'true']);
    expect(why).toEqual([]);
  });

  it('remembers the main dialect under the pointer, reporting only a change', () => {
    const v = view();
    v.hover('east');
    v.hover('east');
    expect(v.hovered).toBe('east');
    v.hover(null);
    expect(v.hovered).toBeNull();
    expect(why).toEqual(['hover', 'hover']);
  });

  it('reads the main dialect from a region feature: its group for a sub-region, else its own id', () => {
    const v = view();
    v.hoverRegion({ properties: { group: 'east', dialect: 'mezoseg' } });
    expect(v.hovered).toBe('east');
    v.hoverRegion({ properties: { dialect: 'west' } });
    expect(v.hovered).toBe('west');
    v.hoverRegion(undefined);
    expect(v.hovered).toBeNull();
  });
});
