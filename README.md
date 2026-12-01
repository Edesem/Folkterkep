# Hungarian Folk Dance Map

An interactive dark-mode map of village folk dances across the former Kingdom of Hungary
(*Nagy Magyarország*). Each dot is a village with dance films in the
[Néptánc Tudástár](https://neptanctudastar.abtk.hu/en/dances) archive of the HUN-REN BTK
Institute for Musicology. Click a dot to see every dance recorded there and play its film.

- **Map:** charcoal base, rivers, lakes (Balaton, Fertő, Tisza-tó, …), present-day country borders and major cities (Hungarian names).
  You can zoom in and out, but you can only pan within the historic kingdom's extent.
- **1914 borders:** the Kingdom of Hungary before 1918 (the Lands of the Crown of Saint Stephen)
  is outlined in red, with autonomous Croatia-Slavonia dashed and the land outside dimmed. A
  sidebar toggle shows or hides it.
- **Villages:** 325 villages with 3,485 dance films. The Hungarian name comes first, then the
  present-day name and country.
- **Dialect regions:** each dance dialect sub-region is drawn as a coloured, labelled region. The archive
  doesn't publish dialect boundaries, so they are approximated: every village takes the area
  closer to it than to any other village, up to 25 km, and these areas are merged by the dialect
  most of the village's dances belong to. Each main dialect has its own hue (Western blue,
  Central green, Eastern purple) and its sub-regions are shades of it, chosen so touching ones differ.
  The map shows the three main dialects; hovering one (tapping on a touch screen) shows its
  sub-regions instead, and a dialect filter shows the ticked sub-regions.
- **English and Hungarian:** an EN / HU switch under the title changes the whole interface,
  including countries and the official Hungarian names of the dialects and dance types from the
  Hungarian Néptánc Tudástár catalogue, and points archive links there. Hungarian-language browsers get Hungarian by default; the choice is
  remembered, and `?lang=hu` or `?lang=en` in the URL picks one directly.
- **Village search:** type in the box under the title to find a village by its Hungarian or
  present-day name, ignoring accents (`szek` finds Szék). Picking a result flies to the village and
  opens its dances, clearing any filter that would hide it.
- **Dialect filter:** the archive's dialects are grouped into the three main dance dialects
  (Western or Danubian, Central or Tisza, Eastern or Transylvanian), each with its sub-regions
  (Kalotaszeg, Mezőség, Upper Tisza, …); see `src/lib/dialects.ts`. Tick a main dialect for all its
  sub-regions, or open it and tick single ones. *Isolates* are the villages whose films have no
  dialect. The map then shows and frames only the matching villages and regions.
- **Sound filter:** "With sound only" keeps just the films recorded with their original sound
  (archive ids ending in `+`; their YouTube titles end in *szinkron*) and the villages that have
  one; "All films" brings the silent films back. Sound films carry a ♪ badge in the village panel.

## Development

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests (Vitest)
npm run lint
npm run typecheck
npm run build      # static site in dist/
```

## Data pipeline

The generated data is committed in `public/data/`, so you only need these steps to refresh it.

| Step | Command | Output |
| --- | --- | --- |
| Scrape the dance catalogue (headless Chromium, ~97 listing pages) | `npm run data:scrape` | `data/raw/dances.json` |
| Base map: rivers, lakes, borders, countries, cities, 1914 kingdom | `npm run data:geo` | `public/data/{rivers,lakes,borders,countries,cities,historic}.geojson` |
| Official Hungarian dialect and dance-type names, paired with the English ones by archive id | `npm run data:names` | `src/data/archive-names.json` |
| Geocode villages, build dialect regions and the app data | `npm run data:build` | `public/data/{villages.json,dialects.geojson}`, `data/unresolved.json` |
| Rebuild only the dialect regions (after changing `src/lib/dialects.ts`) | `npm run data:regions` | `public/data/dialects.geojson` |

- **Geocoding** uses GeoNames country dumps for HU, RO, SK, UA, RS, HR, AT and SI. Each village is
  matched by its present-day name within its country. If that fails, the Hungarian alternate name
  is tried. When several places share a name, the one nearest the county's other villages wins.
  Regions, farmsteads and archive typos are fixed by hand in `data/geocode-overrides.json`.
- **Rivers** come from OpenStreetMap (every `waterway=river`) through the Overpass API. If
  Overpass can't be reached, the script falls back to Natural Earth's river layers.
  `public/data/sources.json` records which source was used.
- **Lakes** come from Natural Earth's global and European lake layers, labelled with their
  Hungarian names where Natural Earth has one.

Run the scripts with `NODE_USE_ENV_PROXY=1` if your network requires an HTTPS proxy.

## Credits

Dance records and films: [Néptánc Tudástár](https://neptanctudastar.abtk.hu/en), HUN-REN BTK
Institute for Musicology. 1914 borders: [HistoGIS](https://histogis.acdh.oeaw.ac.at/), Austrian
Academy of Sciences (CC BY 4.0): Anna Piechl / Peter Paul Marckhgott-Sanabria, "Austro-Hungarian
Empire Entities 1910" and "Austrian Empire Crownlands 1910". Map data: [Natural Earth](https://www.naturalearthdata.com/),
[GeoNames](https://www.geonames.org/) (CC BY 4.0), © OpenStreetMap contributors (when OSM rivers are used).
