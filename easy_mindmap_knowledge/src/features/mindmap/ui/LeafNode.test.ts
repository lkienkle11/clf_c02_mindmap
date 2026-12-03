import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import LeafNode from './LeafNode.svelte';
import { truncate } from './text';

/** What the pill used before the icon: the text '🔒 <label>' cut to 18 code units. */
function oldWidth(label: string): number {
  return Math.min(120, Math.max(64, truncate(`🔒 ${label}`, 18).length * 6.3 + 20));
}

function renderLocked(label: string) {
  return render(LeafNode, {
    x: 100, y: 100, spineY: 140, side: 'above', label, locked: true,
    ariaLabel: `${label}, Read all required lessons first`, tone: 'todo', disabled: true,
    canvasWidth: 400, onactivate: () => {},
  });
}

describe('LeafNode', () => {
  it.each(['Practice', 'Luyện tập', 'A practice name of 17'])(
    'keeps the width the 🔒 prefix gave a locked leaf (%s)',
    (label) => {
      const { container } = renderLocked(label);
      expect(container.querySelector('rect:not(.fill-none)')).toHaveAttribute('width', String(oldWidth(label)));
    },
  );

  it('cuts a long locked name where the prefixed text used to be cut', () => {
    renderLocked('A practice name of 17');
    expect(screen.getByText(truncate('🔒 A practice name of 17', 18).slice(3))).toBeInTheDocument();
  });

  it('draws a lock icon for a locked leaf and keeps its name', () => {
    render(LeafNode, {
      x: 100,
      y: 100,
      spineY: 140,
      side: 'above',
      label: 'Practice',
      locked: true,
      ariaLabel: 'Practice, Read all required lessons first',
      tone: 'todo',
      disabled: true,
      canvasWidth: 400,
      onactivate: () => {},
    });

    const button = screen.getByRole('button', { name: 'Practice, Read all required lessons first' });
    expect(button.querySelector('[data-icon="lock"]')).not.toBeNull();
    expect(screen.queryByText(/🔒/)).toBeNull();
  });
});
