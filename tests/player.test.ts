// @vitest-environment happy-dom
import { beforeEach, describe, it, expect } from 'vitest';
import { createPlayer } from '../src/player';

// The film frame is a stand-in: happy-dom cannot load iframe pages, and only its src matters here.
const PAGE = `<div id="map"></div><div id="sidebar"></div>
<div id="panel"><a id="from" href="#">film</a><div id="list">
  <a class="video" id="f1" href="#" data-youtube="one"></a>
  <a class="video" id="f2" href="#" data-youtube="two"></a>
  <a class="video" id="f3" href="#" data-youtube="three"></a>
</div></div>
<div id="player" hidden><button id="player-close"></button><div id="player-iframe"></div>
<button id="player-prev"></button><a id="player-youtube"></a><button id="player-next"></button><div id="player-caption"></div><button id="player-details" aria-expanded="false"></button></div>`;

describe('createPlayer', () => {
  let changes = 0;
  let played: string[] = [];
  const setup = () => {
    // Opens the film a link names, as main.ts does (with its record card).
    const player = createPlayer(
      () => changes++,
      $('list'),
      (a) => {
        played.push(a.id);
        player.open(a.dataset.youtube!, '', a);
      },
    );
    return player;
  };
  const $ = (id: string) => document.getElementById(id)!;
  beforeEach(() => {
    document.body.innerHTML = PAGE;
    changes = 0;
    played = [];
  });

  it('folds the record details behind a Details button, closed again for each film', () => {
    const player = setup();
    const details = $('player-details');
    player.open('one', '', $('from'));
    expect(details.getAttribute('aria-expanded')).toBe('false');
    details.click();
    expect(details.getAttribute('aria-expanded')).toBe('true');
    details.click();
    expect(details.getAttribute('aria-expanded')).toBe('false');
    details.click();
    player.open('two', '', $('from'));
    expect(details.getAttribute('aria-expanded')).toBe('false');
  });

  it('links the open film on YouTube under the frame, for when the embedded player cannot load', () => {
    const player = setup();
    player.open('PHWyq2qqiYg', '', $('from'));
    const a = $('player-youtube') as HTMLAnchorElement;
    expect(a.href).toBe('https://www.youtube.com/watch?v=PHWyq2qqiYg');
    player.open('x y', '', $('from'));
    expect(a.href).toBe('https://www.youtube.com/watch?v=x%20y');
  });

  it('opens the film with its record card, makes the page behind inert and focuses Close', () => {
    const player = setup();
    player.open('PHWyq2qqiYg', '<p class="record-title">Legényes</p>', $('from'));
    expect($('player').hidden).toBe(false);
    expect(($('player-iframe') as HTMLIFrameElement).src).toContain('youtube-nocookie.com/embed/PHWyq2qqiYg');
    expect($('player-caption').querySelector('.record-title')!.textContent).toBe('Legényes');
    expect(['map', 'sidebar', 'panel'].every((id) => $(id).hasAttribute('inert'))).toBe(true);
    expect(document.activeElement).toBe($('player-close'));
    expect(player.film).toBe('PHWyq2qqiYg');
    expect(changes).toBe(1);
  });

  it('closes from its Close button, stops the film and returns focus to the film link', () => {
    const player = setup();
    player.open('abc', '', $('from'));
    $('player-close').click();
    expect($('player').hidden).toBe(true);
    expect(($('player-iframe') as HTMLIFrameElement).src).toBe('about:blank');
    expect($('panel').hasAttribute('inert')).toBe(false);
    expect(document.activeElement).toBe($('from'));
    expect(player.film).toBeNull();
    expect(changes).toBe(2);
  });

  it('can close without moving focus, when the film link is about to be rebuilt', () => {
    const player = setup();
    player.open('abc', '', $('from'));
    $('player-close').focus();
    player.close(false);
    expect(player.film).toBeNull();
    expect(document.activeElement).not.toBe($('from'));
  });

  it('closes on a click on the backdrop, not inside the dialog', () => {
    const player = setup();
    player.open('abc', '', null);
    $('player-caption').click();
    expect(player.film).toBe('abc');
    $('player').click();
    expect(player.film).toBeNull();
  });

  it('opens a collapsed group to give focus back to the film it holds', () => {
    document.getElementById('list')!.innerHTML =
      '<details id="group"><summary>Lassú</summary><a class="video" id="f4" href="#" data-youtube="four"></a></details>';
    const player = setup();
    player.open('four', '', $('f4'));
    player.close();
    expect(($('group') as HTMLDetailsElement).open).toBe(true);
  });

  it('does nothing when closed while already closed', () => {
    setup().close();
    expect(changes).toBe(0);
  });

  it('plays a film when its link in the list is clicked, but lets a modified click open YouTube', () => {
    setup();
    $('f2').click();
    expect(played).toEqual(['f2']);
    $('f3').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }));
    expect(played).toEqual(['f2']);
  });

  it('steps to the previous and next film of the list, with buttons and arrow keys', () => {
    const player = setup();
    $('f2').click();
    $('player-next').click();
    expect(player.film).toBe('three');
    $('player-next').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    expect(player.film).toBe('two');
    $('player-prev').click();
    expect(played).toEqual(['f2', 'f3', 'f2', 'f1']);
  });

  it('disables a step past either end of the list, and keys do nothing while closed', () => {
    const player = setup();
    $('f1').click();
    expect(($('player-prev') as HTMLButtonElement).disabled).toBe(true);
    expect(($('player-next') as HTMLButtonElement).disabled).toBe(false);
    $('f3').click();
    expect(($('player-next') as HTMLButtonElement).disabled).toBe(true);
    player.close();
    $('player').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    expect(player.film).toBeNull();
  });
});

describe('BEHIND_DIALOG', () => {
  it('names the page regions a dialog makes inert, shared by the player and the tour', async () => {
    const { BEHIND_DIALOG } = await import('../src/screen');
    expect(BEHIND_DIALOG).toEqual(['map', 'sidebar', 'panel']);
  });
});
