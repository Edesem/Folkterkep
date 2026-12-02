/** First letter upper-cased with Hungarian rules (archive names are often lower case: "legényes"). */
export const capitalise = (s: string): string => s.charAt(0).toLocaleUpperCase('hu') + s.slice(1);
