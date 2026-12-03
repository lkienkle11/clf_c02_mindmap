// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';

const text = readFileSync('public/theme-boot.js', 'utf8');

afterEach(() => {
  delete document.documentElement.dataset.theme;
  vi.unstubAllGlobals();
});

describe('theme boot script', () => {
  it.each([
    ['dark', false, 'dark'],
    ['light', true, 'light'],
    ['system', true, 'dark'],
    ['system', false, 'light'],
    [null, true, 'dark'],
    [null, false, 'light'],
    ['unknown', true, 'dark'],
  ] as const)('applies mirror %s with prefersDark=%s as %s', (mirror, prefersDark, expected) => {
    vi.stubGlobal('localStorage', { getItem: (key: string) => key === 'theme' ? mirror : null });
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(prefers-color-scheme: dark)' && prefersDark,
    }));

    new Function(text)();

    expect(document.documentElement.dataset.theme).toBe(expected);
  });

  it.each([[true, 'dark'], [false, 'light']] as const)(
    'follows the OS with prefersDark=%s if localStorage throws',
    (prefersDark, expected) => {
      vi.stubGlobal('localStorage', {
        getItem() { throw new Error('storage unavailable'); },
      });
      vi.stubGlobal('matchMedia', () => ({ matches: prefersDark }));

      new Function(text)();

      expect(document.documentElement.dataset.theme).toBe(expected);
    },
  );

  it('defaults to light when matchMedia is unavailable', () => {
    vi.stubGlobal('localStorage', { getItem: () => null });
    vi.stubGlobal('matchMedia', undefined);

    new Function(text)();

    expect(document.documentElement.dataset.theme).toBe('light');
  });
});
