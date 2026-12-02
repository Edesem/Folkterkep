import maplibregl from 'maplibre-gl';
import { visibleCards } from './screen';

/** The hover label, and the open village's label that stays on the map (so a touch screen still names it). */
export const tooltip = new maplibregl.Popup({
  closeButton: false,
  closeOnClick: false,
  className: 'village-tip',
  offset: 10,
});
export const selectedTip = new maplibregl.Popup({
  closeButton: false,
  closeOnClick: false,
  className: 'village-tip village-tip-open',
  // Below the dot, so on a phone it falls in the band between the title card and the film list.
  anchor: 'top',
  offset: 12,
  focusAfterOpen: false,
});

/** What map labels give way to: the open village's tag while it is on the map, and the cards over the map. */
export const labelObstacles = (): HTMLElement[] => [
  ...(selectedTip.isOpen() ? [selectedTip.getElement()] : []),
  ...visibleCards(),
];
