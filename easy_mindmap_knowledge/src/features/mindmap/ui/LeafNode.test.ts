import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import LeafNode from './LeafNode.svelte';

describe('LeafNode', () => {
  it('draws a lock icon for a locked leaf and keeps its name and width', () => {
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
    const pillRect = button.querySelector('rect:not(.fill-none)');
    expect(pillRect).toHaveAttribute('width', '83');
    expect(button.querySelector('[data-icon="lock"]')).not.toBeNull();
    expect(screen.queryByText(/🔒/)).toBeNull();
  });
});
