import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { contrastRatio, readThemeTokens } from './contrast';

const css = readFileSync(join(process.cwd(), 'src', 'ui', 'tokens.css'), 'utf8');
const themes = readThemeTokens(css);

// Pairs are [foreground, background]: the token names without the `--color-` prefix.
const TEXT_PAIRS: [string, string][] = [
  ['highlight-foreground', 'highlight'],
  ['foreground', 'background'],
  ['surface-foreground', 'surface'],
  ['muted-foreground', 'surface'],
  ['muted-foreground', 'background'],
  ['primary', 'surface'],
  ['primary-foreground', 'primary'],
  ['danger', 'surface'],
  ['danger-foreground', 'danger'],
  ['report-foreground', 'report'],
  ['leaf-done-ink', 'leaf-done-soft'],
  ['leaf-next-ink', 'leaf-next-soft'],
  ['leaf-locked-ink', 'leaf-locked-soft'],
  ['leaf-review-ink', 'leaf-review-soft'],
  ['tier-foreground', 'tier'],
];

describe('highlight colours', () => {
  it('uses the same yellow and dark text in both themes', () => {
    const lightBlock = css.match(/:root\s*\{([^}]*)\}/)?.[1] ?? '';
    const darkBlock = css.match(/:root\[data-theme='dark'\]\s*\{([^}]*)\}/)?.[1] ?? '';
    const value = (block: string, name: string) =>
      block.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1].trim();
    expect(value(lightBlock, 'highlight')).toBe('#fde047');
    expect(value(darkBlock, 'highlight')).toBe(value(lightBlock, 'highlight'));
    expect(value(lightBlock, 'highlight-foreground')).toBe('#1c1917');
    expect(value(darkBlock, 'highlight-foreground')).toBe(value(lightBlock, 'highlight-foreground'));
  });
});

const UI_PAIRS: [string, string][] = [
  ['border', 'surface'],
  ['ring', 'surface'],
  ['ring', 'background'],
];

// Dark values from spec section 1, keyed by token name without the `--color-` prefix.
const SPEC_DARK: Record<string, string> = {
  background: '#111827',
  surface: '#1f2937',
  foreground: '#f3f4f6',
  border: '#9ca3af',
  'border-subtle': '#374151',
  muted: '#374151',
  'muted-foreground': '#9ca3af',
  primary: '#60a5fa',
  'primary-foreground': '#0b1220',
  'leaf-done': '#22c55e',
  'leaf-done-soft': '#14532d',
  'leaf-done-ink': '#bbf7d0',
  'leaf-next': '#3b82f6',
  'leaf-next-soft': '#1e3a8a',
  'leaf-next-ink': '#bfdbfe',
  'leaf-locked-soft': '#374151',
  'leaf-locked-ink': '#d1d5db',
  'leaf-review-soft': '#78350f',
  'leaf-review-ink': '#fde68a',
  water: '#60a5fa',
  track: '#5b4636',
  tier: '#b45309',
  'tier-foreground': '#ffffff',
};

const SPEC_TOAST = {
  light: {
    'toast-info': '#6b7280',
    'toast-success': '#16a34a',
    'toast-warning': '#eab308',
    'toast-error': '#b91c1c',
  },
  dark: {
    'toast-info': '#9ca3af',
    'toast-success': '#22c55e',
    'toast-warning': '#facc15',
    'toast-error': '#f87171',
  },
};

describe.each(['light', 'dark'] as const)('%s theme contrast', (mode) => {
  const theme = themes[mode];

  it('keeps every text pair at 4.5:1 or more', () => {
    const failing = TEXT_PAIRS.filter(([fg, bg]) => contrastRatio(theme[fg], theme[bg]) < 4.5).map(
      ([fg, bg]) => `${fg}/${bg}`,
    );
    expect(failing, `${mode} text pairs below 4.5:1`).toEqual([]);
  });

  it('keeps every UI pair at 3:1 or more', () => {
    const failing = UI_PAIRS.filter(([fg, bg]) => contrastRatio(theme[fg], theme[bg]) < 3).map(
      ([fg, bg]) => `${fg}/${bg}`,
    );
    expect(failing, `${mode} UI pairs below 3:1`).toEqual([]);
  });

  it('defines the scrim token', () => {
    expect(theme.scrim, `${mode} scrim`).toBeDefined();
  });

  it('defines the four toast tokens with the spec section 6 values', () => {
    const actual = Object.fromEntries(Object.keys(SPEC_TOAST[mode]).map((k) => [k, theme[k]]));
    expect(actual).toEqual(SPEC_TOAST[mode]);
  });
});

describe('dark palette', () => {
  it('has every spec section 1 token with the approved value', () => {
    const actual = Object.fromEntries(Object.keys(SPEC_DARK).map((k) => [k, themes.dark[k]]));
    expect(actual).toEqual(SPEC_DARK);
  });
});

describe('toast countdown animation', () => {
  // Everything in the @theme block sits before the first :root block that follows it.
  const themeBlock = css.slice(css.indexOf('@theme {'), css.indexOf(':root'));

  it('declares the toast-countdown keyframes inside @theme', () => {
    expect(themeBlock).toMatch(
      /@keyframes toast-countdown\s*\{\s*from\s*\{\s*transform:\s*scaleX\(1\);\s*\}\s*to\s*\{\s*transform:\s*scaleX\(0\);\s*\}\s*\}/,
    );
  });

  it('declares the --animate-toast-countdown utility inside @theme', () => {
    expect(themeBlock).toMatch(/--animate-toast-countdown:\s*toast-countdown linear forwards;/);
  });
});

describe('page colours', () => {
  it('paints the page with the background and foreground tokens, so both themes use their own values', () => {
    expect(css).toMatch(/html\s*\{[^}]*background-color:\s*var\(--color-background\);[^}]*color:\s*var\(--color-foreground\);/);
  });
});

describe('theme preview colours', () => {
  const themeBlock = css.slice(css.indexOf('@theme {'), css.indexOf(':root'));
  const darkBlock = css.slice(css.indexOf(":root[data-theme='dark']"));

  const PREVIEW: [string, string][] = [
    ['--color-preview-light-canvas', '#f9fafb'],
    ['--color-preview-light-chrome', '#ffffff'],
    ['--color-preview-light-line', '#e5e7eb'],
    ['--color-preview-light-ink', '#9ca3af'],
    ['--color-preview-light-node', '#1d4ed8'],
    ['--color-preview-light-done', '#16a34a'],
    ['--color-preview-light-soft', '#dbeafe'],
    ['--color-preview-dark-canvas', '#111827'],
    ['--color-preview-dark-chrome', '#1f2937'],
    ['--color-preview-dark-line', '#374151'],
    ['--color-preview-dark-ink', '#4b5563'],
    ['--color-preview-dark-node', '#60a5fa'],
    ['--color-preview-dark-done', '#22c55e'],
    ['--color-preview-dark-soft', '#1e3a8a'],
    ['--color-preview-dot-close', '#ef4444'],
    ['--color-preview-dot-min', '#f59e0b'],
    ['--color-preview-dot-max', '#22c55e'],
  ];

  it('defines fixed preview colours that dark mode does not override', () => {
    for (const [name, value] of PREVIEW) {
      expect(themeBlock, name).toContain(`${name}: ${value};`);
      expect(darkBlock, `${name} in dark block`).not.toContain(`${name}:`);
    }
  });

  it('defines a soft primary ring for both themes', () => {
    expect(themeBlock).toContain('--color-primary-ring-soft: rgb(29 78 216 / 0.22);');
    expect(darkBlock).toContain('--color-primary-ring-soft: rgb(96 165 250 / 0.22);');
  });
});

describe('question screen tokens', () => {
  const lightBlock = css.slice(css.indexOf('@theme {'), css.indexOf(':root'));
  const darkBlock = css.slice(css.indexOf(":root[data-theme='dark']"));

  const NEW_TOKENS = [
    'header',
    'header-foreground',
    'header-muted',
    'header-inset',
    'mode-practice',
    'mode-review',
    'mode-checkpoint',
    'mode-capstone',
    'reading',
    'rail',
    'strip-pending',
    'row-selected',
    'clock-warning',
  ];

  it.each(NEW_TOKENS)('defines --color-%s in the light and dark blocks', (name) => {
    expect(lightBlock, `${name} in light block`).toMatch(new RegExp(`--color-${name}:`));
    expect(darkBlock, `${name} in dark block`).toMatch(new RegExp(`--color-${name}:`));
  });

  // [foreground, background, minimum ratio]
  const PAIRS: [string, string, number][] = [
    ['header-foreground', 'header', 4.5],
    ['header-muted', 'header', 4.5],
    ['clock-warning', 'leaf-review-soft', 4.5],
    ['clock-warning', 'surface', 4.5],
    ['strip-pending', 'rail', 3],
    ['primary', 'rail', 3],
  ];

  describe.each(['light', 'dark'] as const)('%s theme pairs', (mode) => {
    it.each(PAIRS)('%s on %s reaches %s:1', (fg, bg, min) => {
      const theme = themes[mode];
      expect(contrastRatio(theme[fg], theme[bg]), `${mode} ${fg}/${bg}`).toBeGreaterThanOrEqual(min);
    });
  });
});
