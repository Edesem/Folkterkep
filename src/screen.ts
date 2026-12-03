/** What the screen is like now: its layout size, the space the cards cover, and the user's motion setting. */
import { COMPACT_QUERY, flyToPadding, sidebarInsets } from './lib/layout';

/** Phones and tablets in portrait: the sidebar is a card on top, the village panel a bottom sheet. */
export const isCompact = (): boolean => matchMedia(COMPACT_QUERY).matches;
/** Screen space the sidebar covers. */
export const insets = () => sidebarInsets(isCompact(), innerHeight, innerWidth);
/** Padding that keeps a place clear of the sidebar and village panel. */
export const cover = () => flyToPadding(isCompact(), innerHeight, innerWidth);
/** Animation length, or none when the user asks for reduced motion. */
export const motionMs = (ms: number): number => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : ms);

/** The sidebar and the village panel while they are shown: map labels under them give way. */
export const visibleCards = (): HTMLElement[] =>
  ['sidebar', 'panel'].map((id) => document.getElementById(id)).filter((el): el is HTMLElement => !!el && !el.hidden);

/** The page regions behind a modal dialog (the film player, the tour). */
export const BEHIND_DIALOG = ['map', 'sidebar', 'panel'] as const;
/** Make the page behind a dialog inert while it is open, so focus stays inside the dialog. */
export const setBehindInert = (on: boolean): void => {
  for (const id of BEHIND_DIALOG) document.getElementById(id)?.toggleAttribute('inert', on);
};
