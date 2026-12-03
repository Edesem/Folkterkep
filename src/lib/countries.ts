/**
 * The present-day countries the archive's villages are in, keyed by the ISO alpha-3 code the
 * archive uses. One table for the app (country names) and the pipeline (GeoNames codes).
 */
export interface Country {
  /** ISO alpha-2 code, as GeoNames uses. */
  iso2: string;
  en: string;
  hu: string;
  ro: string;
  es: string;
  /** Whether the pipeline downloads this country's GeoNames dump to geocode villages. */
  geonames: boolean;
}

export const COUNTRIES: Readonly<Record<string, Country>> = {
  HUN: { iso2: 'HU', en: 'Hungary', hu: 'Magyarország', ro: 'Ungaria', es: 'Hungría', geonames: true },
  ROU: { iso2: 'RO', en: 'Romania', hu: 'Románia', ro: 'România', es: 'Rumanía', geonames: true },
  SVK: { iso2: 'SK', en: 'Slovakia', hu: 'Szlovákia', ro: 'Slovacia', es: 'Eslovaquia', geonames: true },
  UKR: { iso2: 'UA', en: 'Ukraine', hu: 'Ukrajna', ro: 'Ucraina', es: 'Ucrania', geonames: true },
  SRB: { iso2: 'RS', en: 'Serbia', hu: 'Szerbia', ro: 'Serbia', es: 'Serbia', geonames: true },
  HRV: { iso2: 'HR', en: 'Croatia', hu: 'Horvátország', ro: 'Croația', es: 'Croacia', geonames: true },
  AUT: { iso2: 'AT', en: 'Austria', hu: 'Ausztria', ro: 'Austria', es: 'Austria', geonames: true },
  SVN: { iso2: 'SI', en: 'Slovenia', hu: 'Szlovénia', ro: 'Slovenia', es: 'Eslovenia', geonames: true },
  POL: { iso2: 'PL', en: 'Poland', hu: 'Lengyelország', ro: 'Polonia', es: 'Polonia', geonames: false },
  MDA: { iso2: 'MD', en: 'Moldova', hu: 'Moldova', ro: 'Republica Moldova', es: 'Moldavia', geonames: false },
  CZE: { iso2: 'CZ', en: 'Czechia', hu: 'Csehország', ro: 'Cehia', es: 'Chequia', geonames: false },
};

/** A country by its alpha-3 code, or undefined for one not in the table. */
export const countryOf = (iso3: string): Country | undefined =>
  Object.hasOwn(COUNTRIES, iso3) ? COUNTRIES[iso3] : undefined;

/** ISO alpha-2 code for an alpha-3 one, or undefined for one not in the table. */
export const iso2Of = (iso3: string): string | undefined => countryOf(iso3)?.iso2;

/** Alpha-2 codes of the GeoNames dumps the pipeline geocodes against. */
export const GEONAMES_COUNTRIES: readonly string[] = Object.values(COUNTRIES)
  .filter((c) => c.geonames)
  .map((c) => c.iso2);
