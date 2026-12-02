import type { Map as MapLibreMap, StyleSpecification } from 'maplibre-gl';
import './fonts/fonts.css';
import './themes/archive.css';
import './themes/kekfesto.css';
import { patternImage, patternRatio } from './lib/patterns';
import { detectTheme, getPalette, isThemeId, setTheme } from './lib/themes';
import { storageOf } from './storage';

/**
 * Pick the look (URL `?theme=`, a `#kekfesto`-style hash, the saved choice, else the default), mark
 * <html> for the theme's stylesheet and wire the look switch. Choosing another look switches in place:
 * the stylesheet follows `data-theme`, and `onSwitch` rebuilds what is drawn from the palette.
 */
export function initTheme(onSwitch: () => void): void {
  const saved = storageOf('theme');
  const params = new URLSearchParams(location.search);
  setTheme(detectTheme(params.get('theme') || location.hash.slice(1), saved.get()));
  const buttons = document.querySelectorAll<HTMLButtonElement>('#theme-switch button');
  const mark = () => {
    const current = getPalette().id;
    document.documentElement.dataset.theme = current;
    // The legend's village dot, in the colours the map draws villages with.
    const root = document.documentElement.style;
    root.setProperty('--village-dot', getPalette().village);
    root.setProperty('--village-stroke', getPalette().villageStroke);
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.look === current)));
  };
  mark();
  buttons.forEach((b) =>
    b.addEventListener('click', () => {
      const id = b.dataset.look;
      if (!isThemeId(id) || id === getPalette().id) return;
      saved.set(id);
      setTheme(id);
      mark();
      // A shared link names its look: keep it naming the one now shown. A hash names it too.
      const url = new URL(location.href);
      if (url.searchParams.has('theme')) url.searchParams.set('theme', id);
      if (isThemeId(url.hash.slice(1))) url.hash = id;
      history.replaceState(history.state, '', url);
      onSwitch();
    }),
  );
}

/**
 * Redraw the map in the current palette without reloading. The sources keep the data already loaded
 * into them; the old pattern tiles are dropped so they are drawn again in the new colours. `after`
 * runs once the new style is in, to re-apply what the app set on the old one (filters, visibility,
 * the highlighted village).
 */
export function restyleMap(map: MapLibreMap, style: StyleSpecification, after: () => void): void {
  for (const id of map.listImages()) if (id.startsWith('rg-')) map.removeImage(id);
  map.setStyle(style, {
    diff: false,
    transformStyle: (prev, next) => ({ ...next, sources: prev ? prev.sources : next.sources }),
  });
  void map.once('style.load', after);
}

/**
 * Draw region pattern tiles from the active palette when the style first asks for them, at the
 * screen's own density so a tile is never resampled. When the density changes (browser zoom, another
 * display) the tiles are dropped, and the style asks for them again at the new density.
 */
export function registerPatterns(map: MapLibreMap): void {
  map.on('styleimagemissing', (e) => {
    const img = patternImage(e.id, getPalette(), patternRatio(devicePixelRatio));
    if (img && !map.hasImage(e.id)) map.addImage(e.id, img, { pixelRatio: img.pixelRatio });
  });
  const watch = () => {
    const query = matchMedia(`(resolution: ${devicePixelRatio}dppx)`);
    query.addEventListener(
      'change',
      () => {
        for (const id of map.listImages().filter((x) => x.startsWith('rg-'))) map.removeImage(id);
        watch();
      },
      { once: true },
    );
  };
  watch();
}
