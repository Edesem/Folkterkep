// @vitest-environment happy-dom
import { beforeEach, describe, it, expect } from 'vitest';
import { createPlayer } from '../src/player';

// The film frame is a stand-in: happy-dom cannot load iframe pages, and only its src matters here.
const PAGE = `<div id="map"></div><div id="sidebar"></div><div id="panel"><a id="from" href="#">film</a></div>
<div id="player" hidden><button id="player-close"></button><div id="player-iframe"></div><div id="player-caption"></div></div>`;

describe('createPlayer', () => {
  let changes = 0;
  const setup = () => createPlayer(() => changes++);
  const $ = (id: string) => document.getElementById(id)!;
  beforeEach(() => {
    document.body.innerHTML = PAGE;
    changes = 0;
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

  it('does nothing when closed while already closed', () => {
    setup().close();
    expect(changes).toBe(0);
  });
});
