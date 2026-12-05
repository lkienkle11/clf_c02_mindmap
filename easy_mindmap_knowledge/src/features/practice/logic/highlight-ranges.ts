import type { HighlightRange } from '../../../persistence/records';

export function mergeRanges(ranges: readonly HighlightRange[]): HighlightRange[] {
  const sorted = ranges.filter((range) => range.start < range.end).map((range) => ({ ...range }))
    .sort((a, b) => a.part < b.part ? -1 : a.part > b.part ? 1 : a.start - b.start);
  const merged: HighlightRange[] = [];
  for (const range of sorted) {
    const last = merged[merged.length - 1];
    if (last && last.part === range.part && range.start <= last.end) last.end = Math.max(last.end, range.end);
    else merged.push(range);
  }
  return merged;
}

export function removeRangeAt(ranges: readonly HighlightRange[], part: string, offset: number): HighlightRange[] {
  return mergeRanges(ranges).filter((range) => range.part !== part || offset < range.start || offset >= range.end);
}

export function splitByRanges(text: string, ranges: readonly HighlightRange[], part: string): { text: string; marked: boolean; start: number }[] {
  const segments: { text: string; marked: boolean; start: number }[] = [];
  let cursor = 0;
  for (const range of mergeRanges(ranges).filter((range) => range.part === part)) {
    const start = Math.max(0, Math.min(text.length, range.start));
    const end = Math.max(0, Math.min(text.length, range.end));
    if (cursor < start) segments.push({ text: text.slice(cursor, start), marked: false, start: cursor });
    if (start < end) segments.push({ text: text.slice(start, end), marked: true, start });
    cursor = Math.max(cursor, end);
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor), marked: false, start: cursor });
  return segments;
}
