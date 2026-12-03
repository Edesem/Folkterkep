export interface DanceRecord {
  id: string;
  name: string;
  year: number | null;
  dialect: string | null;
  type: string | null;
  youtube: string | null;
  /** `true` when the archive types the film as a sound film; absent otherwise. Sound films whose id ends in "+" may lack it. */
  sound?: true;
  collectors: string[];
}

export interface Village {
  id: string;
  /** Hungarian name. */
  hu: string;
  /** Present-day official name. */
  local: string;
  /** Historical county. */
  county: string;
  /** ISO alpha-3 code of the present-day country. */
  country: string;
  lat: number;
  lon: number;
  dialects: string[];
  dances: DanceRecord[];
}

/* ---------- generated map data (public/data, written by scripts/) ---------- */

export interface Feature<P, G = unknown> {
  type: 'Feature';
  properties: P;
  geometry: G;
}
export interface FeatureCollection<P, G = unknown> {
  type: 'FeatureCollection';
  features: Feature<P, G>[];
}
export interface PointGeometry {
  type: 'Point';
  coordinates: [number, number];
}

/** dialects.geojson (scripts/build-regions.ts): a main dialect has no `group`, a sub-region names its main dialect. */
export interface RegionProps {
  dialect: string;
  villages: number;
  label: [number, number];
  color: number;
  group?: string;
}
/** cities.geojson (scripts/fetch-geodata.ts). */
export interface CityProps {
  name: string;
  local: string;
  /** English name, for cities outside the kingdom (Vienna): the English page uses it. */
  en?: string;
  /** Romanian and Spanish names of a city outside the kingdom (Viena); the English one when missing. */
  ro?: string;
  es?: string;
  pop: number;
}
/** river-labels.geojson (scripts/lib/rivers.ts). */
export interface RiverLabelProps {
  name: string;
  local: string | null;
  major: boolean;
}
