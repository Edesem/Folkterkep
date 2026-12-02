// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { wireSidebarToggle } from '../src/sidebar-toggle';

describe('wireSidebarToggle', () => {
  let changes: number;
  const $ = (id: string) => document.getElementById(id)!;
  beforeEach(() => {
    document.body.innerHTML = '<aside id="sidebar"><button id="sidebar-toggle" aria-expanded="true"></button></aside>';
    changes = 0;
  });

  it('folds and unfolds the filters, and reports each change so map labels can follow', () => {
    wireSidebarToggle($('sidebar-toggle'), $('sidebar'), false, () => changes++);
    $('sidebar-toggle').click();
    expect($('sidebar-toggle').getAttribute('aria-expanded')).toBe('false');
    expect($('sidebar').classList.contains('collapsed')).toBe(true);
    $('sidebar-toggle').click();
    expect($('sidebar').classList.contains('collapsed')).toBe(false);
    expect(changes).toBe(2);
  });

  it('starts folded on a phone', () => {
    wireSidebarToggle($('sidebar-toggle'), $('sidebar'), true, () => changes++);
    expect($('sidebar').classList.contains('collapsed')).toBe(true);
    expect($('sidebar-toggle').getAttribute('aria-expanded')).toBe('false');
  });
});
