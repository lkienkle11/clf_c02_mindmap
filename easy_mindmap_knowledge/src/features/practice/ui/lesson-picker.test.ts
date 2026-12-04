// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { filterLessons, fold, matchRange, spyLesson } from './lesson-picker';

describe('fold', () => {
  it('folds Vietnamese diacritics, case, and đ to plain lowercase ASCII', () => {
    expect(fold('Vùng Đông')).toBe('vung dong');
    expect(fold('Đám mây AWS')).toBe('dam may aws');
  });
});

describe('filterLessons', () => {
  const list = [
    { id: 'l1', title: 'Vùng và AZ' },
    { id: 'l2', title: 'Edge' },
    { id: 'l3', title: 'Định tuyến vùng' },
  ];

  it('filters case- and diacritic-insensitively while preserving order', () => {
    expect(filterLessons(list, 'vung')).toEqual([
      { id: 'l1', title: 'Vùng và AZ' },
      { id: 'l3', title: 'Định tuyến vùng' },
    ]);
  });

  it('returns all lessons when the query is blank', () => {
    expect(filterLessons(list, '  ')).toEqual(list);
  });
});

describe('matchRange', () => {
  it('returns the original character range for the matched substring', () => {
    expect(matchRange('Vùng và AZ', 'vung')).toEqual([0, 4]);
    expect(matchRange('Định tuyến vùng', 'vung')).toEqual([11, 15]);
    expect(matchRange('Vùng Đông', 'dong')).toEqual([5, 9]);
  });

  it('returns null when the query is blank or does not match', () => {
    expect(matchRange('Vùng và AZ', '   ')).toBeNull();
    expect(matchRange('Vùng và AZ', 'edge')).toBeNull();
  });
});

describe('spyLesson', () => {
  it('returns the last lesson starting at or above scrollTop + 25% of viewport', () => {
    const tops = [0, 500, 1200];
    expect(spyLesson(tops, 0, 800)).toBe(0);
    expect(spyLesson(tops, 400, 800)).toBe(1);
    expect(spyLesson(tops, 2000, 800)).toBe(2);
  });

  it('returns 0 when tops is empty or no lesson has reached the boundary', () => {
    expect(spyLesson([], 0, 800)).toBe(0);
    expect(spyLesson([300, 900], 0, 800)).toBe(0);
  });
});
