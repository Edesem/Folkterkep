// @vitest-environment happy-dom
import { beforeEach, describe, it, expect } from 'vitest';
import { hideBrokenImages, hideNotice, showLoaded, showLoadError, showNotice } from '../src/page-status';
import { setLang } from '../src/lib/i18n';

const PAGE = `<p id="status" class="status" data-i18n="loading">Loading villages…</p>
<button id="reload" type="button" hidden></button>
<p id="notice" role="status" hidden><span id="notice-text"></span><button id="undo" type="button"></button></p>`;

describe('page status', () => {
  beforeEach(() => {
    setLang('en');
    document.body.innerHTML = PAGE;
  });
  const status = () => document.getElementById('status')!;

  it('hides the loading message once the data is in', () => {
    showLoaded();
    expect(status().hidden).toBe(true);
  });

  it('turns the loading message into an error the language switch can translate, with a Reload button', () => {
    let reloads = 0;
    showLoadError(() => reloads++);
    expect(status().textContent).toMatch(/could not be loaded/);
    expect(status().dataset.i18n).toBe('loadError');
    expect(status().classList.contains('error')).toBe(true);
    expect(status().getAttribute('role')).toBe('alert');
    const reload = document.getElementById('reload')!;
    expect(reload.hidden).toBe(false);
    reload.click();
    expect(reloads).toBe(1);
  });
});

describe('hideBrokenImages', () => {
  it('hides an image that fails to load inside the given element, leaving others', () => {
    document.body.innerHTML = '<div id="list"><img id="a"><img id="b"></div><img id="outside">';
    hideBrokenImages(document.getElementById('list')!);
    document.getElementById('a')!.dispatchEvent(new Event('error'));
    document.getElementById('outside')!.dispatchEvent(new Event('error'));
    expect(['a', 'b', 'outside'].map((id) => (document.getElementById(id) as HTMLImageElement).hidden)).toEqual([
      true,
      false,
      false,
    ]);
  });
});

describe('showNotice', () => {
  beforeEach(() => {
    document.body.innerHTML = PAGE;
  });
  const notice = () => document.getElementById('notice')!;

  it('says what changed and undoes it once on Undo, then goes', () => {
    let undone = 0;
    showNotice('Filters cleared to show Szék.', () => undone++);
    expect(notice().hidden).toBe(false);
    expect(document.getElementById('notice-text')!.textContent).toBe('Filters cleared to show Szék.');
    document.getElementById('undo')!.click();
    document.getElementById('undo')!.click();
    expect(undone).toBe(1);
    expect(notice().hidden).toBe(true);
  });

  it('replaces an earlier notice, whose Undo no longer applies', () => {
    const calls: string[] = [];
    showNotice('first', () => calls.push('first'));
    showNotice('second', () => calls.push('second'));
    document.getElementById('undo')!.click();
    expect(calls).toEqual(['second']);
  });

  it('arrives again for each new notice, so a changed Undo is noticed', () => {
    showNotice('first', () => {});
    expect(notice().classList.contains('arriving')).toBe(true);
    notice().dispatchEvent(new Event('animationend'));
    expect(notice().classList.contains('arriving')).toBe(false);
    showNotice('second', () => {});
    expect(notice().classList.contains('arriving')).toBe(true);
    document.getElementById('undo')!.dispatchEvent(new Event('animationend', { bubbles: true }));
    expect(notice().classList.contains('arriving')).toBe(true);
  });

  it('drops the arrival when hidden mid-fade', () => {
    showNotice('first', () => {});
    hideNotice();
    expect(notice().classList.contains('arriving')).toBe(false);
  });

  it('can be hidden without undoing', () => {
    let undone = 0;
    showNotice('x', () => undone++);
    hideNotice();
    expect(notice().hidden).toBe(true);
    document.getElementById('undo')!.click();
    expect(undone).toBe(0);
  });
});
