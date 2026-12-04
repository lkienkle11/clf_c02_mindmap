import { describe, it, expect, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { createRawSnippet, tick } from 'svelte';
import { SvelteSet } from 'svelte/reactivity';
import { renderWithI18n } from '@/testing/render-with-i18n';
import Modal from './Modal.svelte';

const body = createRawSnippet(() => ({
  render: () => `<div><button>First</button><button>Last</button></div>`,
}));

function mountModal(initial: Record<string, unknown>) {
  const flags = new SvelteSet<string>(initial.open ? ['open'] : []);
  const props: Record<string, unknown> = {};
  Object.defineProperties(props, Object.getOwnPropertyDescriptors(initial));
  Object.defineProperty(props, 'open', {
    enumerable: true,
    configurable: true,
    get: () => flags.has('open'),
  });
  const view = renderWithI18n(Modal, props, 'en');
  return {
    ...view,
    setOpen: async (next: boolean) => {
      if (next) flags.add('open');
      else flags.delete('open');
      await tick();
    },
  };
}

describe('Modal', () => {
  it('renders dialog when open, not when closed', () => {
    const { unmount } = mountModal({ open: true, title: 'Hi', onclose: () => {}, children: body });
    const d = screen.getByRole('dialog');
    expect(d).toHaveAttribute('aria-modal', 'true');
    expect(d).toHaveAccessibleName('Hi');
    const closeButton = d.querySelector('[data-modal-close]')!;
    expect(closeButton.querySelector('svg[viewBox="0 0 256 256"]')).not.toBeNull();
    unmount();
    mountModal({ open: false, title: 'Hi', onclose: () => {}, children: body });
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('calls onclose on Escape', async () => {
    const onclose = vi.fn();
    mountModal({ open: true, title: 'Hi', onclose, children: body });
    await userEvent.keyboard('{Escape}');
    expect(onclose).toHaveBeenCalledTimes(1);
  });
  it('moves focus inside on open, skipping the close button', async () => {
    mountModal({ open: true, title: 'Hi', onclose: () => {}, children: body });
    await waitFor(() => expect(document.activeElement).toBe(screen.getByText('First')));
  });
  it('focuses the close button on open when nothing else inside is focusable', async () => {
    const textOnly = createRawSnippet(() => ({ render: () => `<p>Only text</p>` }));
    mountModal({ open: true, title: 'Hi', onclose: () => {}, children: textOnly });
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close' })));
  });
  it('traps Tab and returns focus to opener on close', async () => {
    const opener = document.createElement('button');
    document.body.append(opener);
    opener.focus();
    const { setOpen } = mountModal({ open: true, title: 'Hi', onclose: () => {}, children: body });
    const dlg = screen.getByRole('dialog');
    await waitFor(() => expect(dlg.contains(document.activeElement)).toBe(true));
    const last = screen.getByText('Last');
    last.focus();
    await userEvent.tab();
    expect(dlg.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(opener);
    await userEvent.tab({ shift: true });
    expect(dlg.contains(document.activeElement)).toBe(true);
    await setOpen(false);
    await waitFor(() => expect(document.activeElement).toBe(opener));
    opener.remove();
  });
  it('backdrop click closes only when enabled', async () => {
    const onclose = vi.fn();
    mountModal({ open: true, title: 'Hi', onclose, closeOnBackdrop: true, children: body });
    await userEvent.click(screen.getByTestId('modal-backdrop'));
    expect(onclose).toHaveBeenCalledTimes(1);
  });

  it('closes on Escape even when focus has fallen to body', async () => {
    const onclose = vi.fn();
    mountModal({ open: true, title: 'Hi', onclose, children: body });
    await waitFor(() => expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true));
    (document.activeElement as HTMLElement).blur();
    expect(document.activeElement).toBe(document.body);
    await userEvent.keyboard('{Escape}');
    expect(onclose).toHaveBeenCalledTimes(1);
  });
  it('wraps Tab from the last focusable to the first and Shift+Tab from the first to the last', async () => {
    mountModal({ open: true, title: 'Hi', onclose: () => {}, children: body });
    await waitFor(() => expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true));
    const closeBtn = screen.getByRole('button', { name: 'Close' });
    const last = screen.getByText('Last');
    last.focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(closeBtn);
    await userEvent.tab({ shift: true });
    expect(document.activeElement).toBe(last);
  });
  it('pulls focus back in when Tab is pressed from body', async () => {
    mountModal({ open: true, title: 'Hi', onclose: () => {}, children: body });
    await waitFor(() => expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true));
    (document.activeElement as HTMLElement).blur();
    await userEvent.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close' }));
  });
  it('ignores the keyboard while closed', async () => {
    const onclose = vi.fn();
    mountModal({ open: false, title: 'Hi', onclose, children: body });
    await userEvent.keyboard('{Escape}');
    expect(onclose).not.toHaveBeenCalled();
  });
  it('only the topmost of several open modals handles Escape', async () => {
    const lower = vi.fn();
    const upper = vi.fn();
    mountModal({ open: true, title: 'Lower', onclose: lower, children: body });
    mountModal({ open: true, title: 'Upper', onclose: upper, children: body });
    await userEvent.keyboard('{Escape}');
    expect(upper).toHaveBeenCalledTimes(1);
    expect(lower).not.toHaveBeenCalled();
  });
  it('locks page scroll while open and restores on close', async () => {
    const { setOpen } = mountModal({ open: true, title: 'Hi', onclose: () => {}, children: body });
    await waitFor(() => expect(document.documentElement.style.overflow).toBe('hidden'));
    await setOpen(false);
    await waitFor(() => expect(document.documentElement.style.overflow).toBe(''));
  });
  it('two open modals keep the lock until both close', async () => {
    const a = mountModal({ open: true, title: 'A', onclose: () => {}, children: body });
    const b = mountModal({ open: true, title: 'B', onclose: () => {}, children: body });
    await waitFor(() => expect(document.documentElement.style.overflow).toBe('hidden'));
    await b.setOpen(false);
    expect(document.documentElement.style.overflow).toBe('hidden');
    await a.setOpen(false);
    await waitFor(() => expect(document.documentElement.style.overflow).toBe(''));
  });

  it('shows the close button by default and clicking it calls onclose once', async () => {
    const onclose = vi.fn();
    mountModal({ open: true, title: 'Hi', onclose, children: body });
    const closeBtn = screen.getByRole('button', { name: 'Close' });
    expect(closeBtn).toHaveAttribute('data-modal-close');
    expect(closeBtn.querySelector('[data-tooltip]')).toHaveTextContent('Close');
    expect(closeBtn).toHaveClass('min-h-11', 'min-w-11');
    await userEvent.click(closeBtn);
    expect(onclose).toHaveBeenCalledTimes(1);
  });

  it('hides the close button when showClose is false', () => {
    mountModal({ open: true, title: 'Hi', onclose: () => {}, showClose: false, children: body });
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
  });

  it('disables the close button when closeDisabled is true while Escape still calls onclose', async () => {
    const onclose = vi.fn();
    mountModal({ open: true, title: 'Hi', onclose, closeDisabled: true, children: body });
    expect(screen.getByRole('button', { name: 'Close' })).toBeDisabled();
    await userEvent.keyboard('{Escape}');
    expect(onclose).toHaveBeenCalledTimes(1);
  });

  it('uses bg-scrim on the backdrop', () => {
    mountModal({ open: true, title: 'Hi', onclose: () => {}, children: body });
    expect(screen.getByTestId('modal-backdrop')).toHaveClass('bg-scrim');
  });

  it('exposes the scrolling body element via bind:body while open and undefined while closed', async () => {
    let bound: HTMLElement | undefined;
    const { setOpen } = mountModal({
      open: false,
      title: 'Hi',
      onclose: () => {},
      children: body,
      get body() {
        return bound;
      },
      set body(el: HTMLElement | undefined) {
        bound = el;
      },
    });
    expect(bound).toBeUndefined();
    await setOpen(true);
    await waitFor(() => expect(bound).toBeInstanceOf(HTMLElement));
    expect(bound).toHaveClass('overflow-auto');
    await setOpen(false);
    await waitFor(() => expect(bound).toBeUndefined());
  });
  it('the close button shows its name as a tooltip on hover and keyboard focus, not as a native title', () => {
    mountModal({ open: true, title: 'Hi', onclose: () => {}, children: body });
    const x = screen.getByRole('button', { name: 'Close' });
    expect(x).not.toHaveAttribute('title');
    expect(x).toHaveClass('group');
    const tip = x.querySelector('[data-tooltip]')!;
    expect(tip).toHaveTextContent('Close');
    expect(tip).toHaveAttribute('aria-hidden', 'true');
    expect(tip).toHaveClass('group-hover:opacity-100', 'group-focus-visible:opacity-100');
  });
  it('with initialFocus "body" makes the scrolling body a named, focusable region and focuses it on open', async () => {
    mountModal({ open: true, title: 'Hi', onclose: () => {}, children: body, initialFocus: 'body' });
    const region = screen.getByRole('region', { name: 'Hi' });
    expect(region).toHaveAttribute('tabindex', '0');
    await waitFor(() => expect(region).toHaveFocus());
  });
  it('without initialFocus the body is not a focusable region', async () => {
    mountModal({ open: true, title: 'Hi', onclose: () => {}, children: body });
    expect(screen.queryByRole('region')).toBeNull();
    await waitFor(() => expect(screen.getByRole('button', { name: 'First' })).toHaveFocus());
  });

  it('renders headerExtra in the title row before the close button', () => {
    const extra = createRawSnippet(() => ({ render: () => `<button type="button">Extra</button>` }));
    mountModal({ open: true, title: 'Hi', onclose: () => {}, headerExtra: extra, children: body });
    const extraNode = screen.getByRole('button', { name: 'Extra' });
    const close = screen.getByRole('button', { name: 'Close' });
    expect(extraNode.parentElement).toBe(close.parentElement);
    expect(extraNode.compareDocumentPosition(close) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('renders subheader outside the scrolling body', async () => {
    const subheader = createRawSnippet(() => ({ render: () => `<p>Pinned note</p>` }));
    let bound: HTMLElement | undefined;
    mountModal({
      open: true,
      title: 'Hi',
      onclose: () => {},
      subheader,
      children: body,
      get body() {
        return bound;
      },
      set body(el: HTMLElement | undefined) {
        bound = el;
      },
    });
    await waitFor(() => expect(bound).toBeInstanceOf(HTMLElement));
    const pinned = screen.getByText('Pinned note');
    expect((bound as HTMLElement).contains(pinned)).toBe(false);
    expect(pinned.compareDocumentPosition(bound as HTMLElement) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('ignores an Escape that another handler prevented', async () => {
    const onclose = vi.fn();
    mountModal({ open: true, title: 'Hi', onclose, children: body });
    const first = screen.getByText('First');
    first.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') e.preventDefault();
    });
    first.focus();
    await userEvent.keyboard('{Escape}');
    expect(onclose).not.toHaveBeenCalled();
    screen.getByText('Last').focus();
    await userEvent.keyboard('{Escape}');
    expect(onclose).toHaveBeenCalledTimes(1);
  });
});
