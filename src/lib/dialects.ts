/**
 * The three Hungarian dance dialects (Martin György's classification) and their sub-regions.
 *
 * The archive tags each film with one of its own dialect names; `tags` lists which archive names
 * make up each sub-region. Villages whose films carry no dialect at all are "isolates".
 */
import type { DanceRecord, Village } from '../types';

export interface Subregion {
  id: string;
  en: string;
  hu: string;
  ro: string;
  es: string;
  tags: string[];
}
export interface DialectGroup {
  id: string;
  en: string;
  hu: string;
  ro: string;
  es: string;
  subs: Subregion[];
}

const sub = (id: string, en: string, hu: string, ro: string, es: string, tags: string[] = [en]): Subregion => ({
  id,
  en,
  hu,
  ro,
  es,
  tags,
});

export const DIALECT_GROUPS: DialectGroup[] = [
  {
    id: 'west',
    en: 'Danubian dialect',
    hu: 'Dunai táncdialektus',
    ro: 'Dialectul dunărean',
    es: 'Dialecto danubiano',
    subs: [
      sub(
        'north-west',
        'North-west (West Palóc)',
        'Északnyugati (nyugati palóc)',
        'Nord-vest (paloți de vest)',
        'Noroeste (palóc occidental)',
        ['West Palóc', 'north west'],
      ),
      sub('csallokoz', 'Csallóköz, Szigetköz', 'Csallóköz, Szigetköz', 'Csallóköz, Szigetköz', 'Csallóköz, Szigetköz'),
      sub('rabakoz', 'Rábaköz', 'Rábaköz', 'Rábaköz', 'Rábaköz'),
      sub(
        'west-middle-dunantul',
        'West and Middle Dunántúl',
        'Nyugat- és Közép-Dunántúl',
        'Transdanubia de Vest și Centrală',
        'Transdanubia occidental y central',
      ),
      sub('south-dunantul', 'South Dunántúl', 'Dél-Dunántúl', 'Transdanubia de Sud', 'Transdanubia meridional', [
        'South Dunántúl',
        'Somogy',
      ]),
      sub('east-dunantul', 'East Dunántúl', 'Kelet-Dunántúl', 'Transdanubia de Est', 'Transdanubia oriental', [
        'East Dunántúl',
        'Slavonian',
      ]),
      sub('kalocsa', 'Kalocsa region', 'Kalocsa-vidék', 'Regiunea Kalocsa', 'Región de Kalocsa'),
      sub(
        'kiskunsag',
        'Kiskunság, Solt and Tápió region',
        'Kiskunság, Solt és Tápió-vidék',
        'Kiskunság, regiunea Solt și Tápió',
        'Kiskunság, región de Solt y Tápió',
        ['Kiskunság, Solt–Tápió region'],
      ),
    ],
  },
  {
    id: 'central',
    en: 'Tisza dialect',
    hu: 'Tiszai táncdialektus',
    ro: 'Dialectul Tisei',
    es: 'Dialecto del Tisza',
    subs: [
      sub('upper-tisza', 'Upper Tisza', 'Felső-Tisza-vidék', 'Tisa Superioară', 'Alto Tisza'),
      sub(
        'north-east',
        'North-east Upper Hungary',
        'Északkeleti Felvidék',
        'Nord-estul Ungariei de Sus',
        'Noreste de la Alta Hungría',
        ['north east former Upper Hungary', 'north east'],
      ),
      sub(
        'east-paloc',
        'East Palóc and Matyó',
        'Keleti palócok és matyók',
        'Paloți de est și matyó',
        'Palóc oriental y matyó',
        ['East Palóc'],
      ),
      sub('nagykunsag', 'Nagykunság, Jászság', 'Nagykunság, Jászság', 'Nagykunság, Jászság', 'Nagykunság, Jászság'),
      sub(
        'lower-tisza',
        'South Alföld, Lower Tisza',
        'Dél-Alföld, Alsó-Tisza-vidék',
        'Sudul Câmpiei Mari, Tisa Inferioară',
        'Sur de la Gran Llanura, Bajo Tisza',
        ['Lower Tisza'],
      ),
    ],
  },
  {
    id: 'east',
    en: 'Transylvanian dialect',
    hu: 'Erdélyi táncdialektus',
    ro: 'Dialectul transilvănean',
    es: 'Dialecto de Transilvania',
    subs: [
      sub('kalotaszeg', 'Kalotaszeg', 'Kalotaszeg', 'Țara Călatei', 'Kalotaszeg'),
      sub('mezoseg', 'Mezőség', 'Mezőség', 'Câmpia Transilvaniei', 'Mezőség'),
      sub(
        'maros-kukullo',
        'Maros–Küküllő region',
        'Maros–Küküllő-vidék',
        'Regiunea Mureș–Târnave',
        'Región de Maros–Küküllő',
        ['Maros–Küküllő'],
      ),
      sub('marosszek', 'Marosszék', 'Marosszék', 'Scaunul Mureș', 'Marosszék', ['Marosszék', 'Upper Maros']),
      sub('szekelyfold', 'Székelyföld', 'Székelyföld', 'Ținutul Secuiesc', 'Tierra de los sículos'),
      sub('gyimes', 'Gyimes Csángó', 'Gyimesi csángók', 'Ceangăii din Ghimeș', 'Csángó de Gyimes'),
      sub('bukovina', 'Bukovinian Székely', 'Bukovinai székelység', 'Secuii din Bucovina', 'Sículos de Bucovina'),
      sub('moldva', 'Moldavian Csángó', 'Moldvai csángók', 'Ceangăii din Moldova', 'Csángó de Moldavia'),
    ],
  },
];

/** Filter value for villages none of whose films has a dialect. */
export const ISOLATES = 'isolates';
export const ISOLATES_NAME = {
  en: 'Unclassified villages',
  hu: 'Besorolatlan falvak',
  ro: 'Sate neclasificate',
  es: 'Pueblos sin clasificar',
} as const;

const BY_TAG = new Map(DIALECT_GROUPS.flatMap((g) => g.subs.flatMap((s) => s.tags.map((tag) => [tag, s.id] as const))));
const BY_ID = new Map(DIALECT_GROUPS.flatMap((g) => g.subs.map((s) => [s.id, s] as const)));
const GROUP_OF = new Map(DIALECT_GROUPS.flatMap((g) => g.subs.map((s) => [s.id, g] as const)));

/** Sub-region id of an archive dialect name, or null for an unknown one. */
export const subregionOf = (tag: string): string | null => BY_TAG.get(tag) ?? null;
export const subregion = (id: string): Subregion | undefined => BY_ID.get(id);
export const groupOf = (id: string): DialectGroup | undefined => GROUP_OF.get(id);

const mapDance = (d: DanceRecord): DanceRecord => ({ ...d, dialect: d.dialect ? subregionOf(d.dialect) : null });

/**
 * Villages with their films' and their own archive dialect names replaced by sub-region ids
 * (duplicates merged, first-seen order kept). An archive name no sub-region lists is dropped.
 */
export function toSubregions(villages: Village[]): Village[] {
  return villages.map((v) => {
    const ids = v.dialects.map(subregionOf).filter((x): x is string => x !== null);
    return { ...v, dialects: [...new Set(ids)], dances: v.dances.map(mapDance) };
  });
}
