import { describe, expect, it } from 'vitest';
import { searchQuestions } from './question-search';

describe('searchQuestions', () => {
  const items = [
    { position: 0, text: 'Amazon S3 bucket 12' },
    { position: 1, text: 'phân quyền' },
    { position: 11, text: 'Question 12' },
  ];

  it.each(['12', 'Câu 12', 'cau 12'])('puts the numbered question first for %s', (query) => {
    expect(searchQuestions(items, query)[0]).toBe(11);
  });
  it('matches text without case or accents', () => {
    expect(searchQuestions(items, 's3')).toEqual([0]);
    expect(searchQuestions(items, 'BUCKET')).toEqual([0]);
    expect(searchQuestions(items, 'phan quyen')).toEqual([1]);
  });
  it('returns all positions for an empty query', () => {
    expect(searchQuestions(items, '  ')).toEqual([0, 1, 11]);
  });
  it('returns text matches when the number is absent', () => {
    expect(searchQuestions([{ position: 0, text: 'uses 99' }], '99')).toEqual([0]);
  });
  it('does not duplicate number and text matches', () => {
    expect(searchQuestions(items, '12')).toEqual([11, 0]);
  });
});
