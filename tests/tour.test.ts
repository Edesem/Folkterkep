// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { createTour } from '../src/tour';
import { setLang, t } from '../src/lib/i18n';
import { TOUR_STEPS } from '../src/lib/onboarding';

const PAGE = `<div id="map"></div><aside id="sidebar"><button id="tour-open" class="tour-open"></button><button id="tour-open-2" class="tour-open"></button></aside><aside id="panel"></aside>
<div id="tour" role="dialog" hidden><p id="tour-count"></p><h2 id="tour-title"></h2><p id="tour-body"></p>
<button id="tour-skip"></button><button id="tour-back"></button><button id="tour-next"></button></div>`;

describe('createTour', () => {
  const $ = (id: string) => document.getElementById(id)!;
  let saved: string | null;
  const storage = { get: () => saved, set: (v: string) => void (saved = v) };
  const setup = (search = '') => createTour({ storage, search });
  const press = (key: string) => $('tour').dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  beforeEach(() => {
    document.body.innerHTML = PAGE;
    saved = null;
    setLang('en');
  });

  it('opens by itself on a first visit, on the first step, with the page behind it inert', () => {
    setup();
    expect($('tour').hidden).toBe(false);
    expect($('tour-title').textContent).toBe(t(TOUR_STEPS[0].title));
    expect($('tour-body').textContent).toBe(t(TOUR_STEPS[0].body));
    expect($('tour-count').textContent).toBe(`1 of ${TOUR_STEPS.length}`);
    expect($('tour-back').hidden).toBe(true);
    expect($('tour-skip').hidden).toBe(false);
    expect(document.activeElement).toBe($('tour-next'));
    for (const id of ['map', 'sidebar', 'panel']) expect($(id).hasAttribute('inert')).toBe(true);
  });

  it('stays closed for someone who has seen it, or who follows a link to a village', () => {
    saved = 'done';
    setup();
    expect($('tour').hidden).toBe(true);
    saved = null;
    setup('?v=szek');
    expect($('tour').hidden).toBe(true);
  });

  it('steps forward and back, and the last step finishes the tour instead of offering Skip', () => {
    setup();
    $('tour-next').click();
    expect($('tour-title').textContent).toBe(t(TOUR_STEPS[1].title));
    expect($('tour-back').hidden).toBe(false);
    $('tour-back').click();
    expect($('tour-title').textContent).toBe(t(TOUR_STEPS[0].title));
    for (let i = 1; i < TOUR_STEPS.length; i++) $('tour-next').click();
    expect($('tour-next').textContent).toBe(t('tourDone'));
    expect($('tour-skip').hidden).toBe(true);
    $('tour-next').click();
    expect($('tour').hidden).toBe(true);
    expect(saved).toBe('done');
  });

  it('Skip closes it for good and gives the page back', () => {
    setup();
    $('tour-skip').click();
    expect($('tour').hidden).toBe(true);
    expect(saved).toBe('done');
    for (const id of ['map', 'sidebar', 'panel']) expect($(id).hasAttribute('inert')).toBe(false);
  });

  it('Escape skips it too, without also closing what is open behind it', () => {
    setup();
    let reachedPage = false;
    document.addEventListener('keydown', () => (reachedPage = true), { once: true });
    press('Escape');
    expect($('tour').hidden).toBe(true);
    expect(saved).toBe('done');
    expect(reachedPage).toBe(false);
  });

  it('after opening by itself, leaves focus on the search box', () => {
    document.body.insertAdjacentHTML('beforeend', '<input id="search" />');
    setup();
    $('tour-skip').click();
    expect(document.activeElement).toBe($('search'));
  });

  it('while the villages still load (search disabled), leaves focus on its own button instead', () => {
    document.body.insertAdjacentHTML('beforeend', '<input id="search" disabled />');
    setup();
    $('tour-skip').click();
    expect(document.activeElement).toBe($('tour-open'));
  });

  it('can be seen again from its button, from the start, with focus back on the button after', () => {
    saved = 'done';
    setup();
    $('tour-open').click();
    expect($('tour').hidden).toBe(false);
    expect($('tour-title').textContent).toBe(t(TOUR_STEPS[0].title));
    $('tour-skip').click();
    expect(document.activeElement).toBe($('tour-open'));
    $('tour-open-2').click();
    expect($('tour').hidden).toBe(false);
  });

  it('speaks the page language', () => {
    setLang('hu');
    setup();
    expect($('tour-title').textContent).toBe(t(TOUR_STEPS[0].title));
    expect($('tour-count').textContent).toBe(`1 / ${TOUR_STEPS.length}`);
    expect($('tour-next').textContent).toBe('Tovább');
  });
});

describe('createTour defaults', () => {
  it('remembers in localStorage and reads the page address by default', () => {
    document.body.innerHTML = PAGE;
    localStorage.removeItem('tour');
    createTour();
    expect(document.getElementById('tour')!.hidden).toBe(false);
    document.getElementById('tour-skip')!.click();
    expect(localStorage.getItem('tour')).toBe('done');
  });
});
