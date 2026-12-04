import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { createRawSnippet } from 'svelte';
import IconEye from '~icons/ph/eye';
import MenuButton, { type MenuButtonItem } from './MenuButton.svelte';

const trigger = createRawSnippet(() => ({
  render: () => '<span aria-hidden="true">⋯</span>',
}));

const sampleItems: MenuButtonItem[] = [
  { id: 'knowledge', label: 'Review knowledge', disabledReason: 'Not allowed in this attempt' },
  { id: 'reveal', label: 'Show the correct answer', meta: '3/3', icon: IconEye, disabledReason: null },
  { id: 'eliminate', label: 'Remove 2 wrong answers', meta: '2/3', disabledReason: null },
];

function mountMenu(items: MenuButtonItem[] = sampleItems, onselect = vi.fn()) {
  const view = render(MenuButton, {
    label: 'Options',
    items,
    onselect,
    trigger,
  });
  return {
    ...view,
    onselect,
    button: screen.getByRole('button', { name: 'Options' }),
  };
}

describe('MenuButton', () => {
  it('opens on click with focus on the first enabled item', async () => {
    const user = userEvent.setup();
    const { button } = mountMenu();

    expect(button).toHaveAttribute('aria-haspopup', 'menu');
    expect(button).toHaveAttribute('aria-expanded', 'false');

    await user.click(button);

    expect(button).toHaveAttribute('aria-expanded', 'true');
    const menu = screen.getByRole('menu', { name: 'Options' });
    expect(menu).toBeInTheDocument();

    const items = screen.getAllByRole('menuitem');
    expect(items).toHaveLength(3);
    expect(items[1]).toHaveFocus();
  });

  it('opens on Enter, Space, and ArrowDown with focus on the first enabled item', async () => {
    const user = userEvent.setup();
    const { button } = mountMenu([
      { id: 'reveal', label: 'Show answer' },
      { id: 'eliminate', label: 'Remove 2 wrong answers' },
    ]);

    for (const key of ['{Enter}', ' ', '{ArrowDown}']) {
      button.focus();
      await user.keyboard(key);
      expect(screen.getByRole('menu')).toBeInTheDocument();
      expect(screen.getAllByRole('menuitem')[0]).toHaveFocus();
      await user.keyboard('{Escape}');
      expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    }
  });

  it('moves focus through all items with ArrowDown and ArrowUp without skipping disabled items', async () => {
    const user = userEvent.setup();
    const { button } = mountMenu();

    await user.click(button);
    const items = screen.getAllByRole('menuitem');
    expect(items[1]).toHaveFocus();

    await user.keyboard('{ArrowDown}');
    expect(items[2]).toHaveFocus();

    await user.keyboard('{ArrowDown}');
    expect(items[0]).toHaveFocus();

    await user.keyboard('{ArrowUp}');
    expect(items[2]).toHaveFocus();
  });

  it('calls onselect(id) on Enter for an enabled item, closes, and returns focus to the button', async () => {
    const user = userEvent.setup();
    const onselect = vi.fn();
    const { button } = mountMenu(sampleItems, onselect);

    await user.click(button);
    await user.keyboard('{ArrowDown}');
    expect(screen.getAllByRole('menuitem')[2]).toHaveFocus();

    await user.keyboard('{Enter}');

    expect(onselect).toHaveBeenCalledTimes(1);
    expect(onselect).toHaveBeenCalledWith('eliminate');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveFocus();
  });

  it('calls onselect(id) on pointer click for an enabled item and renders meta and icon', async () => {
    const user = userEvent.setup();
    const onselect = vi.fn();
    const { button } = mountMenu(sampleItems, onselect);

    await user.click(button);
    const revealItem = screen.getByRole('menuitem', { name: /Show the correct answer/ });
    expect(revealItem).toHaveTextContent('3/3');
    expect(revealItem.querySelector('svg[viewBox="0 0 256 256"]')).not.toBeNull();

    await user.click(revealItem);

    expect(onselect).toHaveBeenCalledTimes(1);
    expect(onselect).toHaveBeenCalledWith('reveal');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(button).toHaveFocus();
  });

  it('does not activate a disabled item and exposes its reason as accessible description and tooltip', async () => {
    const user = userEvent.setup();
    const onselect = vi.fn();
    const { button } = mountMenu(sampleItems, onselect);

    await user.click(button);
    const disabledItem = screen.getByRole('menuitem', { name: 'Review knowledge' });

    expect(disabledItem).toHaveAttribute('aria-disabled', 'true');
    expect(disabledItem).toHaveAccessibleDescription('Not allowed in this attempt');

    await user.click(disabledItem);
    expect(onselect).not.toHaveBeenCalled();
    expect(screen.getByRole('menu')).toBeInTheDocument();
    expect(screen.getByRole('tooltip')).toHaveTextContent('Not allowed in this attempt');

    disabledItem.focus();
    await user.keyboard('{Enter}');
    expect(onselect).not.toHaveBeenCalled();
    expect(screen.getByRole('menu')).toBeInTheDocument();
  });

  it('closes on Escape with preventDefault and returns focus to the button', async () => {
    const user = userEvent.setup();
    const { button } = mountMenu();
    const sawDefaultPrevented: boolean[] = [];
    const onWindowKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') sawDefaultPrevented.push(event.defaultPrevented);
    };
    window.addEventListener('keydown', onWindowKeydown);

    try {
      await user.click(button);
      expect(screen.getByRole('menu')).toBeInTheDocument();

      await user.keyboard('{Escape}');

      expect(sawDefaultPrevented).toEqual([true]);
      expect(screen.queryByRole('menu')).not.toBeInTheDocument();
      expect(button).toHaveAttribute('aria-expanded', 'false');
      expect(button).toHaveFocus();
    } finally {
      window.removeEventListener('keydown', onWindowKeydown);
    }
  });

  it('closes on a pointer press outside', async () => {
    const user = userEvent.setup();
    const { button } = mountMenu();

    await user.click(button);
    expect(screen.getByRole('menu')).toBeInTheDocument();

    await user.click(document.body);

    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(button).toHaveAttribute('aria-expanded', 'false');
  });
});
