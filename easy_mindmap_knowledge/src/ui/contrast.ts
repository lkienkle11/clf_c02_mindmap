// WCAG 2.x contrast helpers, used by tokens.test.ts to check the theme palettes in tokens.css.

export type ThemeTokens = Record<string, string>;

/** WCAG contrast ratio between two `#rrggbb` colours, from 1 to 21. Argument order does not matter. */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function relativeLuminance(hex: string): number {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match) throw new Error(`Expected a #rrggbb colour, got "${hex}"`);
  const value = parseInt(match[1], 16);
  const linear = (shift: number): number => {
    const c = ((value >> shift) & 0xff) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(16) + 0.7152 * linear(8) + 0.0722 * linear(0);
}

/**
 * Reads the `--color-<name>` tokens of the light palette (`@theme { … }`) and of the dark palette
 * (light values overridden by the `:root[data-theme='dark'] { … }` block). Names have no `--color-` prefix.
 */
export function readThemeTokens(css: string): { light: ThemeTokens; dark: ThemeTokens } {
  const light = parseColorTokens(blockBody(css, '@theme'));
  const dark = { ...light, ...parseColorTokens(blockBody(css, ":root[data-theme='dark']")) };
  return { light, dark };
}

function parseColorTokens(body: string): ThemeTokens {
  const tokens: ThemeTokens = {};
  for (const match of body.matchAll(/--color-([a-z0-9-]+):\s*([^;]+);/g)) {
    tokens[match[1]] = match[2].trim();
  }
  return tokens;
}

/** Returns the text between the `{` after `header` and its matching `}`, skipping nested blocks. */
function blockBody(css: string, header: string): string {
  const start = css.indexOf(header);
  if (start < 0) throw new Error(`No "${header}" block in tokens.css`);
  const open = css.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    if (css[i] === '{') depth++;
    else if (css[i] === '}' && --depth === 0) return css.slice(open + 1, i);
  }
  throw new Error(`Unclosed "${header}" block in tokens.css`);
}
