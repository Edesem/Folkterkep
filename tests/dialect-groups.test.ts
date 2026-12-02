// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { wireGroupToggles } from '../src/dialect-groups';

describe('wireGroupToggles', () => {
  it('opens and closes the sub-region list of a main dialect, remembering which are open', () => {
    document.body.innerHTML = `<ul id="dialects"><li><button class="group-toggle" data-group="east" aria-expanded="false"><span>›</span></button>
      <ul id="subs-east" hidden></ul></li></ul>`;
    const expanded = new Set<string>();
    wireGroupToggles(document.getElementById('dialects')!, expanded);
    const btn = document.querySelector<HTMLButtonElement>('.group-toggle')!;
    btn.querySelector('span')!.click();
    expect(expanded.has('east')).toBe(true);
    expect(btn.getAttribute('aria-expanded')).toBe('true');
    expect(document.getElementById('subs-east')!.hidden).toBe(false);
    btn.click();
    expect(expanded.has('east')).toBe(false);
    expect(document.getElementById('subs-east')!.hidden).toBe(true);
  });
  it('ignores clicks elsewhere in the list', () => {
    document.body.innerHTML = '<ul id="dialects"><li><input type="checkbox"></li></ul>';
    const expanded = new Set<string>();
    wireGroupToggles(document.getElementById('dialects')!, expanded);
    document.querySelector<HTMLInputElement>('input')!.click();
    expect(expanded.size).toBe(0);
  });
});
