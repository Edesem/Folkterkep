/** What the page says about its data: loading, failed (with a way to retry), and films whose thumbnail is blocked. */
import { t } from './lib/i18n';

const $ = (id: string) => document.getElementById(id)!;

/** The data is in: the loading message goes. */
export function showLoaded(): void {
  $('status').hidden = true;
}

/**
 * The data could not be loaded: say so where it is always visible (not inside the collapsible
 * filters), as an alert, and offer a Reload button that calls `reload`.
 */
export function showLoadError(reload: () => void): void {
  const status = $('status');
  // Marked like the static page text, so the language switch translates it too.
  status.dataset.i18n = 'loadError';
  status.textContent = t('loadError');
  status.classList.add('error');
  status.setAttribute('role', 'alert');
  status.hidden = false;
  const button = $('reload');
  button.hidden = false;
  button.addEventListener('click', reload);
}

/**
 * Hide any image under `root` that fails to load (a thumbnail host blocked by a school or office
 * network), so a film shows only its play button instead of a broken-image icon.
 */
export function hideBrokenImages(root: HTMLElement): void {
  root.addEventListener(
    'error',
    (e) => {
      if (e.target instanceof HTMLImageElement) e.target.hidden = true;
    },
    // Image errors do not bubble: listen on the way down.
    true,
  );
}

let undoLast: (() => void) | null = null;

/** Say that something the user did not ask for changed (a filter cleared), with an Undo button. */
export function showNotice(text: string, undo: () => void): void {
  $('notice-text').textContent = text;
  const notice = $('notice');
  notice.hidden = false;
  // Replay the arrival for each notice: a new text means a new Undo. The reflow restarts it.
  notice.classList.remove('arriving');
  void notice.offsetWidth;
  notice.classList.add('arriving');
  if (!notice.dataset.wired) {
    notice.dataset.wired = '1';
    notice.addEventListener('animationend', (e) => {
      if (e.target === notice) notice.classList.remove('arriving');
    });
  }
  undoLast = undo;
  // One listener for every notice: it undoes only the latest change.
  if (!$('undo').dataset.wired) {
    $('undo').dataset.wired = '1';
    $('undo').addEventListener('click', () => {
      const undoIt = undoLast;
      hideNotice();
      undoIt?.();
    });
  }
}

/** The change the notice told about no longer stands (or the user moved on): drop the notice. */
export function hideNotice(): void {
  $('notice').hidden = true;
  $('notice').classList.remove('arriving');
  undoLast = null;
}
