/**
 * English and Hungarian interface text. The archive data itself is in English (its dialect and
 * dance-type names come from the English Néptánc Tudástár catalogue), so the Hungarian interface
 * also translates those names; anything without a translation is shown as the archive wrote it.
 */
export type Lang = 'en' | 'hu';
export const LANGS: readonly Lang[] = ['en', 'hu'];

type Plural = { one: string; other: string };

const STRINGS = {
  en: {
    title: 'Hungarian Folk Dance Map',
    description: 'Village folk dances of the historic Kingdom of Hungary, with archive films from Néptánc Tudástár.',
    lede: 'Village dances of the former Kingdom of Hungary, filmed in the field from the 1930s onwards.',
    mapLabel: 'Map of village folk dances',
    sidebarLabel: 'About and filters',
    toggleFilters: 'Show or hide filters',
    language: 'Language',
    bordersLabel: 'Borders',
    kingdom1914: 'Kingdom of Hungary, 1914',
    croatia: 'Croatia-Slavonia (autonomous)',
    presentBorders: 'Present-day borders',
    dialectsHeading: 'Dance dialects',
    showAll: 'Show all',
    credit: 'Data &amp; films: <a href="https://neptanctudastar.abtk.hu/en/dances" target="_blank" rel="noopener">Néptánc Tudástár</a>, HUN-REN BTK Institute for Musicology. 1914 borders: <a href="https://histogis.acdh.oeaw.ac.at/" target="_blank" rel="noopener">HistoGIS</a> (ÖAW, CC BY 4.0). Map data: Natural Earth, GeoNames.',
    panelLabel: 'Village dances',
    close: 'Close',
    playerLabel: 'Dance film',
    closeVideo: 'Close video',
    villages: { one: '{n} village', other: '{n} villages' },
    danceFilms: { one: '{n} dance film', other: '{n} dance films' },
    dances: { one: '{n} dance', other: '{n} dances' },
    county: '{name} county',
    recorded: 'recorded {year}',
    collectedBy: 'Collected by {names}',
    andOthers: '{names} and {n} others',
    noVideo: 'No video',
    play: 'Play {name} on YouTube',
  },
  hu: {
    title: 'Magyar néptánctérkép',
    description: 'A történelmi Magyar Királyság falusi néptáncai a Néptánc Tudástár archív filmjeivel.',
    lede: 'Az egykori Magyar Királyság falusi táncai, az 1930-as évektől terepen filmezve.',
    mapLabel: 'A falusi néptáncok térképe',
    sidebarLabel: 'Bemutatás és szűrők',
    toggleFilters: 'Szűrők megjelenítése vagy elrejtése',
    language: 'Nyelv',
    bordersLabel: 'Határok',
    kingdom1914: 'Magyar Királyság, 1914',
    croatia: 'Horvát-Szlavónország (autonóm)',
    presentBorders: 'Mai országhatárok',
    dialectsHeading: 'Táncdialektusok',
    showAll: 'Összes',
    credit: 'Adatok és filmek: <a href="https://neptanctudastar.abtk.hu/hu/dances" target="_blank" rel="noopener">Néptánc Tudástár</a>, HUN-REN BTK Zenetudományi Intézet. 1914-es határok: <a href="https://histogis.acdh.oeaw.ac.at/" target="_blank" rel="noopener">HistoGIS</a> (ÖAW, CC BY 4.0). Térképadatok: Natural Earth, GeoNames.',
    panelLabel: 'A falu táncai',
    close: 'Bezárás',
    playerLabel: 'Táncfilm',
    closeVideo: 'Videó bezárása',
    villages: { one: '{n} falu', other: '{n} falu' },
    danceFilms: { one: '{n} táncfilm', other: '{n} táncfilm' },
    dances: { one: '{n} tánc', other: '{n} tánc' },
    county: '{name} vármegye',
    recorded: 'felvétel: {year}',
    collectedBy: 'Gyűjtötte: {names}',
    andOthers: '{names} és további {n} gyűjtő',
    noVideo: 'Nincs videó',
    play: '{name} lejátszása a YouTube-on',
  },
} satisfies Record<Lang, Record<string, string | Plural>>;

type Strings = typeof STRINGS.en;
type TextKey = { [K in keyof Strings]: Strings[K] extends string ? K : never }[keyof Strings];
type PluralKey = { [K in keyof Strings]: Strings[K] extends Plural ? K : never }[keyof Strings];

const COUNTRIES: Record<Lang, Record<string, string>> = {
  en: {
    HUN: 'Hungary', ROU: 'Romania', SVK: 'Slovakia', UKR: 'Ukraine', SRB: 'Serbia',
    HRV: 'Croatia', AUT: 'Austria', SVN: 'Slovenia', POL: 'Poland', MDA: 'Moldova',
  },
  hu: {
    HUN: 'Magyarország', ROU: 'Románia', SVK: 'Szlovákia', UKR: 'Ukrajna', SRB: 'Szerbia',
    HRV: 'Horvátország', AUT: 'Ausztria', SVN: 'Szlovénia', POL: 'Lengyelország', MDA: 'Moldova',
  },
};

/** Archive dialect names (English catalogue) → Hungarian dance-dialect names. */
const DIALECTS_HU: Record<string, string> = {
  'Upper Tisza': 'Felső-Tisza vidék',
  'Lower Tisza': 'Alsó-Tisza vidék',
  'West Palóc': 'Nyugati palóc',
  'East Palóc': 'Keleti palóc',
  'South Dunántúl': 'Dél-Dunántúl',
  'East Dunántúl': 'Kelet-Dunántúl',
  'West and Middle Dunántúl': 'Nyugat- és Közép-Dunántúl',
  'Maros–Küküllő': 'Maros–Küküllő vidék',
  'Upper Maros': 'Felső-Maros vidék',
  'Kalocsa region': 'Kalocsa vidéke',
  'Kiskunság, Solt–Tápió region': 'Kiskunság, Solt–Tápió vidéke',
  'north east former Upper Hungary': 'északkeleti Felvidék',
  'north east': 'északkelet',
  'north west': 'északnyugat',
  'Gyimes Csángó': 'Gyimesi csángó',
  'Moldavian Csángó': 'Moldvai csángó',
  'Bukovinian Székely': 'Bukovinai székely',
  'Slavonian': 'Szlavóniai',
};

/** Archive dance types → Hungarian (en) or English (hu → en, for the few the archive left in Hungarian). */
const TYPES: Record<Lang, Record<string, string>> = {
  hu: {
    'dance with implement': 'eszközös tánc',
    'circle dance': 'körtánc',
    'chain dance': 'lánctánc',
    'urban origin': 'városi eredetű',
    'old layer couple dance': 'régi rétegű páros tánc',
    'dance with acting': 'dramatikus tánc',
    'ritual': 'szokástánc',
    "man's dance": 'férfitánc',
  },
  en: {
    'balkáni eredetű': 'Balkan origin',
    'gyermekjáték': "children's game",
    'népi játék': 'folk game',
  },
};

let current: Lang = 'en';

export const getLang = (): Lang => current;
export const setLang = (lang: Lang): void => { current = lang; };
export const isLang = (s: unknown): s is Lang => LANGS.includes(s as Lang);

/** Preferred language: an explicit choice, else Hungarian for Hungarian-speaking browsers, else English. */
export function detectLang(saved: string | null, browser: readonly string[]): Lang {
  if (isLang(saved)) return saved;
  return browser.some((l) => l.toLowerCase().split('-')[0] === 'hu') ? 'hu' : 'en';
}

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

export const countryName = (iso3: string): string => COUNTRIES[current][iso3] ?? iso3;

const capitalise = (s: string) => s.charAt(0).toLocaleUpperCase('hu') + s.slice(1);

/** Dialect name in the current language, capitalised (archive names are often lower-case). */
export const displayDialect = (name: string): string =>
  capitalise(current === 'hu' ? DIALECTS_HU[name] ?? name : name);

export const displayType = (type: string): string => TYPES[current][type.toLocaleLowerCase('hu')] ?? type;

export const archiveBase = (): string => `https://neptanctudastar.abtk.hu/${current}/dances`;
