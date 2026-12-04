import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/svelte';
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
  vi.useRealTimers();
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
  const open = async (
    topicId: string | null,
    opts: { timeLeft?: string | null; warning?: boolean; locale?: 'en' | 'vi' } = {},
  ) => {
    const view = renderWithI18n(
      KnowledgeOverlay,
      {
        services,
        topicId,
        open: true,
        timeLeft: opts.timeLeft ?? null,
        warning: opts.warning ?? false,
        onclose,
        scrollMemory,
      },
      opts.locale ?? 'en',
    );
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

describe('KnowledgeOverlay header clock', () => {
  it('shows the time beside the close button when timed', async () => {
    const { open } = await setup();
    await open('compute', { timeLeft: '44:40' });
    const dlg = dialogOf();
    const close = within(dlg).getByRole('button', { name: 'Close' });
    const timer = within(dlg).getByRole('timer');
    expect(timer).toHaveAttribute('aria-live', 'off');
    expect(timer).toHaveTextContent('44:40');
    expect(timer).toHaveTextContent(/Time left/);
    expect(timer).toHaveClass('text-xl', 'font-semibold', 'tabular-nums');
    expect(timer.querySelector('svg[viewBox="0 0 256 256"]')).not.toBeNull();
    expect(timer.parentElement).toBe(close.parentElement);
    expect(timer.compareDocumentPosition(close) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(timer).not.toHaveClass('text-clock-warning');
  });

  it('shows no clock when untimed', async () => {
    const { open } = await setup();
    await open('compute', { timeLeft: null });
    const dlg = dialogOf();
    expect(within(dlg).queryByRole('timer')).not.toBeInTheDocument();
    expect(within(dlg).queryByText(/Time left/)).not.toBeInTheDocument();
  });

  it('drops the clock notice panel', async () => {
    const { open } = await setup();
    await open('compute', { timeLeft: '44:40', locale: 'vi' });
    const dlg = screen.getByRole('dialog', { name: 'Xem lại kiến thức' });
    expect(within(dlg).queryByText(/Đồng hồ vẫn chạy/)).not.toBeInTheDocument();
  });

  it('uses the warning colour under five minutes', async () => {
    const { open } = await setup();
    await open('compute', { timeLeft: '04:59', warning: true });
    const timer = within(dialogOf()).getByRole('timer');
    expect(timer).toHaveTextContent('04:59');
    expect(timer).toHaveClass('text-clock-warning');
  });
});

describe('KnowledgeOverlay lesson picker', () => {
  function stubArticleTops(dlg: HTMLElement, tops: number[]) {
    const articles = within(dlg).getAllByRole('article');
    articles.forEach((article, i) => {
      Object.defineProperty(article, 'offsetTop', { value: tops[i] ?? 0, configurable: true });
    });
    return articles;
  }

  it('first Escape closes the picker, the second closes the dialog', async () => {
    const user = userEvent.setup();
    const { onclose, open } = await setup();
    await open('compute');
    const dlg = dialogOf();

    const trigger = within(dlg).getByRole('button', { name: 'Lessons, 1. EC2 basics' });
    await user.click(trigger);
    expect(within(dlg).getByRole('listbox')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(onclose).not.toHaveBeenCalled();
    expect(within(dlg).queryByRole('listbox')).not.toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(onclose).toHaveBeenCalledTimes(1);
  });

  it('rows have no title attribute', async () => {
    const user = userEvent.setup();
    const { open } = await setup();
    await open('compute');
    const dlg = dialogOf();

    await user.click(within(dlg).getByRole('button', { name: 'Lessons, 1. EC2 basics' }));
    for (const option of within(dlg).getAllByRole('option')) {
      expect(option).not.toHaveAttribute('title');
    }
  });

  it('the label follows the scrolled lesson', async () => {
    const { open } = await setup();
    await open('compute');
    const dlg = dialogOf();
    const body = bodyOf(dlg);
    stubArticleTops(dlg, [0, 500, 1200]);

    body.scrollTop = 450;
    await fireEvent.scroll(body);
    expect(within(dlg).getByRole('button', { name: 'Lessons, 2. Lambda' })).toBeInTheDocument();

    body.scrollTop = 1150;
    await fireEvent.scroll(body);
    expect(within(dlg).getByRole('button', { name: 'Lessons, 3. EC2 video' })).toBeInTheDocument();
  });

  it('keeps the chosen lesson through early scrollend and resumes the spy after landing', async () => {
    const user = userEvent.setup();
    const { open } = await setup();
    await open('compute');
    const dlg = dialogOf();
    const body = bodyOf(dlg);
    stubArticleTops(dlg, [0, 250, 500]);
    const scrollTo = vi.fn();
    body.scrollTo = scrollTo;

    await user.click(within(dlg).getByRole('button', { name: 'Lessons, 1. EC2 basics' }));
    await user.click(within(dlg).getByRole('option', { name: /EC2 video/ }));

    expect(scrollTo).toHaveBeenCalledWith({ top: 500, behavior: 'smooth' });
    const trigger = within(dlg).getByRole('button', { name: 'Lessons, 3. EC2 video' });
    expect(trigger).toBeInTheDocument();

    // Intermediate scroll events during smooth scroll must not flicker the label back to an earlier lesson.
    body.scrollTop = 250;
    await fireEvent.scroll(body);
    expect(within(dlg).getByRole('button', { name: 'Lessons, 3. EC2 video' })).toBeInTheDocument();

    await fireEvent(body, new Event('scrollend'));
    await fireEvent.scroll(body);
    expect(within(dlg).getByRole('button', { name: 'Lessons, 3. EC2 video' })).toBeInTheDocument();

    body.scrollTop = 499;
    await fireEvent.scroll(body);
    expect(trigger).toHaveTextContent('3. EC2 video');

    body.scrollTop = 250;
    await fireEvent.scroll(body);
    expect(within(dlg).getByRole('button', { name: 'Lessons, 2. Lambda' })).toBeInTheDocument();
  });

  it('updates the label at the safety timeout after manual scrolling interrupts a jump', async () => {
    const { open } = await setup();
    await open('compute');
    const dlg = dialogOf();
    const body = bodyOf(dlg);
    stubArticleTops(dlg, [0, 250, 500]);
    body.scrollTo = vi.fn();
    vi.useFakeTimers();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    const trigger = within(dlg).getByRole('button', { name: 'Lessons, 1. EC2 basics' });
    await user.click(trigger);
    await user.click(within(dlg).getByRole('option', { name: '3. EC2 video' }));
    expect(body.scrollTo).toHaveBeenCalledWith({ top: 500, behavior: 'smooth' });

    body.scrollTop = 250;
    await fireEvent.scroll(body);
    expect(trigger).toHaveAccessibleName('Lessons, 3. EC2 video');

    await vi.advanceTimersByTimeAsync(1_500);
    expect(trigger).toHaveAccessibleName('Lessons, 2. Lambda');
  });

  it.each([
    { landing: 'exactly at the chosen lesson', tops: [0, 500, 550], top: 500, title: '2. Lambda' },
    { landing: 'at maximum scroll', tops: [0, 500, 800], top: LARGEST_SCROLL, title: '3. EC2 video' },
  ])('keeps the chosen label when a jump lands $landing', async ({ tops, top, title }) => {
    const user = userEvent.setup();
    const { open } = await setup();
    await open('compute');
    const dlg = dialogOf();
    const body = bodyOf(dlg);
    stubArticleTops(dlg, tops);
    body.scrollTo = vi.fn();

    const trigger = within(dlg).getByRole('button', { name: 'Lessons, 1. EC2 basics' });
    await user.click(trigger);
    await user.click(within(dlg).getByRole('option', { name: title }));

    body.scrollTop = top;
    await fireEvent.scroll(body);
    await fireEvent(body, new Event('scrollend'));
    await fireEvent.scroll(body);
    expect(trigger).toHaveTextContent(title);

    body.scrollTop = 0;
    await fireEvent.scroll(body);
    expect(trigger).toHaveTextContent('1. EC2 basics');
  });

  it('shows the picker for a one-lesson topic and hides it when there are no lessons', async () => {
    const { open } = await setup();
    const single = await open('cloud-concepts');
    expect(within(dialogOf()).getByRole('button', { name: 'Lessons, 1. Cloud intro' })).toBeInTheDocument();
    single.unmount();

    await open('storage');
    const dlg = dialogOf();
    expect(within(dlg).getByText('There are no lessons for this topic.')).toBeInTheDocument();
    expect(within(dlg).queryByRole('button', { name: /^Lessons,/ })).not.toBeInTheDocument();
  });

  it('uses smooth scrollTo for a chosen jump, auto under reduced motion, and unlocks after the safety timeout', async () => {
    const user = userEvent.setup();
    const { open } = await setup();
    await open('compute');
    const dlg = dialogOf();
    const body = bodyOf(dlg);
    stubArticleTops(dlg, [0, 500, 1200]);

    const scrollTo = vi.fn();
    body.scrollTo = scrollTo;

    await user.click(within(dlg).getByRole('button', { name: 'Lessons, 1. EC2 basics' }));
    await user.click(within(dlg).getByRole('option', { name: /Lambda/ }));
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 500, behavior: 'smooth' });

    // With no arrival event, the fallback still gives control back to manual scrolling.
    await new Promise((resolve) => setTimeout(resolve, 1_550));
    body.scrollTop = 0;
    await fireEvent.scroll(body);
    expect(within(dlg).getByRole('button', { name: 'Lessons, 1. EC2 basics' })).toBeInTheDocument();

    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(prefers-reduced-motion: reduce)' }));
    await user.click(within(dlg).getByRole('button', { name: 'Lessons, 1. EC2 basics' }));
    await user.click(within(dlg).getByRole('option', { name: /EC2 video/ }));
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 1200, behavior: 'auto' });
  });
});
