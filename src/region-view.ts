/**
 * Which dialect regions the map draws when no dialect is ticked: the three main dialects (the first
 * view), or every sub-dialect at once (the #region-view switch). It also remembers the main dialect
 * under the pointer, whose sub-regions are drawn in place of its own region.
 */
export interface RegionView {
  /** Every sub-dialect is drawn, not the main dialects. */
  readonly allSubs: boolean;
  /** The main dialect under the pointer (hovered, or tapped on a touch screen), or null. */
  readonly hovered: string | null;
  /** Set the view without reporting a change (from a shared address). */
  setAll(on: boolean): void;
  hover(id: string | null): void;
  /** Hover the main dialect of a region feature (a sub-region names it as `group`); undefined: none. */
  hoverRegion(f: { properties: { group?: unknown; dialect?: unknown } } | undefined): void;
}

/** `onChange` runs when the user switches the view ('switch') or the hovered main dialect changes ('hover'). */
export function createRegionView(root: HTMLElement, onChange: (why: 'switch' | 'hover') => void): RegionView {
  let allSubs = false;
  let hovered: string | null = null;
  const setAll = (on: boolean) => {
    allSubs = on;
    root.querySelectorAll<HTMLButtonElement>('button[data-subs]').forEach((b) => {
      b.setAttribute('aria-pressed', String((b.dataset.subs === 'all') === on));
    });
  };
  const hover = (id: string | null) => {
    if (id === hovered) return;
    hovered = id;
    onChange('hover');
  };
  root.addEventListener('click', (e) => {
    const mode = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-subs]')?.dataset.subs;
    if (!mode || (mode === 'all') === allSubs) return;
    setAll(mode === 'all');
    onChange('switch');
  });
  return {
    get allSubs() {
      return allSubs;
    },
    get hovered() {
      return hovered;
    },
    setAll,
    hover,
    hoverRegion: (f) => hover(f ? String(f.properties.group ?? f.properties.dialect) : null),
  };
}
