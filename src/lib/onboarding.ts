/** The first-visit tour: its steps, and whether to show it. */
import type { STRINGS } from './i18n';

type Key = keyof typeof STRINGS.en;

/** The tour's steps, as string-table keys: few and short, so a first-time reader is on the map in seconds. */
export const TOUR_STEPS = [
  { title: 'tourWelcomeTitle', body: 'tourWelcomeBody' },
  { title: 'tourVillageTitle', body: 'tourVillageBody' },
  { title: 'tourSearchTitle', body: 'tourSearchBody' },
  { title: 'tourFilterTitle', body: 'tourFilterBody' },
] as const satisfies readonly { title: Key; body: Key }[];

/** What the tour saves once it was finished or skipped. */
export const TOUR_DONE = 'done';

/**
 * Show the tour on a first visit only. A shared link that opens a village (`?v=`) goes straight to it:
 * the reader came for that village, and the tour can still be opened from its button.
 */
export function shouldShowTour(saved: string | null, search: string): boolean {
  return saved !== TOUR_DONE && !new URLSearchParams(search).has('v');
}
