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
  tags: string[];
}
export interface DialectGroup {
  id: string;
  en: string;
  hu: string;
  subs: Subregion[];
}

const sub = (id: string, en: string, hu: string, tags: string[] = [en]): Subregion => ({ id, en, hu, tags });

export const DIALECT_GROUPS: DialectGroup[] = [
  {
    id: 'west',
    en: 'Danubian dialect',
    hu: 'Dunai táncdialektus',
    subs: [
      sub('north-west', 'North-west (West Palóc)', 'Északnyugati (nyugati palóc)', ['West Palóc', 'north west']),
      sub('csallokoz', 'Csallóköz, Szigetköz', 'Csallóköz, Szigetköz'),
      sub('rabakoz', 'Rábaköz', 'Rábaköz'),
      sub('west-middle-dunantul', 'West and Middle Dunántúl', 'Nyugat- és Közép-Dunántúl'),
      sub('south-dunantul', 'South Dunántúl', 'Dél-Dunántúl', ['South Dunántúl', 'Somogy']),
      sub('east-dunantul', 'East Dunántúl', 'Kelet-Dunántúl', ['East Dunántúl', 'Slavonian']),
      sub('kalocsa', 'Kalocsa region', 'Kalocsa-vidék'),
      sub('kiskunsag', 'Kiskunság, Solt and Tápió region', 'Kiskunság, Solt és Tápió-vidék', [
        'Kiskunság, Solt–Tápió region',
      ]),
    ],
  },
  {
    id: 'central',
    en: 'Tisza dialect',
    hu: 'Tiszai táncdialektus',
    subs: [
      sub('upper-tisza', 'Upper Tisza', 'Felső-Tisza-vidék'),
      sub('north-east', 'North-east Upper Hungary', 'Északkeleti Felvidék', [
        'north east former Upper Hungary',
        'north east',
      ]),
      sub('east-paloc', 'East Palóc and Matyó', 'Keleti palócok és matyók', ['East Palóc']),
      sub('nagykunsag', 'Nagykunság, Jászság', 'Nagykunság, Jászság'),
      sub('lower-tisza', 'South Alföld, Lower Tisza', 'Dél-Alföld, Alsó-Tisza-vidék', ['Lower Tisza']),
    ],
  },
  {
    id: 'east',
    en: 'Transylvanian dialect',
    hu: 'Erdélyi táncdialektus',
    subs: [
      sub('kalotaszeg', 'Kalotaszeg', 'Kalotaszeg'),
      sub('mezoseg', 'Mezőség', 'Mezőség'),
      sub('maros-kukullo', 'Maros–Küküllő region', 'Maros–Küküllő-vidék', ['Maros–Küküllő']),
      sub('marosszek', 'Marosszék', 'Marosszék', ['Marosszék', 'Upper Maros']),
      sub('szekelyfold', 'Székelyföld', 'Székelyföld'),
      sub('gyimes', 'Gyimes Csángó', 'Gyimesi csángók'),
      sub('bukovina', 'Bukovinian Székely', 'Bukovinai székelység'),
      sub('moldva', 'Moldavian Csángó', 'Moldvai csángók'),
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
