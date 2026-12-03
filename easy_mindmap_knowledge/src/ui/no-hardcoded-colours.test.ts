import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const SRC_DIR = join(process.cwd(), 'src');
const EXCLUDED = new Set(['src/ui/tokens.css']);

function collectFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    const stat = statSync(fullPath);
    if (stat.isDirectory()) {
      results.push(...collectFiles(fullPath));
    } else if (fullPath.endsWith('.svelte') || fullPath.endsWith('.css')) {
      const rel = relative(process.cwd(), fullPath).replaceAll('\\', '/');
      if (!EXCLUDED.has(rel)) {
        results.push(fullPath);
      }
    }
  }
  return results;
}

const HEX_COLOR_RE = /(?<!&)#(?:[0-9a-fA-F]{3,8})\b/g;
const RAW_TAILWIND_PALETTE_RE =
  /\b(bg|text|border|fill|stroke|ring|outline|from|to|via)-(white|black|gray|slate|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)(-\d+)?\b/g;
const CLASS_OR_STYLE_WORD_RE = /(?:class|style)\s*=\s*["'][^"']*\b(white|black)\b[^"']*["']/g;

describe('no-hardcoded-colours', () => {
  it('has no hard-coded hex colours, white/black in class/style, or raw Tailwind palette classes', () => {
    const files = collectFiles(SRC_DIR);
    expect(files.length).toBeGreaterThan(0);

    const violations: string[] = [];

    for (const file of files) {
      const rel = relative(process.cwd(), file).replaceAll('\\', '/');
      const lines = readFileSync(file, 'utf8').split(/\r?\n/);

      lines.forEach((line, index) => {
        const lineNum = index + 1;

        for (const match of line.matchAll(HEX_COLOR_RE)) {
          violations.push(`${rel}:${lineNum} hex colour "${match[0]}"`);
        }

        for (const match of line.matchAll(RAW_TAILWIND_PALETTE_RE)) {
          violations.push(`${rel}:${lineNum} raw Tailwind palette class "${match[0]}"`);
        }

        for (const match of line.matchAll(CLASS_OR_STYLE_WORD_RE)) {
          violations.push(`${rel}:${lineNum} "${match[1]}" in class/style`);
        }
      });
    }

    expect(violations).toEqual([]);
  });
});
