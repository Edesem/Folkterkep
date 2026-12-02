import maplibregl from 'maplibre-gl';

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
  offset: 12,
  focusAfterOpen: false,
});
