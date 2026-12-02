import type { Map as MapLibreMap } from 'maplibre-gl';
import './fonts/fonts.css';
import './themes/archive.css';
import './themes/kekfesto.css';
import { patternImage, patternRatio } from './lib/patterns';
import { detectTheme, getPalette, isThemeId, setTheme } from './lib/themes';
import { storageOf } from './storage';

/**
 * Pick the look (URL `?theme=`, a `#kekfesto`-style hash, the saved choice, else the default), mark
 * <html> for the theme's stylesheet and wire the look switch. The map is built from the palette, so
 * choosing another look reloads the page.
 */
export function initTheme(): void {
  const saved = storageOf('theme');
  const params = new URLSearchParams(location.search);
  setTheme(detectTheme(params.get('theme') || location.hash.slice(1), saved.get()));
  const current = getPalette().id;
  document.documentElement.dataset.theme = current;
  document.querySelectorAll<HTMLButtonElement>('#theme-switch button').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.look === current));
    b.addEventListener('click', () => {
      const id = b.dataset.look;
      if (!isThemeId(id) || id === current) return;
      saved.set(id);
      if (params.has('theme')) {
        params.set('theme', id);
        location.search = params.toString();
      } else {
        location.hash = id;
        location.reload();
      }
    });
  });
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
