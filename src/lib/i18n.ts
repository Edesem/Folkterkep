/**
 * English and Hungarian interface text. The archive data itself is in English (its dance-type
 * names come from the English Néptánc Tudástár catalogue); the Hungarian interface shows the
 * Hungarian catalogue's names for them, or the English name when it has none.
 */
import archiveNames from '../data/archive-names.json';
import { countryOf } from './countries';
import { ISOLATES, ISOLATES_NAME, subregion, type DialectGroup } from './dialects';
import { capitalise } from './text';

export type Lang = 'en' | 'hu';
export const LANGS: readonly Lang[] = ['en', 'hu'];

type Plural = { one: string; other: string };

const STRINGS = {
  en: {
    title: 'Folktérkép',
    tagline: 'Hungarian village folk dances, on the map and on film',
    description: 'Village folk dances of the historic Kingdom of Hungary, with archive films from Néptánc Tudástár.',
    lede: 'Village dances of the former Kingdom of Hungary, filmed in the field from the 1930s onwards.',
    mapLabel: 'Map of village folk dances',
    sidebarLabel: 'About and filters',
    toggleFilters: 'Show or hide filters',
    filtersButton: 'Filters',
    language: 'Language',
    layersLabel: 'Map layers',
    layersToggles: 'Layers',
    mapKey: 'Key',
    kingdom1914: 'Kingdom of Hungary, 1914',
    croatia: 'Croatia-Slavonia (autonomous)',
    presentBorders: 'Present-day borders',
    dialectRegions: 'Dance dialect regions (approximate)',
    regionsNote: "Drawn around the archive's villages; the archive publishes no boundaries.",
    villageDots: 'Village with films (larger: more films)',
    isolatesHint: 'Villages whose films the archive gives no dance dialect',
    archiveRecord: 'Archive record {id}',
    dialectsHeading: 'Dance dialects',
    dialectNote: 'Areas are approximate. Open a dialect to see its sub-dialects.',
    showAll: 'Show all',
    clearType: 'Show all dance types',
    expandGroup: 'Show the sub-regions of {name}',
    searchLabel: 'Find a village',
    mapKeys: 'Map. Press N to open the next village in view, P the previous one.',
    searchPlaceholder: 'Find a village…',
    noVillageFound: 'No village found',
    searchHint: 'Try the Hungarian or present-day name, a dance dialect or a dance type.',
    filtersCleared: 'Filters cleared to show {name}.',
    undo: 'Undo',
    danceDialect: 'Dance dialect',
    loadError: 'The map data could not be loaded. Please reload the page.',
    loading: 'Loading the villages…',
    reload: 'Reload',
    soundHeading: 'Sound',
    allFilms: 'All films',
    soundOnly: 'With sound only',
    soundFilm: 'Sound',
    soundFilmTitle: 'Film with sound',
    credit:
      'Data &amp; films: <a href="https://neptanctudastar.abtk.hu/en/dances" target="_blank" rel="noopener">Néptánc Tudástár</a>, HUN-REN BTK Institute for Musicology. 1914 borders: <a href="https://histogis.acdh.oeaw.ac.at/" target="_blank" rel="noopener">HistoGIS</a> (ÖAW, CC BY 4.0). Map data: Natural Earth, GeoNames.',
    panelLabel: 'Village dances',
    close: 'Close',
    wholeKingdom: 'Show the whole kingdom',
    playerLabel: 'Dance film',
    closeVideo: 'Close video',
    villages: { one: '{n} village', other: '{n} villages' },
    danceFilms: { one: '{n} dance film', other: '{n} dance films' },
    films: { one: '{n} film', other: '{n} films' },
    county: '{name} county',
    recorded: 'recorded {year}',
    collectedBy: 'Collected by {names}',
    andOthers: '{names} and {n} others',
    noVideo: 'No video',
    play: 'Play {name} on YouTube',
    recVillage: 'Village',
    recToday: 'Today',
    recCounty: 'County',
    recDialect: 'Dance dialect',
    recType: 'Dance type',
    recYear: 'Year filmed',
    recCollector: 'Collector',
    recCollectors: 'Collectors',
    recArchiveNo: 'Archive no.',
    recSound: 'Sound',
    recYes: 'Yes',
    viewInArchive: 'Open in the Néptánc Tudástár archive',
    openOnYoutube: 'Watch on YouTube',
    regionView: 'Regions on the map',
    mainDialects: 'Main dialects',
    allSubDialects: 'All sub-dialects',
    notPlaying: 'Film not playing?',
    details: 'Details',
    keyHint: 'N / P: next or previous village in view',
    keysHelp: 'Keys: N / P next or previous village · ← → films · Esc close',
    danceIndex: 'Dances in this village',
    takeOf: 'film {n} of {of}',
    prevFilm: 'Previous film',
    nextFilm: 'Next film',
    themeHeading: 'Theme',
    themeArchive: 'Archive',
    themeKekfesto: 'Kékfestő',
  },
  hu: {
    title: 'Folktérkép',
    tagline: 'Magyar falusi néptáncok térképen és filmen',
    description: 'A történelmi Magyar Királyság falusi néptáncai a Néptánc Tudástár archív filmjeivel.',
    lede: 'Az egykori Magyar Királyság falusi táncai, az 1930-as évektől terepen filmezve.',
    mapLabel: 'A falusi néptáncok térképe',
    sidebarLabel: 'Bemutatás és szűrők',
    toggleFilters: 'Szűrők megjelenítése vagy elrejtése',
    filtersButton: 'Szűrők',
    language: 'Nyelv',
    layersLabel: 'Térképrétegek',
    layersToggles: 'Rétegek',
    mapKey: 'Jelmagyarázat',
    kingdom1914: 'Magyar Királyság, 1914',
    croatia: 'Horvát-Szlavónország (autonóm)',
    presentBorders: 'Mai országhatárok',
    dialectRegions: 'Táncdialektus-területek (közelítő)',
    regionsNote: 'Az archívum falvai köré rajzolva; az archívum nem közöl határokat.',
    villageDots: 'Falu filmekkel (nagyobb: több film)',
    isolatesHint: 'Falvak, amelyek filmjeihez az archívum nem ad meg táncdialektust',
    archiveRecord: 'Archívumi tétel: {id}',
    dialectsHeading: 'Táncdialektusok',
    dialectNote: 'A területek közelítők. Egy dialektust kinyitva látszanak az aldialektusai.',
    showAll: 'Összes',
    clearType: 'Összes tánctípus',
    expandGroup: '{name}: alterületek megjelenítése',
    searchLabel: 'Falu keresése',
    mapKeys: 'Térkép. Az N billentyű a látható következő falut nyitja meg, a P az előzőt.',
    searchPlaceholder: 'Falu keresése…',
    noVillageFound: 'Nincs ilyen falu',
    searchHint: 'Próbálja a magyar vagy a mai nevét, egy táncdialektust vagy egy tánctípust.',
    filtersCleared: 'Szűrők törölve: {name} megjelenítése.',
    undo: 'Visszavonás',
    danceDialect: 'Táncdialektus',
    loadError: 'A térkép adatait nem sikerült betölteni. Kérjük, töltse újra az oldalt.',
    loading: 'A falvak betöltése…',
    reload: 'Újratöltés',
    soundHeading: 'Hang',
    allFilms: 'Minden film',
    soundOnly: 'Csak hangos',
    soundFilm: 'Hangos',
    soundFilmTitle: 'Hangos film',
    credit:
      'Adatok és filmek: <a href="https://neptanctudastar.abtk.hu/hu/dances" target="_blank" rel="noopener">Néptánc Tudástár</a>, HUN-REN BTK Zenetudományi Intézet. 1914-es határok: <a href="https://histogis.acdh.oeaw.ac.at/" target="_blank" rel="noopener">HistoGIS</a> (ÖAW, CC BY 4.0). Térképadatok: Natural Earth, GeoNames.',
    panelLabel: 'A falu táncai',
    close: 'Bezárás',
    wholeKingdom: 'Az egész királyság',
    playerLabel: 'Táncfilm',
    closeVideo: 'Videó bezárása',
    villages: { one: '{n} falu', other: '{n} falu' },
    danceFilms: { one: '{n} táncfilm', other: '{n} táncfilm' },
    films: { one: '{n} film', other: '{n} film' },
    county: '{name} vármegye',
    recorded: 'felvétel: {year}',
    collectedBy: 'Gyűjtötte: {names}',
    andOthers: '{names} és további {n} gyűjtő',
    noVideo: 'Nincs videó',
    play: '{name} lejátszása a YouTube-on',
    recVillage: 'Helység',
    recToday: 'Ma',
    recCounty: 'Vármegye',
    recDialect: 'Táncdialektus',
    recType: 'Tánctípus',
    recYear: 'Felvétel éve',
    recCollector: 'Gyűjtő',
    recCollectors: 'Gyűjtők',
    recArchiveNo: 'Leltári szám',
    recSound: 'Hang',
    recYes: 'Igen',
    viewInArchive: 'Megnyitás a Néptánc Tudástárban',
    openOnYoutube: 'Megnézés a YouTube-on',
    regionView: 'Régiók a térképen',
    mainDialects: 'Fődialektusok',
    allSubDialects: 'Összes aldialektus',
    notPlaying: 'Nem indul a film?',
    details: 'Részletek',
    keyHint: 'N / P: következő vagy előző látható falu',
    keysHelp: 'Billentyűk: N / P következő vagy előző falu · ← → filmek · Esc bezárás',
    danceIndex: 'A falu táncai',
    takeOf: '{n}. film ({of} közül)',
    prevFilm: 'Előző film',
    nextFilm: 'Következő film',
    themeHeading: 'Téma',
    themeArchive: 'Archívum',
    themeKekfesto: 'Kékfestő',
  },
} satisfies Record<Lang, Record<string, string | Plural>>;

type Strings = typeof STRINGS.en;
type TextKey = { [K in keyof Strings]: Strings[K] extends string ? K : never }[keyof Strings];
type PluralKey = { [K in keyof Strings]: Strings[K] extends Plural ? K : never }[keyof Strings];

/**
 * Official Hungarian names of the archive's dance types, paired with the English catalogue's names
 * by taxonomy id (generated by `npm run data:names`). Dialects are named by lib/dialects.ts instead.
 */
const ARCHIVE_HU: { types: Record<string, string> } = archiveNames;

let current: Lang = 'en';

export const getLang = (): Lang => current;
export const setLang = (lang: Lang): void => {
  current = lang;
};
export const isLang = (s: unknown): s is Lang => LANGS.includes(s as Lang);

/** The page language: an explicit choice (saved, or from the address) when there is one, else Hungarian. */
export const detectLang = (chosen: string | null): Lang => (isLang(chosen) ? chosen : 'hu');

const fill = (s: string, params: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => String(params[k] ?? `{${k}}`));

export function t(key: TextKey, params: Record<string, string | number> = {}): string {
  return fill(STRINGS[current][key], params);
}

/** Count with its noun, e.g. "3 dances" / "3 tánc". Numbers use the language's digit grouping. */
export function tn(key: PluralKey, n: number): string {
  const p = STRINGS[current][key];
  return fill(n === 1 ? p.one : p.other, { n: n.toLocaleString(current) });
}

export const countryName = (iso3: string): string => countryOf(iso3)?.[current] ?? iso3;

/** Name of a dialect sub-region (or of the isolates) in the current language; unknown ids as they are. */
export function displayDialect(id: string): string {
  if (id === ISOLATES) return ISOLATES_NAME[current];
  const s = subregion(id);
  return s ? s[current] : capitalise(id);
}

/** Name of one of the three main dance dialects in the current language. */
export const displayGroup = (g: DialectGroup): string => g[current];

/** The archive's Hungarian name of a dance type (its English one when it has none). */
export const huTypeName = (type: string): string => ARCHIVE_HU.types[type] ?? type;
export const displayType = (type: string): string => (current === 'hu' ? huTypeName(type) : type);

export const archiveBase = (): string => `https://neptanctudastar.abtk.hu/${current}/dances`;
