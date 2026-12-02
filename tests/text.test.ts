import { describe, expect, it } from 'vitest';
import { capitalise } from '../src/lib/text';

describe('capitalise', () => {
  it('upper-cases the first letter with Hungarian rules and keeps the rest', () => {
    expect(capitalise('legényes')).toBe('Legényes');
    expect(capitalise('ördöngös')).toBe('Ördöngös');
    expect(capitalise('csárdás DUO')).toBe('Csárdás DUO');
    expect(capitalise('')).toBe('');
  });
});
