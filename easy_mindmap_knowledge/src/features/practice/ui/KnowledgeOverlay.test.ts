import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { loadCatalog } from '@/content/load-catalog';
import { makeTreeRawCatalog } from '@/testing/fixtures';
import { makePracticeEnv } from '@/testing/practice-env';
import { renderWithI18n } from '@/testing/render-with-i18n';
import KnowledgeOverlay from './KnowledgeOverlay.svelte';

// jsdom has no layout: the dialog body reports 1000px of content in a 400px window, so its largest scroll is 600.
const CONTENT_HEIGHT = 1000;
const VIEWPORT_HEIGHT = 400;
const LARGEST_SCROLL = CONTENT_HEIGHT - VIEWPORT_HEIGHT;

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(CONTENT_HEIGHT);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(VIEWPORT_HEIGHT);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/**
 * Opens the overlay as the practice session does. Each call mounts a fresh overlay that shares the same memory,
 * which is how a later batch of one run reopens a topic. The same-instance close and reopen is covered in
 * PracticeSessionView.test.ts, where the real parent toggles `knowledgeOpen`.
 */
async function setup() {
  const env = await makePracticeEnv();
  // compute has three lessons and cloud-concepts one, so the two topics render different bodies.
  const services = { ...env.services, catalog: loadCatalog(makeTreeRawCatalog()) };
  const scrollMemory = new Map<string, number>();
  const onclose = vi.fn();
  const open = async (topicId: string | null) => {
    const view = renderWithI18n(KnowledgeOverlay, { services, topicId, open: true, timeLeft: null, onclose, scrollMemory });
    // The restore after open runs in a microtask; let it finish before a test moves the scroll position.
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    return view;
  };
  return { scrollMemory, onclose, open };
}

/** The Modal's scrolling body: the only part of the dialog with `overflow-auto`. */
const bodyOf = (dialog: HTMLElement) => dialog.querySelector<HTMLElement>('.overflow-auto')!;
const dialogOf = () => screen.getByRole('dialog', { name: 'Review knowledge' });

describe('KnowledgeOverlay scroll memory', () => {
  it('records the scroll position of its topic when it closes', async () => {
    const { scrollMemory, onclose, open } = await setup();
    await open('compute');
    bodyOf(dialogOf()).scrollTop = 300;
    await userEvent.click(within(dialogOf()).getByRole('button', { name: 'Close' }));
    expect(onclose).toHaveBeenCalledTimes(1);
    expect(scrollMemory.get('compute')).toBe(300);
  });

  it('reopening the same topic restores the saved position, clamped to the scrollable height', async () => {
    const { scrollMemory, open } = await setup();
    const first = await open('compute');
    bodyOf(dialogOf()).scrollTop = 900;
    await userEvent.click(within(dialogOf()).getByRole('button', { name: 'Close' }));
    expect(scrollMemory.get('compute')).toBe(900);
    first.unmount();
    await open('compute');
    await waitFor(() => expect(bodyOf(dialogOf()).scrollTop).toBe(LARGEST_SCROLL));
  });

  it('a different topic opens at the top', async () => {
    const { open } = await setup();
    const first = await open('compute');
    bodyOf(dialogOf()).scrollTop = 300;
    await userEvent.click(within(dialogOf()).getByRole('button', { name: 'Close' }));
    first.unmount();
    await open('cloud-concepts');
    expect(within(dialogOf()).getByText('Cloud intro')).toBeInTheDocument();
    expect(bodyOf(dialogOf()).scrollTop).toBe(0);
  });

  it('has no "Back to the questions" button', async () => {
    const { open } = await setup();
    await open('compute');
    expect(within(dialogOf()).queryByRole('button', { name: 'Back to the questions' })).not.toBeInTheDocument();
  });
});

describe('KnowledgeOverlay scroll buttons', () => {
  it('ends the footer with "Scroll to top" and "Scroll to bottom", each with a tooltip', async () => {
    const { open } = await setup();
    await open('compute');
    const [top, bottom] = within(dialogOf()).getAllByRole('button').slice(-2);
    expect(top).toHaveAccessibleName('Scroll to top');
    expect(top.querySelector('[data-tooltip]')).toHaveTextContent('Scroll to top');
    expect(bottom).toHaveAccessibleName('Scroll to bottom');
    expect(bottom.querySelector('[data-tooltip]')).toHaveTextContent('Scroll to bottom');
  });

  it('scrolls smoothly to the top and to the bottom', async () => {
    const { open } = await setup();
    await open('compute');
    const scrollTo = vi.fn();
    bodyOf(dialogOf()).scrollTo = scrollTo;
    await userEvent.click(screen.getByRole('button', { name: 'Scroll to top' }));
    await userEvent.click(screen.getByRole('button', { name: 'Scroll to bottom' }));
    expect(scrollTo.mock.calls).toEqual([
      [{ top: 0, behavior: 'smooth' }],
      [{ top: CONTENT_HEIGHT, behavior: 'smooth' }],
    ]);
  });

  it('jumps instantly when the learner prefers reduced motion', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(prefers-reduced-motion: reduce)' }));
    const { open } = await setup();
    await open('compute');
    const scrollTo = vi.fn();
    bodyOf(dialogOf()).scrollTo = scrollTo;
    await userEvent.click(screen.getByRole('button', { name: 'Scroll to top' }));
    await userEvent.click(screen.getByRole('button', { name: 'Scroll to bottom' }));
    expect(scrollTo.mock.calls).toEqual([
      [{ top: 0, behavior: 'auto' }],
      [{ top: CONTENT_HEIGHT, behavior: 'auto' }],
    ]);
  });
});

describe('KnowledgeOverlay keyboard access', () => {
  it('focuses the lesson text on open, so keys scroll it and the restored position is kept', async () => {
    const { scrollMemory, open } = await setup();
    scrollMemory.set('compute', 300);
    await open('compute');
    const region = within(dialogOf()).getByRole('region', { name: 'Review knowledge' });
    expect(region).toBe(bodyOf(dialogOf()));
    await waitFor(() => expect(region).toHaveFocus());
    expect(region.scrollTop).toBe(300);
  });

  it('the scroll buttons show their names as tooltips on hover and keyboard focus, not as native titles', async () => {
    const { open } = await setup();
    await open('compute');
    for (const name of ['Scroll to top', 'Scroll to bottom']) {
      const button = within(dialogOf()).getByRole('button', { name });
      expect(button.querySelector('svg[viewBox="0 0 256 256"]')).not.toBeNull();
      expect(button).not.toHaveAttribute('title');
      expect(button).toHaveClass('group');
      const tip = button.querySelector('[data-tooltip]')!;
      expect(tip).toHaveTextContent(name);
      expect(tip).toHaveAttribute('aria-hidden', 'true');
      expect(tip).toHaveClass('group-hover:opacity-100', 'group-focus-visible:opacity-100');
    }
  });
});
