import { describe, it, expect } from 'vitest';
import { contrastRatio } from './contrast';

describe('contrastRatio', () => {
  it('gives 21:1 for black on white', () => {
    expect(Math.abs(contrastRatio('#000000', '#ffffff') - 21)).toBeLessThan(0.01);
  });

  it('gives 1:1 for identical colours', () => {
    expect(Math.abs(contrastRatio('#ffffff', '#ffffff') - 1)).toBeLessThan(0.01);
  });

  it('gives the same ratio whichever colour is passed first', () => {
    expect(contrastRatio('#1d4ed8', '#ffffff')).toBe(contrastRatio('#ffffff', '#1d4ed8'));
  });
});
