import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { tick } from 'svelte';
import { SvelteMap } from 'svelte/reactivity';
import { installFakeAnimate } from '@/testing/fake-animate';
import { renderWithI18n } from '@/testing/render-with-i18n';
import NoticeStack from './NoticeStack.svelte';
import type { Notice } from './NoticeStack.svelte';

function renderNoticeChanges() {
  const notices = new SvelteMap<string, Notice>();
  renderWithI18n(NoticeStack, { get notices() { return [...notices.values()]; } });
  return notices;
}

function animationDuration(options: number | KeyframeAnimationOptions | undefined) {
  return typeof options === 'number' ? options : Number(options?.duration ?? 0);
}

describe('NoticeStack', () => {
  let animations: ReturnType<typeof installFakeAnimate>;

  beforeEach(() => { animations = installFakeAnimate(); });
  afterEach(() => {
    vi.restoreAllMocks();
    animations.restore();
    vi.unstubAllGlobals();
  });

  it('stacks several notices in ONE fixed bottom-right container, each closable', async () => {
    const closeA = vi.fn();
    const closeB = vi.fn();
    renderWithI18n(NoticeStack, {
      notices: [
        { id: 'review', text: 'Nothing to review right now', onclose: closeA },
        { id: 'resume', text: 'The unfinished attempt could not be restored.', onclose: closeB },
      ],
    });
    const stack = screen.getByTestId('notices');
    expect(stack.className).toMatch(/\bfixed\b/);
    expect(stack.className).toMatch(/\bflex-col\b/);
    const items = within(stack).getAllByRole('status');
    expect(items).toHaveLength(2);
    for (const item of items) expect(item.className).not.toMatch(/\bfixed\b/); // only the stack is positioned
    await userEvent.click(within(items[1]).getByRole('button', { name: 'Close' }));
    expect(closeB).toHaveBeenCalledOnce();
    expect(closeA).not.toHaveBeenCalled();
  });

  it('renders nothing without notices', () => {
    renderWithI18n(NoticeStack, { notices: [] });
    expect(screen.queryByTestId('notices')).not.toBeInTheDocument();
  });

  it('anchors the decorative warning countdown to the card bottom for its full duration', () => {
    renderWithI18n(NoticeStack, {
      notices: [{ id: 'toast', text: 'Warning', onclose: vi.fn(), durationMs: 4000, kind: 'warning' }],
    });

    const bar = screen.getByTestId('notice-countdown');
    expect(bar).toHaveAttribute('aria-hidden', 'true');
    expect(bar).toHaveClass('bg-toast-warning', 'absolute', 'bottom-0', 'left-0', 'w-full');
    expect(bar).toHaveClass('animate-toast-countdown', 'origin-left');
    expect(bar.style.animationDuration).toBe('4000ms');
    expect(screen.getByRole('status')).toHaveClass('relative', 'overflow-hidden');
  });

  it.each([
    ['info', 'bg-toast-info'],
    ['success', 'bg-toast-success'],
    ['warning', 'bg-toast-warning'],
    ['error', 'bg-toast-error'],
  ] as const)('uses the %s countdown color', (kind, colorClass) => {
    renderWithI18n(NoticeStack, {
      notices: [{ id: 'toast', text: 'Timed notice', onclose: vi.fn(), durationMs: 4000, kind }],
    });

    expect(screen.getByTestId('notice-countdown')).toHaveClass(colorClass);
  });

  it('omits the countdown for a persistent notice', () => {
    renderWithI18n(NoticeStack, {
      notices: [{ id: 'review', text: 'Persistent notice', onclose: vi.fn() }],
    });

    expect(screen.queryByTestId('notice-countdown')).not.toBeInTheDocument();
  });

  it('omits the countdown when reduced motion is preferred', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(prefers-reduced-motion: reduce)' }));
    renderWithI18n(NoticeStack, {
      notices: [{ id: 'toast', text: 'Timed notice', onclose: vi.fn(), durationMs: 4000, kind: 'info' }],
    });

    expect(screen.getByText('Timed notice')).toBeInTheDocument();
    expect(screen.queryByTestId('notice-countdown')).not.toBeInTheDocument();
  });

  it('keeps the last removed notice in the DOM until its exit finishes', async () => {
    const notices = renderNoticeChanges();
    notices.set('toast', { id: 'toast', text: 'Timed notice', onclose: vi.fn(), durationMs: 4000 });
    await tick();
    animations.finishAll();

    notices.delete('toast');
    await tick();
    expect(screen.getByText('Timed notice')).toBeInTheDocument();
    animations.finishAll();
    await tick();
    expect(screen.queryByText('Timed notice')).not.toBeInTheDocument();
  });

  it('starts a non-zero animation with opacity keyframes when the first notice enters', async () => {
    const animate = vi.spyOn(Element.prototype, 'animate');
    const notices = renderNoticeChanges();
    notices.set('toast', { id: 'toast', text: 'New notice', onclose: vi.fn() });
    await tick();

    expect(animate.mock.calls.some(([keyframes, options]) =>
      animationDuration(options) > 0 && Array.isArray(keyframes) && keyframes.some((frame) => 'opacity' in frame),
    )).toBe(true);
  });

  it.each(['Close', 'Escape'])('can dismiss an entering toast with %s exactly once', async (method) => {
    const animate = vi.spyOn(Element.prototype, 'animate');
    const notices = renderNoticeChanges();
    const onclose = vi.fn(() => { notices.delete('toast'); });
    notices.set('toast', { id: 'toast', text: 'Entering toast', onclose, durationMs: 4000 });
    await tick();
    const entryIndex = animate.mock.calls.findIndex(([, options]) => animationDuration(options) > 0);
    expect(entryIndex).toBeGreaterThanOrEqual(0);
    animate.mock.results[entryIndex].value.currentTime = 50;

    const button = screen.getByRole('button', { name: 'Close' });
    if (method === 'Escape') {
      button.focus();
      await userEvent.keyboard('{Escape}');
    } else {
      await userEvent.click(button);
    }
    animations.finishAll();
    await tick();

    expect(onclose).toHaveBeenCalledOnce();
    expect(screen.queryByText('Entering toast')).not.toBeInTheDocument();
  });

  it('adds and removes a notice instantly when reduced motion is preferred', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(prefers-reduced-motion: reduce)' }));
    const animate = vi.spyOn(Element.prototype, 'animate');
    const notices = renderNoticeChanges();

    notices.set('toast', { id: 'toast', text: 'Instant notice', onclose: vi.fn() });
    await tick();
    expect(screen.getByText('Instant notice')).toBeInTheDocument();
    notices.delete('toast');
    await tick();

    expect(screen.queryByText('Instant notice')).not.toBeInTheDocument();
    expect(animate.mock.calls.some(([, options]) => animationDuration(options) > 0)).toBe(false);
  });
});

describe('NoticeStack without Web Animations (as in plain jsdom app tests)', () => {
  it('removes one of two notices without throwing from the flip animation', async () => {
    const errors: unknown[] = [];
    const onError = (event: ErrorEvent) => { errors.push(event.error); event.preventDefault(); };
    window.addEventListener('error', onError);
    try {
      const notices = renderNoticeChanges();
      notices.set('first', { id: 'first', text: 'First notice', onclose: vi.fn() });
      notices.set('second', { id: 'second', text: 'Second notice', onclose: vi.fn() });
      await tick();
      notices.delete('first');
      await tick();
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(errors).toEqual([]);
      expect(screen.queryByText('First notice')).not.toBeInTheDocument();
      expect(screen.getByText('Second notice')).toBeInTheDocument();
    } finally {
      window.removeEventListener('error', onError);
    }
  });
});
