export interface DanceRecord {
  id: string;
  name: string;
  year: number | null;
  dialect: string | null;
  type: string | null;
  youtube: string | null;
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
