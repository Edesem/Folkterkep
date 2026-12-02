/** The in-page film player: a modal dialog with the YouTube film and its record card. */
import { youtubeEmbedUrl } from './lib/panel';

export interface Player {
  /** Play this film, with `caption` (trusted HTML from renderRecordCard) beside it; `from` gets focus back on close. */
  open(youtube: string, caption: string, from: HTMLElement | null): void;
  /** Close the film; focus goes back to the link it was opened from unless `restoreFocus` is false. */
  close(restoreFocus?: boolean): void;
  /** YouTube id of the open film, or null. */
  readonly film: string | null;
}

/** Wire the player dialog in the page; `onChange` runs whenever a film opens or closes. */
export function createPlayer(onChange: () => void): Player {
  const $ = (id: string) => document.getElementById(id)!;
  const dialog = $('player');
  const iframe = $('player-iframe') as HTMLIFrameElement;
  let film: string | null = null;
  let lastFocus: HTMLElement | null = null;

  /** While the film is open the page behind it is inert, so focus stays inside the dialog. */
  const setOpen = (open: boolean) => {
    dialog.hidden = !open;
    for (const id of ['map', 'sidebar', 'panel']) $(id).toggleAttribute('inert', open);
  };

  const player: Player = {
    open(youtube, caption, from) {
      film = youtube;
      lastFocus = from;
      iframe.src = youtubeEmbedUrl(youtube);
      $('player-caption').innerHTML = caption;
      setOpen(true);
      $('player-close').focus();
      onChange();
    },
    close(restoreFocus = true) {
      if (film === null) return;
      film = null;
      setOpen(false);
      iframe.src = 'about:blank';
      if (restoreFocus) lastFocus?.focus();
      onChange();
    },
    get film() {
      return film;
    },
  };
  $('player-close').addEventListener('click', () => player.close());
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) player.close();
  });
  return player;
}
