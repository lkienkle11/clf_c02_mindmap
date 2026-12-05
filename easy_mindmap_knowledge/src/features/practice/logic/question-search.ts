import { fold } from './text-fold';

export function searchQuestions(items: readonly { position: number; text: string }[], query: string): number[] {
  const needle = fold(query.trim());
  if (!needle) return items.map((item) => item.position);
  const number = /^(cau\s*)?(\d+)$/.exec(needle);
  const matches: number[] = [];
  const seen = new Set<number>();
  const add = (position: number) => { if (!seen.has(position)) { seen.add(position); matches.push(position); } };
  if (number) items.filter((item) => item.position === Number(number[2]) - 1).forEach((item) => add(item.position));
  items.filter((item) => fold(item.text).includes(needle)).forEach((item) => add(item.position));
  return matches;
}
