/** Folds Vietnamese text to lowercase ASCII without diacritics for case- and accent-insensitive matching. */
export function fold(text: string): string {
  return text.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');
}

/** Filters lessons by title using folded substring matching while keeping the original order. */
export function filterLessons<T extends { title: string }>(lessons: readonly T[], query: string): T[] {
  const needle = fold(query.trim());
  if (!needle) return [...lessons];
  return lessons.filter((lesson) => fold(lesson.title).includes(needle));
}

/**
 * Returns the `[start, end]` character range in the original `title` matching `query` after folding,
 * or `null` when `query` is blank or absent.
 */
export function matchRange(title: string, query: string): [start: number, end: number] | null {
  const needle = fold(query.trim());
  if (!needle) return null;

  let normalized = '';
  const offsets: number[] = [];
  for (let offset = 0; offset < title.length; ) {
    const cp = title.codePointAt(offset);
    if (cp === undefined) break;
    const char = String.fromCodePoint(cp);
    const folded = fold(char);
    for (let i = 0; i < folded.length; i++) offsets.push(offset);
    normalized += folded;
    offset += char.length;
  }
  offsets.push(title.length);

  const match = normalized.indexOf(needle);
  if (match === -1) return null;
  return [offsets[match], offsets[match + needle.length]];
}

/** Returns the index of the last lesson starting at or above `scrollTop + viewport * 0.25`, or `0`. */
export function spyLesson(tops: readonly number[], scrollTop: number, viewport: number): number {
  const boundary = scrollTop + viewport * 0.25;
  let current = 0;
  for (let i = 0; i < tops.length; i++) {
    if (tops[i] <= boundary) current = i;
  }
  return current;
}
