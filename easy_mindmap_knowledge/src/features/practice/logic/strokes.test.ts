import { describe, expect, it } from 'vitest';
import { normalisePoint, strokeHit, thinStroke } from './strokes';

describe('strokes', () => {
  it('normalises both coordinates by width', () => {
    expect(normalisePoint(200, 100, 400)).toEqual([0.5, 0.25]);
  });
  it('keeps the first and last points while thinning', () => {
    expect(thinStroke([[0, 0], [0.001, 0], [0.002, 0]])).toEqual([[0, 0], [0.002, 0]]);
  });
  it('hit tests distance to segments', () => {
    const stroke = { points: [[0, 0], [1, 0]] as [number, number][] };
    expect(strokeHit(stroke, [0.5, 0], 0.01)).toBe(true);
    expect(strokeHit(stroke, [0.5, 0.1], 0.01)).toBe(false);
  });
});
