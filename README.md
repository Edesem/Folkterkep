# Folktérkép

_Hungarian village folk dances, on the map and on film_ (Hungarian: _Magyar falusi néptáncok térképen és filmen_).

Folktérkép is the name of the project in every language. It is an interactive map of village folk dances across the former Kingdom of Hungary
(_Nagy Magyarország_). Each dot is a village with dance films in the
[Néptánc Tudástár](https://neptanctudastar.abtk.hu/en/dances) archive of the HUN-REN BTK
Institute for Musicology. Click a dot to see every dance recorded there and play its film.

- **Map:** drawn in one of two looks (below), with the rivers that matter for dance geography (labelled in Hungarian; the Duna and Tisza
  widest and labelled even when zoomed out, unless a region or city label is in the way; the others
  labelled once you zoom in), lakes (Balaton, Fertő, Tisza-tó, …), present-day country borders and major cities (Hungarian names, with the present-day name below; cities outside the kingdom, Croatia-Slavonia included, take their English names on the English page).
  You can zoom in and out, but you can only pan within the historic kingdom's extent.
- **Themes:** the Theme switch in the filters picks one of two themes: **Archive** (aged paper, survey-sheet inks,
  hatched dialect regions, typed catalogue labels; the default) or **Kékfestő** (deep indigo with the pale printed
  motifs of blue-dye cloth). Choose one with `?theme=archive` or `?theme=kekfesto`, a `#kekfesto`-style hash, or the
  switch (the choice is remembered). Each theme is a palette in `src/lib/themes.ts` for the map and a stylesheet in
  `src/themes/` for the page. Region patterns appear only once you zoom in.
- **1914 borders:** the Kingdom of Hungary before 1918 (the Lands of the Crown of Saint Stephen)
  is outlined (carmine in Archive, cream in Kékfestő), with autonomous Croatia-Slavonia dashed and the land outside dimmed. A
  sidebar toggle shows or hides it.
- **Villages:** 283 places with 3,509 dance films. The Hungarian name comes first, then the
  present-day name and country. Where the archive puts several places on one point (hamlets on their
  municipality's point), the one with the most films stays and the others ring it 1.2 km away, so
  each dot can be clicked.
- **Dialect regions:** each dance dialect sub-region is drawn as a coloured, labelled region. The archive
  doesn't publish dialect boundaries, so they are approximated: every village takes the area
  closer to it than to any other village, up to 25 km, and these areas are merged by the dialect
  most of the village's dances belong to. Each main dialect has its own hue (Danubian blue,
  Tisza green, Transylvanian purple) and its sub-regions are shades of it, chosen so touching ones differ.
  The map shows the three main dialects; hovering one (tapping on a touch screen) shows its
  sub-regions instead, and a dialect filter shows the ticked sub-regions.
- **Hungarian, English, Romanian and Spanish:** a HU / EN / RO / ES switch beside the title changes
  the whole interface, including country, dialect and city names (cities outside the old kingdom
  get each language's own spelling: Bécs, Vienna, Viena). Dance types keep the Néptánc Tudástár
  English names in English and the original Hungarian names in every other language. Archive links
  go to the Hungarian catalogue in Hungarian and to the English one otherwise. The page opens in the
  browser's language when it is one of the four, else in Hungarian; the choice is remembered, and
  `?lang=hu`, `en`, `ro` or `es` in the URL picks one directly.
- **First-visit tour:** a four-step guide (what the dots are, opening a village, search, filters) opens on the
  first visit, in the page language. Skip, Escape or finishing it closes it for good; _How it works_ under the
  title (in the filters on a phone) opens it again. A link straight to a village skips it.
- **Village search:** type in the box under the title to find a village by its Hungarian or
  present-day name, ignoring accents (`szek` finds Szék). Picking a result flies to the village and
  opens its dances, clearing any filter that would hide it.
- **Dialect filter:** the archive's dialects are grouped into the three main dance dialects
  (Danubian, Tisza and Transylvanian), each with its sub-regions
  (Kalotaszeg, Mezőség, Upper Tisza, …); see `src/lib/dialects.ts`. Tick a main dialect for all its
  sub-regions, or open it and tick single ones. _Isolates_ are the villages whose films have no
  dialect. The map then shows and frames only the matching villages and regions.
- **Sound filter:** "With sound only" keeps just the films with sound and the villages that have
  one. A film counts as a sound film when its archive id ends in `+` (a silent film given sound
  afterwards; its YouTube title ends in _szinkron_) or when the archive types it as _Hangosfilm_
  (`taxonomy_19`); "All films" brings the silent films back. Sound films carry a ♪ badge in the village panel.
  The dialect regions are then redrawn from the sound films only, so their borders fit the villages left on the map.

## Development

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests (Vitest)
npm run lint
npm run typecheck
npm run build      # static site in dist/
npm run format     # Prettier
npm run check      # everything CI runs: format, lint, coverage (80%), typecheck, build
```

## Data pipeline

The generated data is committed in `public/data/`, so you only need these steps to refresh it.

| Step                                                                                        | Command                      | Output                                                                              |
| ------------------------------------------------------------------------------------------- | ---------------------------- | ----------------------------------------------------------------------------------- |
| Scrape the dance catalogue (headless Chromium, ~97 listing pages)                           | `npm run data:scrape`        | `data/raw/dances.json`                                                              |
| Base map: rivers, lakes, borders, countries, cities, 1914 kingdom                           | `npm run data:geo`           | `public/data/{rivers,river-labels,lakes,borders,countries,cities,historic}.geojson` |
| Rebuild only the rivers (after changing `scripts/lib/rivers.ts`)                            | `npm run data:geo -- rivers` | `public/data/{rivers,river-labels}.geojson`                                         |
| Official Hungarian dialect and dance-type names, paired with the English ones by archive id | `npm run data:names`         | `src/data/archive-names.json`                                                       |
| Geocode villages, build dialect regions and the app data                                    | `npm run data:build`         | `public/data/{villages.json,dialects{,-sound}.geojson}`, `data/unresolved.json`     |
| Rebuild only the dialect regions (after changing `src/lib/dialects.ts`)                     | `npm run data:regions`       | `public/data/dialects{,-sound}.geojson`                                             |

- **Geocoding** uses GeoNames country dumps for HU, RO, SK, UA, RS, HR, AT and SI. Each village is
  matched by its present-day name within its country. If that fails, the Hungarian alternate name
  is tried. When several places share a name, the one nearest the county's other villages wins.
  Regions, farmsteads and archive typos are fixed by hand in `data/geocode-overrides.json`.
  Films whose YouTube video is private are hidden by listing their id and a reason in `data/hidden-films.json`; run `npm run data:build` after editing it.
- **Rivers** come from OpenStreetMap (the listed `waterway=river` ways, by name) through the Overpass API. If
  Overpass can't be reached, the script falls back to Natural Earth's river layers.
  `public/data/sources.json` records which source was used. Only the rivers listed in
  `scripts/lib/rivers.ts` are kept: those that name or divide the dance dialects and their
  sub-regions (Duna, Tisza, Maros, Küküllő, Szamos, Olt, Körös, Rába, Dráva, …). Each one is
  renamed to its Hungarian name and given label points. Natural Earth leaves some lines unnamed
  or gives them the wrong name, so a few are matched by an endpoint (Natural Earth only) or split
  by longitude; the comments in that file say which. The Overpass query asks only for the listed
  names. Natural Earth has no line for the Bodrog, Fekete-Körös,
  Fehér-Körös, Kis-Szamos or Aranyos, so they appear only when the OpenStreetMap source works.
- **Lakes** come from Natural Earth's global and European lake layers, labelled with their
  Hungarian names where Natural Earth has one.

Run the scripts with `NODE_USE_ENV_PROXY=1` if your network requires an HTTPS proxy.

## Credits

Dance records and films: [Néptánc Tudástár](https://neptanctudastar.abtk.hu/en), HUN-REN BTK
Institute for Musicology. 1914 borders: [HistoGIS](https://histogis.acdh.oeaw.ac.at/), Austrian
Academy of Sciences (CC BY 4.0): Anna Piechl / Peter Paul Marckhgott-Sanabria, "Austro-Hungarian
Empire Entities 1910" and "Austrian Empire Crownlands 1910". Map data: [Natural Earth](https://www.naturalearthdata.com/),
[GeoNames](https://www.geonames.org/) (CC BY 4.0), © OpenStreetMap contributors (when OSM rivers are used).
