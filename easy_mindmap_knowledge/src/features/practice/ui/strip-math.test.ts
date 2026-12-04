import { describe, expect, it } from 'vitest';
import { magnifyScale, slotAt } from './strip-math';

describe('slotAt', () => {
  it.each([
    [0, 0],
    [999.9, 64],
    [-5, 0],
    [1200, 64],
  ])('maps x = %s to slot %s on a 65-question strip', (x, expected) => {
    expect(slotAt(x, 1000, 65)).toBe(expected);
  });

  it('targets every slot across 114 questions at 960px', () => {
    for (let index = 0; index < 114; index += 1) {
      expect(slotAt((index + 0.5) * 896 / 114, 896, 114)).toBe(index);
    }
  });
});

describe('magnifyScale', () => {
  it('falls from 1.8 to 1 over three slots', () => {
    expect(magnifyScale(0)).toBe(1.8);
    expect(magnifyScale(3)).toBe(1);
    expect(magnifyScale(4)).toBe(1);

    for (let distance = 0.25; distance < 3; distance += 0.25) {
      expect(magnifyScale(distance)).toBeLessThan(magnifyScale(distance - 0.25));
      expect(magnifyScale(distance)).toBeGreaterThan(1);
    }
  });
});
