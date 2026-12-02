/** First letter upper-cased with Hungarian rules (archive names are often lower case: "legényes"). */
export const capitalise = (s: string): string => s.charAt(0).toLocaleUpperCase('hu') + s.slice(1);

/** A name split after its first word, the rest keeping its leading space: "Erdélyi táncdialektus" → ["Erdélyi", " táncdialektus"]. */
export const splitFirstWord = (s: string): [string, string] => {
  const i = s.indexOf(' ');
  return i < 0 ? [s, ''] : [s.slice(0, i), s.slice(i)];
};
