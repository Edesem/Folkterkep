import { describe, expect, it } from 'vitest';
import { capitalise, splitFirstWord } from '../src/lib/text';

describe('capitalise', () => {
  it('upper-cases the first letter with Hungarian rules and keeps the rest', () => {
    expect(capitalise('legényes')).toBe('Legényes');
    expect(capitalise('ördöngös')).toBe('Ördöngös');
    expect(capitalise('csárdás DUO')).toBe('Csárdás DUO');
    expect(capitalise('')).toBe('');
  });
});

describe('splitFirstWord', () => {
  it('splits after the first word, keeping the space with the rest', () => {
    expect(splitFirstWord('Erdélyi táncdialektus')).toEqual(['Erdélyi', ' táncdialektus']);
    expect(splitFirstWord('Transylvanian dialect')).toEqual(['Transylvanian', ' dialect']);
    expect(splitFirstWord('Kalotaszeg')).toEqual(['Kalotaszeg', '']);
  });
});
