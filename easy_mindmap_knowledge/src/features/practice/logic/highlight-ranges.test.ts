import { describe, expect, it } from 'vitest';
import { mergeRanges, removeRangeAt, splitByRanges } from './highlight-ranges';

describe('highlight ranges', () => {
  it('merges overlapping and touching ranges', () => {
    expect(mergeRanges([{ part: 'stem', start: 2, end: 5 }, { part: 'stem', start: 4, end: 8 }])).toEqual([{ part: 'stem', start: 2, end: 8 }]);
    expect(mergeRanges([{ part: 'stem', start: 2, end: 5 }, { part: 'stem', start: 5, end: 7 }])).toEqual([{ part: 'stem', start: 2, end: 7 }]);
  });
  it('keeps different parts separate and drops empty ranges', () => {
    expect(mergeRanges([{ part: 'stem', start: 2, end: 5 }, { part: 'a', start: 2, end: 5 }, { part: 'a', start: 4, end: 4 }])).toEqual([{ part: 'a', start: 2, end: 5 }, { part: 'stem', start: 2, end: 5 }]);
  });
  it('removes the range containing an offset', () => {
    expect(removeRangeAt([{ part: 'stem', start: 2, end: 8 }], 'stem', 3)).toEqual([]);
  });
  it('removes the entire merged range containing an offset', () => {
    expect(removeRangeAt([{ part: 'stem', start: 2, end: 5 }, { part: 'stem', start: 4, end: 8 }], 'stem', 3)).toEqual([]);
  });
  it('splits text into marked and unmarked segments', () => {
    expect(splitByRanges('abcdef', [{ part: 'stem', start: 1, end: 3 }], 'stem')).toEqual([
      { text: 'a', marked: false, start: 0 }, { text: 'bc', marked: true, start: 1 }, { text: 'def', marked: false, start: 3 },
    ]);
  });
});
