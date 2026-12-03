/** The first-visit tour (src/lib/onboarding.ts): a short modal dialog with Skip, Back and Next. */
import { t } from './lib/i18n';
import { shouldShowTour, TOUR_DONE, TOUR_STEPS } from './lib/onboarding';
import { storageOf } from './storage';

export interface TourOptions {
  /** Where finishing or skipping the tour is remembered. */
  storage: { get(): string | null; set(v: string): void };
  /** The page address's query string: a link to a village skips the tour. */
  search: string;
}

/** Wire the tour dialog and its "How it works" buttons, and open the tour on a first visit. */
export function createTour({ storage = storageOf('tour'), search = location.search }: Partial<TourOptions> = {}): void {
  const $ = (id: string) => document.getElementById(id)!;
  const dialog = $('tour');
  const back = $('tour-back');
  const next = $('tour-next');
  const skip = $('tour-skip');
  let step = 0;
  let lastFocus: HTMLElement | null = null;

  const render = () => {
    const { title, body } = TOUR_STEPS[step];
    const last = step === TOUR_STEPS.length - 1;
    $('tour-count').textContent = t('tourCount', { n: step + 1, of: TOUR_STEPS.length });
    $('tour-title').textContent = t(title);
    $('tour-body').textContent = t(body);
    back.hidden = step === 0;
    skip.hidden = last;
    next.textContent = t(last ? 'tourDone' : 'tourNext');
    next.focus();
  };
  /** While the tour is open the page behind it is inert, so focus stays inside the dialog. */
  const setOpen = (open: boolean) => {
    dialog.hidden = !open;
    for (const id of ['map', 'sidebar', 'panel']) document.getElementById(id)?.toggleAttribute('inert', open);
  };
  const open = (from: HTMLElement | null) => {
    lastFocus = from;
    step = 0;
    setOpen(true);
    render();
  };
  const close = () => {
    storage.set(TOUR_DONE);
    setOpen(false);
    lastFocus?.focus();
  };

  next.addEventListener('click', () => {
    if (step === TOUR_STEPS.length - 1) return close();
    step++;
    render();
  });
  back.addEventListener('click', () => {
    step--;
    render();
  });
  skip.addEventListener('click', close);
  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
  });
  // The "How it works" buttons: one under the title, and one in the filters for phones.
  document.querySelectorAll<HTMLElement>('.tour-open').forEach((b) => b.addEventListener('click', () => open(b)));

  if (shouldShowTour(storage.get(), search)) open(null);
}
