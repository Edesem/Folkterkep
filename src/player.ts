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

/**
 * Wire the player dialog in the page. `onChange` runs whenever a film opens or closes. `list` holds
 * the films' links (a.video[data-youtube]): a click on one, or a step with the Previous and Next
 * buttons or the arrow keys, calls `play` with the link to open.
 */
export function createPlayer(onChange: () => void, list: HTMLElement, play: (link: HTMLAnchorElement) => void): Player {
  const $ = (id: string) => document.getElementById(id)!;
  const dialog = $('player');
  const iframe = $('player-iframe') as HTMLIFrameElement;
  const youtubeLink = $('player-youtube') as HTMLAnchorElement;
  /** On a phone, the record's fields fold behind this button (style.css); each film starts folded. */
  const details = $('player-details');
  details.addEventListener('click', () =>
    details.setAttribute('aria-expanded', String(details.getAttribute('aria-expanded') !== 'true')),
  );
  let film: string | null = null;
  let lastFocus: HTMLElement | null = null;

  const links = () => [...list.querySelectorAll<HTMLAnchorElement>('a.video[data-youtube]')];
  /** The link `step` places away from the open film's in the list, if there is one. */
  const neighbour = (step: number): HTMLAnchorElement | undefined => {
    const all = links();
    const i = all.findIndex((a) => decodeURIComponent(a.dataset.youtube!) === film);
    return i < 0 ? undefined : all[i + step];
  };
  const prev = $('player-prev') as HTMLButtonElement;
  const next = $('player-next') as HTMLButtonElement;
  const go = (step: number) => {
    const a = film === null ? undefined : neighbour(step);
    if (a) play(a);
  };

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
      // Under the frame: an embed that a network blocks shows only an error page, never an event we can catch.
      youtubeLink.href = `https://www.youtube.com/watch?v=${encodeURIComponent(youtube)}`;
      $('player-caption').innerHTML = caption;
      details.setAttribute('aria-expanded', 'false');
      setOpen(true);
      prev.disabled = !neighbour(-1);
      next.disabled = !neighbour(1);
      // Keep focus on a step button when stepping, so the next press steps again.
      if (document.activeElement !== prev && document.activeElement !== next) $('player-close').focus();
      onChange();
    },
    close(restoreFocus = true) {
      if (film === null) return;
      film = null;
      setOpen(false);
      iframe.src = 'about:blank';
      if (restoreFocus && lastFocus) {
        // A step may have moved to a film in a group the user collapsed: open it, so its link can take focus.
        const group = lastFocus.closest('details');
        if (group) group.open = true;
        lastFocus.focus();
      }
      onChange();
    },
    get film() {
      return film;
    },
  };
  $('player-close').addEventListener('click', () => player.close());
  prev.addEventListener('click', () => go(-1));
  next.addEventListener('click', () => go(1));
  // On the dialog: focus is inside it while a film is open (the page behind is inert).
  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') go(-1);
    else if (e.key === 'ArrowRight') go(1);
  });
  list.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a.video[data-youtube]');
    // A modified click opens the film on YouTube, as the link says.
    if (!a || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    play(a);
  });
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) player.close();
  });
  return player;
}
