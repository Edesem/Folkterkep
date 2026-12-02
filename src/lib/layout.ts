import type { Insets } from './viewport';

/**
 * Sizes of the floating cards, in CSS pixels. style.css sets the same values (as the --edge,
 * --sidebar-width and --panel-width custom properties); tests/layout.test.ts fails if the two drift
 * apart, so change both together.
 *
 * Wide screens put the sidebar on the left and the village panel on the right. Compact screens
 * (phones, tablets in portrait) put the sidebar at the top and the panel in a bottom sheet.
 */
export const LAYOUT = {
  /** Wide screens: gap between a card and the screen edge (--edge). */
  margin: 16,
  /** Wide screens: #sidebar width (--sidebar-width). */
  sidebarWidth: 300,
  /** Wide screens: #panel width (--panel-width). */
  panelWidth: 380,
  /** Least map width left between the sidebar and the panel on a wide screen. */
  minMapStrip: 220,
  /** Compact screens: the @media (max-width) breakpoint. */
  compactMaxWidth: 960,
  /** Compact screens: the most of the screen height the #panel bottom sheet takes (62vh). */
  sheetHeight: 0.62,
  /** Compact screens: map height always left between the title card and the sheet, for the open village. */
  minVillageBand: 150,
  /**
   * Compact screens: bottom edge of the collapsed title card with the search box (rendered, not set
   * in CSS): 178–183px in both themes on a 390px phone with the title on one line. A 360px phone in
   * Kékfestő wraps the English title and reaches 198px.
   */
  compactCardHeight: 184,
} as const;

export const COMPACT_QUERY = `(max-width: ${LAYOUT.compactMaxWidth}px)`;

/** Width the wide-screen sidebar covers, margins included. */
const SIDEBAR_COVER = LAYOUT.margin + LAYOUT.sidebarWidth + LAYOUT.margin;
/** Height the collapsed compact title card covers, with a small gap below it. */
const CARD_COVER = LAYOUT.compactCardHeight + 4;

export interface Padding {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/** Screen space the sidebar covers: a left column on wide screens, the collapsed title card on compact ones. */
export const sidebarInsets = (compact: boolean): Insets =>
  compact ? { top: LAYOUT.compactCardHeight } : { left: SIDEBAR_COVER };

/** Padding for framing a set of villages: beside the sidebar on wide screens. */
export const framePadding = (compact: boolean): Padding =>
  compact
    ? { top: LAYOUT.compactCardHeight + 24, bottom: 60, left: 40, right: 40 }
    : { top: 60, bottom: 60, left: SIDEBAR_COVER + 8, right: 60 };

/**
 * Padding that keeps a village flown to clear of the sidebar and of the village panel it opens. On a
 * short compact screen the sheet is capped (style.css) so the village keeps a band of map.
 */
export const flyToPadding = (compact: boolean, screenHeight: number): Padding =>
  compact
    ? {
        top: CARD_COVER,
        bottom: Math.max(
          0,
          Math.min(screenHeight * LAYOUT.sheetHeight, screenHeight - CARD_COVER - LAYOUT.minVillageBand),
        ),
        left: 0,
        right: 0,
      }
    : { top: 0, bottom: 0, left: SIDEBAR_COVER, right: LAYOUT.panelWidth + LAYOUT.margin };
