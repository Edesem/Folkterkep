import type { Insets } from './viewport';

/**
 * Sizes of the floating cards, in CSS pixels. style.css sets the same values; tests/layout.test.ts
 * fails if the two drift apart, so change both together.
 */
export const LAYOUT = {
  /** Gap between a card and the screen edge (#sidebar, #panel). */
  margin: 16,
  /** Desktop #sidebar width. */
  sidebarWidth: 300,
  /** Desktop #panel width. */
  panelWidth: 380,
  /** Phones: the @media (max-width) breakpoint. */
  phoneMaxWidth: 640,
  /** Phones: #panel height as a fraction of the screen (62vh). */
  phonePanelHeight: 0.62,
  /** Phones: height of the collapsed title card with the search box (rendered, not set in CSS). */
  phoneCardHeight: 196,
} as const;

export const PHONE_QUERY = `(max-width: ${LAYOUT.phoneMaxWidth}px)`;

/** Width the desktop sidebar covers, margins included. */
const SIDEBAR_COVER = LAYOUT.margin + LAYOUT.sidebarWidth + LAYOUT.margin;

export interface Padding {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/** Screen space the sidebar covers: a left column on desktop, the collapsed title card on phones. */
export const sidebarInsets = (phone: boolean): Insets =>
  phone ? { top: LAYOUT.phoneCardHeight } : { left: SIDEBAR_COVER };

/** Padding for framing a set of villages: beside the sidebar on desktop. */
export const framePadding = (phone: boolean): Padding =>
  phone ? { top: 60, bottom: 60, left: 40, right: 40 } : { top: 60, bottom: 60, left: SIDEBAR_COVER + 8, right: 60 };

/** Padding that keeps a village flown to clear of the sidebar and of the village panel it opens. */
export const flyToPadding = (phone: boolean, screenHeight: number): Padding =>
  phone
    ? { top: LAYOUT.phoneCardHeight + 4, bottom: screenHeight * LAYOUT.phonePanelHeight, left: 0, right: 0 }
    : { top: 0, bottom: 0, left: SIDEBAR_COVER, right: LAYOUT.panelWidth + LAYOUT.margin };
