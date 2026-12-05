/** Folds Vietnamese text to lowercase ASCII without diacritics for case- and accent-insensitive matching. */
export function fold(text: string): string {
  return text.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');
}
