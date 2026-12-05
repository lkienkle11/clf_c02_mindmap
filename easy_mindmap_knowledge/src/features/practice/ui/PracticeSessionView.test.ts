import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, within, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { makeTopic } from '@/testing/fixtures';
import { makePracticeEnv, makePracticeRawCatalog } from '@/testing/practice-env';
import { renderWithI18n } from '@/testing/render-with-i18n';
import { toasts } from '@/ui/toast.svelte';
import { DEFAULT_PRACTICE_OPTIONS, PracticeSession } from '../index';
import type { PracticeOptions } from '../index';
import PracticeSessionView from './PracticeSessionView.svelte';

type Env = Awaited<ReturnType<typeof makePracticeEnv>>;

async function mount(options: Partial<PracticeOptions> = {}, envOpts: Parameters<typeof makePracticeEnv>[0] = {}, locale: 'en' | 'vi' = 'en') {
  const env = await makePracticeEnv(envOpts);
  const session = await PracticeSession.start(env.services, 'compute', { ...DEFAULT_PRACTICE_OPTIONS, ...options }, () => env.appState.refresh());
  const { unmount } = renderWithI18n(PracticeSessionView, { services: env.services, appState: env.appState, session }, locale);
  return { ...env, session, unmount };
}

/** Opens the bottom bar's options menu and chooses an item, with a real pointer sequence. */
async function chooseFromOptions(name: string | RegExp) {
  await userEvent.click(screen.getByRole('button', { name: 'Options' }));
  await userEvent.click(screen.getByRole('menuitem', { name }));
}

const labelsOf = (group: HTMLElement, role: 'radio' | 'checkbox') => within(group).getAllByRole(role).map((el) => el.closest('label')?.textContent?.trim());
const textOf = (env: Env, id: string, key: string) => env.services.catalog.questions.find((q) => q.id === id)!.options.find((o) => o.key === key)!.text;

afterEach(() => {
  toasts.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('PracticeSessionView', () => {
  it('renders the question text and options in the session optionOrder', async () => {
    const env = await mount();
    const q = env.session.questions[0];
    const group = screen.getByRole('group', { name: env.services.catalog.questions.find((x) => x.id === q.questionId)!.text });
    expect(group).not.toHaveAttribute('role');
    expect(labelsOf(group, q.multi ? 'checkbox' : 'radio')).toEqual(q.optionOrder.map((k) => textOf(env, q.questionId, k)));
    expect(screen.getByText('1/3')).toBeInTheDocument();
  });

  it('uses radios for single and checkboxes with a hint for multi answers', async () => {
    const env = await mount();
    const multiPos = env.session.questions.findIndex((q) => q.multi);
    const singlePos = env.session.questions.findIndex((q) => !q.multi);
    env.session.goTo(singlePos);
    expect(await screen.findAllByRole('radio')).toHaveLength(4);
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.queryByText('Choose 2')).not.toBeInTheDocument();
    env.session.goTo(multiPos);
    expect(await screen.findAllByRole('checkbox')).toHaveLength(4);
    expect(screen.getByText('Choose 2')).toBeInTheDocument();
  });

  it('selecting calls session.select, persists, and survives navigating away and back', async () => {
    const env = await mount();
    const q = env.session.questions[0];
    const key = q.optionOrder[1];
    await userEvent.click(screen.getByRole('radio', { name: textOf(env, q.questionId, key) }));
    expect(env.saved).toEqual([{ position: 0, selected: q.multi ? [key] : [key] }]);
    await userEvent.click(screen.getByRole('button', { name: 'Next question' }));
    await userEvent.click(screen.getByRole('button', { name: 'Previous question' }));
    const again = q.multi ? 'checkbox' : 'radio';
    expect(screen.getByRole(again, { name: textOf(env, q.questionId, key) })).toBeChecked();
  });

  it('supports several checkboxes on a multi-answer question', async () => {
    const env = await mount();
    const pos = env.session.questions.findIndex((q) => q.multi);
    env.session.goTo(pos);
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Alpha' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Bravo' }));
    expect([...env.session.questions[pos].selected].sort()).toEqual(['A', 'B']);
    await userEvent.click(screen.getByRole('checkbox', { name: 'Alpha' }));
    expect(env.session.questions[pos].selected).toEqual(['B']);
  });

  it('shows an error toast and reverts the control when saving fails', async () => {
    const env = await mount({}, { failSaveAnswer: true });
    const q = env.session.questions[0];
    const name = textOf(env, q.questionId, q.optionOrder[0]);
    await userEvent.click(screen.getByRole(q.multi ? 'checkbox' : 'radio', { name }));
    await waitFor(() =>
      expect(toasts.items).toEqual([expect.objectContaining({ key: 'practice.selectFailed', kind: 'error' })]),
    );
    expect(screen.getByRole(q.multi ? 'checkbox' : 'radio', { name })).not.toBeChecked();
    expect(env.session.questions[0].selected).toEqual([]);
  });

  it('the navigator names answered state, marks the current question and jumps', async () => {
    const env = await mount();
    const nav = screen.getByRole('navigation', { name: 'Questions' });
    expect(within(nav).getAllByRole('button', { name: /^Question \d/ })).toHaveLength(3);
    expect(within(nav).getByRole('button', { name: /^Question 1, unanswered/ })).toHaveAttribute('aria-current', 'step');
    const q = env.session.questions[0];
    await userEvent.click(screen.getByRole(q.multi ? 'checkbox' : 'radio', { name: textOf(env, q.questionId, q.optionOrder[0]) }));
    expect(within(nav).getByRole('button', { name: /^Question 1, answered/ })).toBeInTheDocument();
    await userEvent.click(within(nav).getByRole('button', { name: /^Question 3/ }));
    expect(env.session.index).toBe(2);
    expect(within(nav).getByRole('button', { name: /^Question 3, unanswered/ })).toHaveAttribute('aria-current', 'step');
    expect(screen.getByText('3/3')).toBeInTheDocument();
  });

  it.each([
    ['en', 'Checkpoint 2'],
    ['vi', 'Bài kiểm tra mốc 2'],
  ] as const)('titles a checkpoint exam by its group (%s)', async (locale, heading) => {
    const env = await makePracticeEnv();
    const plan = [{ questionId: 'q1', optionOrder: ['A', 'B', 'C', 'D'] }];
    const session = await PracticeSession.startExam(
      env.services,
      { kind: 'checkpoint', topicId: null, groupIndex: 2, plan, limitMs: 60_000 },
      () => env.appState.refresh(),
    );
    renderWithI18n(PracticeSessionView, { services: env.services, appState: env.appState, session, hideKnowledge: true }, locale);
    expect(screen.getByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
  });

  it('titles the Capstone exam with the Capstone topic', async () => {
    const env = await makePracticeEnv();
    const plan = [{ questionId: 'q1', optionOrder: ['A', 'B', 'C', 'D'] }];
    const session = await PracticeSession.startExam(
      env.services,
      { kind: 'practice', topicId: 'capstone', groupIndex: null, plan, limitMs: 60_000 },
      () => env.appState.refresh(),
    );
    renderWithI18n(PracticeSessionView, { services: env.services, appState: env.appState, session, hideKnowledge: true });
    expect(screen.getByRole('heading', { level: 1, name: env.services.catalog.topic('capstone').title.en })).toBeInTheDocument();
  });

  it('disables Review knowledge with its reason when it is not allowed', async () => {
    const env = await mount({ allowReview: false });
    await chooseFromOptions(/Review knowledge/);
    const item = screen.getByRole('menuitem', { name: /Review knowledge/ });
    expect(item).toHaveAttribute('aria-disabled', 'true');
    expect(item).toHaveAccessibleDescription('Not allowed in this attempt');
    expect(screen.getByRole('tooltip')).toHaveTextContent('Not allowed in this attempt');
    expect(env.session.knowledgeOpen).toBe(false);
  });

  it('opens a read-only knowledge overlay when allowed, without marking anything read', async () => {
    const env = await mount({ allowReview: true });
    await chooseFromOptions('Review knowledge');
    const dlg = await screen.findByRole('dialog', { name: 'Review knowledge' });
    expect(env.session.knowledgeOpen).toBe(true);
    expect(within(dlg).getByText('EC2 basics')).toBeInTheDocument();
    expect(within(dlg).getByText('servers')).toBeInTheDocument();
    expect(within(dlg).queryByRole('link')).not.toBeInTheDocument();
    expect(within(dlg).queryByText('The clock keeps running while you review.')).not.toBeInTheDocument();
    expect(within(dlg).queryByRole('timer')).not.toBeInTheDocument();
    expect(within(dlg).queryByRole('button', { name: /complete/i })).not.toBeInTheDocument();
    await userEvent.click(within(dlg).getByRole('button', { name: 'Close' }));
    expect(env.session.knowledgeOpen).toBe(false);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(env.markReadCalls).toEqual([]);
  });

  it('shows the remaining time in the knowledge dialog title row for a timed run', async () => {
    await mount({ allowReview: true, limitMs: 600_000 });
    await chooseFromOptions('Review knowledge');
    const dlg = await screen.findByRole('dialog', { name: 'Review knowledge' });
    expect(within(dlg).queryByText('The clock keeps running while you review.')).not.toBeInTheDocument();
    const timer = within(dlg).getByRole('timer');
    const close = within(dlg).getByRole('button', { name: 'Close' });
    expect(timer).toHaveTextContent('10:00');
    expect(timer.parentElement).toBe(close.parentElement);
  });

  it('reopening Review knowledge in the same session returns to the saved scroll position', async () => {
    // jsdom has no layout: the dialog body is 1000px of content in a 400px window.
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(1000);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400);
    await mount({ allowReview: true });
    await chooseFromOptions('Review knowledge');
    const first = await screen.findByRole('dialog', { name: 'Review knowledge' });
    first.querySelector<HTMLElement>('.overflow-auto')!.scrollTop = 300;
    await userEvent.click(within(first).getByRole('button', { name: 'Close' }));
    await chooseFromOptions('Review knowledge');
    const reopened = await screen.findByRole('dialog', { name: 'Review knowledge' });
    await waitFor(() => expect(reopened.querySelector<HTMLElement>('.overflow-auto')!.scrollTop).toBe(300));
  });

  it('Submit asks for confirmation and states how many questions are unanswered', async () => {
    const env = await mount();
    const q = env.session.questions[0];
    await userEvent.click(screen.getByRole(q.multi ? 'checkbox' : 'radio', { name: textOf(env, q.questionId, q.optionOrder[0]) }));
    await userEvent.click(screen.getByRole('button', { name: 'Submit' }));
    const dlg = await screen.findByRole('dialog', { name: 'Submit your answers?' });
    expect(within(dlg).getByText('You have 2 unanswered questions.')).toBeInTheDocument();
    await userEvent.click(within(dlg).getByRole('button', { name: 'Cancel' }));
    expect(env.session.submitted).toBe(false);
    await userEvent.click(screen.getByRole('button', { name: 'Submit' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Submit' }));
    await waitFor(() => expect(env.session.submitted).toBe(true));
    expect(env.session.submitReason).toBe('manual');
  });

  it('Exit asks for confirmation; cancel keeps the attempt, confirm discards and goes to the tree', async () => {
    const env = await mount();
    await userEvent.click(screen.getByRole('button', { name: 'Exit' }));
    const dlg = await screen.findByRole('dialog', { name: 'Exit this attempt?' });
    expect(within(dlg).getByText(/will be discarded/)).toBeInTheDocument();
    await userEvent.click(within(dlg).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(env.discarded).toEqual([]);
    env.appState.open({ view: 'practice', topicId: 'compute' });
    await userEvent.click(screen.getByRole('button', { name: 'Exit' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Exit and discard' }));
    await waitFor(() => expect(env.appState.route).toEqual({ view: 'tree' }));
    expect(env.discarded).toEqual([env.session.attemptId]);
  });

  it('a failed Exit shows an error toast, keeps the attempt usable, and Exit can be retried', async () => {
    const env = await mount({}, { failDiscard: 1 });
    env.appState.open({ view: 'practice', topicId: 'compute' });
    await userEvent.click(screen.getByRole('button', { name: 'Exit' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Exit and discard' }));
    await waitFor(() => expect(toasts.items).toEqual([expect.objectContaining({ key: 'practice.exitFailed', kind: 'error' })]));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(env.appState.route).toEqual({ view: 'practice', topicId: 'compute' });
    expect(env.discarded).toEqual([]);
    // Still usable: an answer can be chosen and saved.
    await userEvent.click(screen.getAllByRole(env.session.questions[0].multi ? 'checkbox' : 'radio')[0]);
    await waitFor(() => expect(env.saved).toHaveLength(1));
    // Retry works.
    await userEvent.click(screen.getByRole('button', { name: 'Exit' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Exit and discard' }));
    await waitFor(() => expect(env.appState.route).toEqual({ view: 'tree' }));
    expect(env.discarded).toEqual([env.session.attemptId]);
  });

  it('after a failed Exit the attempt can still be submitted', async () => {
    const env = await mount({}, { failDiscard: 1 });
    await userEvent.click(screen.getByRole('button', { name: 'Exit' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Exit and discard' }));
    await waitFor(() => expect(toasts.items).toEqual([expect.objectContaining({ key: 'practice.exitFailed', kind: 'error' })]));
    await userEvent.click(screen.getByRole('button', { name: 'Submit' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Submit' }));
    await waitFor(() => expect(env.session.submitted).toBe(true));
    expect(env.submittedIds).toEqual([env.session.attemptId]);
  });

  it('shows no countdown without a limit', async () => {
    await mount();
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
  });

  it('ticks with the real elapsed time, formats mm:ss and announces only at milestones', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    vi.setSystemTime(1_000_000);
    const env = await mount({ limitMs: 320_000 }, { now: () => Date.now() });
    const spy = vi.spyOn(env.session, 'tick');
    const timer = screen.getByRole('timer');
    expect(timer).toHaveAttribute('aria-live', 'off');
    expect(timer).toHaveTextContent('05:20');
    await vi.advanceTimersByTimeAsync(1000);
    expect(spy).toHaveBeenLastCalledWith(1000);
    expect(timer).toHaveTextContent('05:19');
    expect(screen.getByTestId('timer-announcement')).toHaveTextContent('');
    // Simulate a late interval: the clock jumps 2.5 s but only one tick fires.
    vi.setSystemTime(Date.now() + 1500);
    await vi.advanceTimersByTimeAsync(1000);
    expect(spy).toHaveBeenLastCalledWith(2500);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(screen.getByTestId('timer-announcement')).toHaveTextContent('5 minutes left');
  });

  it('auto-submits on timeout without a manual submit', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    vi.setSystemTime(1_000_000);
    const env = await mount({ limitMs: 3000 }, { now: () => Date.now() });
    await vi.advanceTimersByTimeAsync(3000);
    expect(env.session.submitted).toBe(true);
    expect(env.session.result).not.toBeNull();
    expect(env.session.submitReason).toBe('timeout');
  });

  it('charges a 2 h gap as at most three seconds in freeze mode', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    vi.setSystemTime(1_000_000);
    await mount({ limitMs: 600_000 }, { now: () => Date.now() });
    vi.setSystemTime(Date.now() + 2 * 60 * 60 * 1000);
    await vi.advanceTimersByTimeAsync(1000);
    expect(screen.getByRole('timer')).toHaveTextContent('09:57');
  });

  it('stops the interval after submit and on unmount', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    vi.setSystemTime(1_000_000);
    const env = await mount({ limitMs: 600_000 }, { now: () => Date.now() });
    const spy = vi.spyOn(env.session, 'tick');
    await vi.advanceTimersByTimeAsync(2000);
    expect(spy).toHaveBeenCalledTimes(2);
    await env.session.submit('manual');
    spy.mockClear();
    await vi.advanceTimersByTimeAsync(3000);
    expect(spy).not.toHaveBeenCalled();

    const second = await mount({ limitMs: 600_000 }, { now: () => Date.now() });
    const spy2 = vi.spyOn(second.session, 'tick');
    second.unmount();
    await vi.advanceTimersByTimeAsync(3000);
    expect(spy2).not.toHaveBeenCalled();
  });

  it('announces the question and moves focus to its legend after navigating', async () => {
    const env = await mount();
    const status = screen.getByTestId('question-announcement');
    expect(status).toHaveTextContent('');
    await userEvent.click(screen.getByRole('button', { name: 'Next question' }));
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(status).toHaveTextContent('Question 2 of 3');
    const text = (pos: number) => env.services.catalog.questions.find((q) => q.id === env.session.questions[pos].questionId)!.text;
    await waitFor(() => expect(document.activeElement?.tagName).toBe('LEGEND'));
    expect(document.activeElement).toHaveTextContent(text(1));
    await userEvent.click(within(screen.getByRole('navigation', { name: 'Questions' })).getByRole('button', { name: /^Question 3/ }));
    expect(status).toHaveTextContent('Question 3 of 3');
  });

  it('announces consecutive clears on the same question', async () => {
    await mount();
    const user = userEvent.setup();
    const radio = screen.getAllByRole('radio')[0];
    const status = screen.getByTestId('question-announcement');
    await user.click(radio);
    await user.click(radio);
    expect(status).toHaveTextContent('Selection cleared.');
    await user.click(radio);
    expect(radio).toBeChecked();

    const announcements: (string | null)[] = [];
    const observer = new MutationObserver(() => { announcements.push(status.textContent); });
    observer.observe(status, { characterData: true, childList: true, subtree: true });
    try {
      await user.click(radio);
      expect(announcements).toEqual(['', 'Selection cleared.']);
    } finally {
      observer.disconnect();
    }
  });

  it('opens the next question scrolled to the top of the middle band', async () => {
    await mount();
    const band = document.querySelector('legend')!.closest<HTMLElement>('.overflow-y-auto')!;
    band.scrollTop = 240;
    await userEvent.click(screen.getByRole('button', { name: 'Next question' }));
    await waitFor(() => expect(document.activeElement?.tagName).toBe('LEGEND'));
    expect(band.scrollTop).toBe(0);
  });

  it('completes a whole attempt with the keyboard only', async () => {
    const env = await mount();
    const tabTo = async (match: (el: Element) => boolean) => {
      for (let i = 0; i < 40 && !match(document.activeElement!); i++) await userEvent.tab();
      expect(match(document.activeElement!)).toBe(true);
    };
    const button = (name: string) => (el: Element) => el.tagName === 'BUTTON' && el.textContent?.trim() === name;
    for (let n = 0; n < 3; n++) {
      await tabTo((el) => el.tagName === 'INPUT');
      await userEvent.keyboard(' ');
      expect(env.session.questions[n].selected).toHaveLength(1);
      if (n < 2) {
        await tabTo(button('Next question'));
        await userEvent.keyboard('{Enter}');
      }
    }
    await tabTo(button('Submit'));
    await userEvent.keyboard('{Enter}');
    const dlg = await screen.findByRole('dialog', { name: 'Submit your answers?' });
    await tabTo((el) => dlg.contains(el) && button('Submit')(el));
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(env.session.submitted).toBe(true));
    expect(env.session.submitReason).toBe('manual');
  });

  it('marks the English question and options with lang="en"', async () => {
    const env = await mount();
    const q = env.services.catalog.questions.find((x) => x.id === env.session.questions[0].questionId)!;
    const group = screen.getByRole('group', { name: q.text });
    expect(group.querySelector('legend')).toHaveAttribute('lang', 'en');
    const options = group.querySelectorAll('label > span');
    expect(options.length).toBeGreaterThan(0);
    for (const o of options) expect(o).toHaveAttribute('lang', 'en');
  });

  it('a time-out whose submit fails says the attempt was not saved, not the clock', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    vi.setSystemTime(1_000_000);
    const env = await mount({ limitMs: 2_000 }, { now: () => Date.now() });
    vi.spyOn(env.services.repos.attempts, 'markSubmitted').mockRejectedValue(new Error('disk full'));
    await vi.advanceTimersByTimeAsync(3_000);
    vi.useRealTimers();
    await waitFor(() => expect(toasts.items).toContainEqual(expect.objectContaining({ key: 'practice.timeoutSubmitFailed', kind: 'error' })));
    expect(toasts.items).not.toContainEqual(expect.objectContaining({ key: 'practice.tickFailed' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

async function mountPowers(locale: 'en' | 'vi' = 'en', help = true) {
  const env = await makePracticeEnv();
  const plan = ['q1', 'q2', 'q3'].map((questionId) => ({ questionId, optionOrder: ['A', 'B', 'C', 'D'] }));
  const session = await PracticeSession.startExam(env.services, { kind: 'checkpoint', topicId: null, groupIndex: 1, plan, limitMs: 60_000, help }, () => env.appState.refresh());
  renderWithI18n(PracticeSessionView, { services: env.services, appState: env.appState, session, hideKnowledge: true }, locale);
  return { ...env, session };
}

/** Names of the bottom bar's buttons in DOM order: the aria-label of an icon button, else its text. */
const bottomBarNames = () =>
  within(screen.getByTestId('session-bottom-bar'))
    .getAllByRole('button')
    .map((button) => button.getAttribute('aria-label') ?? button.textContent?.trim());

describe('question screen bands', () => {
  it('keeps the bottom bar order: options, exit, submit', async () => {
    await mount({}, {}, 'vi');
    expect(bottomBarNames()).toEqual(['Câu trước', 'Câu kế tiếp', 'Tùy chọn', 'Thoát', 'Nộp bài']);
  });

  it('hides the options button when the menu would be empty', async () => {
    await mountPowers('en', false);
    expect(bottomBarNames()).toEqual(['Previous question', 'Next question', 'Exit', 'Review']);
    expect(screen.getByTestId('session-top-band')).toHaveAttribute('data-mode', 'checkpoint');
  });

  it('marks a topic practice with the practice mode', async () => {
    await mount();
    expect(screen.getByTestId('session-top-band')).toHaveAttribute('data-mode', 'practice');
  });

  it('reveals through the options menu', async () => {
    const user = userEvent.setup();
    const { session } = await mountPowers('vi');
    await user.click(screen.getByRole('button', { name: 'Tùy chọn' }));
    await user.click(screen.getByRole('menuitem', { name: /Hiện đáp án đúng/ }));
    expect(await screen.findByText('Because alpha.')).toBeInTheDocument();
    expect(session.questions[0].revealed).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Tùy chọn' }));
    expect(screen.getByRole('menuitem', { name: /Hiện đáp án đúng/ })).toHaveTextContent('2/3');
  });

  it('shows no text under buttons', async () => {
    const user = userEvent.setup();
    await mount({ allowReview: false });
    for (const id of ['review-reason', 'reveal-reason', 'eliminate-reason']) expect(document.getElementById(id)).toBeNull();
    expect(screen.queryByText('Not allowed in this attempt')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Options' }));
    const item = screen.getByRole('menuitem', { name: 'Review knowledge' });
    expect(item).toHaveAttribute('aria-disabled', 'true');
    expect(item).toHaveAccessibleDescription('Not allowed in this attempt');
  });

  it('reports a failed help as a toast', async () => {
    const user = userEvent.setup();
    const { session } = await mountPowers();
    vi.spyOn(session, 'reveal').mockRejectedValue(new Error('disk full'));
    await user.click(screen.getByRole('button', { name: 'Options' }));
    await user.click(screen.getByRole('menuitem', { name: /Show the correct answer/ }));
    await waitFor(() => expect(toasts.items).toEqual([expect.objectContaining({ key: 'practice.selectFailed', kind: 'error' })]));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('jumps with the strip, announces the question and focuses its legend', async () => {
    const user = userEvent.setup();
    const env = await mount();
    const surface = screen.getByTestId('question-strip-hit');
    vi.spyOn(surface, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 300, 28));
    await user.pointer({ target: surface, coords: { clientX: 250, clientY: 14 }, keys: '[MouseLeft]' });
    expect(env.session.index).toBe(2);
    expect(screen.getByTestId('question-announcement')).toHaveTextContent('Question 3 of 3');
    const text = env.services.catalog.questions.find((q) => q.id === env.session.questions[2].questionId)!.text;
    await waitFor(() => expect(document.activeElement?.tagName).toBe('LEGEND'));
    expect(document.activeElement).toHaveTextContent(text);
  });
});

describe('session help controls', () => {
  const menuItemNames = () => screen.getAllByRole('menuitem').map((item) => item.textContent?.trim());

  it('offers no help items when help is off', async () => {
    await mount({ showAnswer: false });
    await userEvent.click(screen.getByRole('button', { name: 'Options' }));
    expect(menuItemNames()).toEqual(['Review knowledge']);
  });
  it('offers one reveal item in reveal mode', async () => {
    await mount({ showAnswer: true });
    await userEvent.click(screen.getByRole('button', { name: 'Options' }));
    expect(menuItemNames()).toEqual(['Review knowledge', 'Show answer']);
  });
  it('offers both powers with remaining counts', async () => {
    await mountPowers();
    await userEvent.click(screen.getByRole('button', { name: 'Options' }));
    expect(menuItemNames()).toEqual(['Show the correct answer 3/3', 'Remove 2 wrong answers 3/3']);
  });
  it('reveals the current question when chosen', async () => {
    const { session } = await mount({ showAnswer: true });
    session.goTo(1);
    await screen.findByText('2/3');
    await chooseFromOptions('Show answer');
    expect(session.questions[1].revealed).toBe(true);
    expect(session.questions[0].revealed).toBe(false);
  });
  it('disables elimination with its reason after revealing', async () => {
    await mountPowers();
    await chooseFromOptions(/Show the correct answer/);
    await userEvent.click(screen.getByRole('button', { name: 'Options' }));
    const eliminate = screen.getByRole('menuitem', { name: /Remove 2 wrong answers/ });
    expect(eliminate).toHaveAttribute('aria-disabled', 'true');
    expect(eliminate).toHaveAccessibleDescription('Cannot eliminate answers after revealing the answer.');
  });
  it('disables powers when no uses remain', async () => {
    const { session } = await mountPowers();
    for (let i = 0; i < 3; i++) { await session.eliminate(i); await session.reveal(i); }
    await userEvent.click(screen.getByRole('button', { name: 'Options' }));
    const reveal = screen.getByRole('menuitem', { name: /Show the correct answer/ });
    const eliminate = screen.getByRole('menuitem', { name: /Remove 2 wrong answers/ });
    expect(reveal).toHaveAttribute('aria-disabled', 'true');
    expect(reveal).toHaveTextContent('0/3');
    expect(eliminate).toHaveAttribute('aria-disabled', 'true');
    expect(eliminate).toHaveTextContent('0/3');
  });
  it('announces a help result in the status region', async () => {
    await mountPowers();
    await chooseFromOptions(/Remove 2 wrong answers/);
    expect(screen.getByTestId('question-announcement')).toHaveTextContent('Wrong answers eliminated.');
  });
  it('places the helps in the options menu of the bottom bar', async () => {
    await mountPowers();
    const bar = screen.getByTestId('session-bottom-bar');
    await userEvent.click(within(bar).getByRole('button', { name: 'Options' }));
    expect(within(bar).getByRole('menu', { name: 'Options' })).toContainElement(screen.getByRole('menuitem', { name: /Show the correct answer/ }));
    expect(bar).toContainElement(screen.getByRole('button', { name: 'Review' }));
  });
});

/** Starts a three-question checkpoint or Capstone exam (the Capstone exam needs its exam topic in the catalog). */
async function mountExam(kind: 'checkpoint' | 'capstone' = 'checkpoint', locale: 'en' | 'vi' = 'en', count = 3) {
  const rawCatalog = makePracticeRawCatalog();
  if (kind === 'capstone') rawCatalog.topics.push(makeTopic({ id: 'capstone-exam-1', order: 14, tier: 'exam' }));
  const first = rawCatalog.questions[0];
  for (let n = 4; n <= count; n++) rawCatalog.questions.push({ ...first, id: `q${n}` });
  const env = await makePracticeEnv({ rawCatalog });
  const plan = rawCatalog.questions.map(({ id }) => ({ questionId: id, optionOrder: ['A', 'B', 'C', 'D'] }));
  const session = await PracticeSession.startExam(
    env.services,
    kind === 'checkpoint'
      ? { kind: 'checkpoint', topicId: null, groupIndex: 1, plan, limitMs: 600_000 }
      : { kind: 'practice', topicId: 'capstone-exam-1', groupIndex: null, plan, limitMs: 600_000 },
    () => env.appState.refresh(),
  );
  renderWithI18n(PracticeSessionView, { services: env.services, appState: env.appState, session, hideKnowledge: true }, locale);
  return { ...env, session };
}

async function answerAll(session: PracticeSession) {
  for (const q of session.questions) await session.select(q.position, [q.optionOrder[0]]);
}

const listTrigger = () => within(screen.getByRole('navigation', { name: 'Questions' })).queryByRole('button', { name: /^\d+ \/ \d+ answered$/ });

describe('exam review passes', () => {
  async function openReview(flagged: number[] = []) {
    const user = userEvent.setup();
    const { session } = await mountExam('checkpoint', 'vi', 7);
    await answerAll(session);
    for (const position of flagged) await session.toggleFlag(position);
    session.goTo(1);
    await user.click(screen.getByRole('button', { name: 'Xem lại' }));
    return { user, session };
  }

  async function startFlaggedPass() {
    const review = await openReview([0, 2, 3, 4, 5]);
    await review.user.selectOptions(screen.getByRole('combobox', { name: 'Lọc theo trạng thái' }), 'flagged');
    await review.user.click(screen.getByRole('button', { name: 'Xem lại tất cả 5' }));
    return review;
  }

  const next = () => screen.getByRole('button', { name: 'Câu kế tiếp' });
  const bottom = () => within(screen.getByTestId('session-bottom-bar'));
  const backToReview = () => screen.getByRole('button', { name: 'Về trang xem lại' });

  it('opens the existing submit dialog from review and submits manually on confirmation', async () => {
    const { user, session } = await openReview();
    const submit = vi.spyOn(session, 'submit');
    expect(screen.queryByRole('navigation', { name: 'Danh sách câu hỏi' })).not.toBeInTheDocument();
    expect(screen.getByRole('timer')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Nộp bài' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Nộp bài?' }));
    expect(dialog.getByText('Bạn đã trả lời tất cả các câu.')).toBeVisible();
    expect(submit).not.toHaveBeenCalled();
    await user.click(dialog.getByRole('button', { name: 'Nộp bài' }));
    await waitFor(() => expect(submit).toHaveBeenCalledExactlyOnceWith('manual'));
  });

  it('keeps the flagged pass fixed when unflagging and returns to review after the last question', async () => {
    const { user, session } = await startFlaggedPass();
    expect(screen.getByText('Câu gắn cờ 1 / 5')).toBeVisible();
    expect(bottom().getByText('1 / 5')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Đã gắn cờ' }));
    await waitFor(() => expect(session.questions[0].flagged).toBe(false));
    expect(screen.getByText('Câu gắn cờ 1 / 5')).toBeVisible();
    for (const position of [2, 3, 4, 5]) {
      await user.click(next());
      expect(session.index).toBe(position);
    }
    expect(bottom().getByText('5 / 5')).toBeVisible();
    await user.click(next());
    expect(screen.getByRole('heading', { name: 'Xem lại bài làm' })).toHaveFocus();
  });

  it('ends a pass when picking a strip segment', async () => {
    const { user, session } = await startFlaggedPass();
    const strip = screen.getByTestId('question-strip-hit');
    vi.spyOn(strip, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 70, 28));
    await user.pointer({ target: strip, keys: '[MouseLeft]', coords: { clientX: 65 } });
    expect(session.index).toBe(6);
    expect(screen.queryByRole('button', { name: 'Về trang xem lại' })).not.toBeInTheDocument();
    expect(bottom().getByText('7/7')).toBeVisible();
  });

  it('opens one question as a pass of one and returns to the original question', async () => {
    const { user, session } = await openReview();
    const page = within(screen.getByTestId('review-page'));
    await user.click(page.getByRole('button', { name: /^Câu 4\b/ }));
    expect(session.index).toBe(3);
    expect(screen.getByText('Câu 4', { exact: true })).toBeVisible();
    expect(bottom().getByText('1 / 1')).toBeVisible();
    expect(bottom().getByRole('button', { name: 'Câu trước' })).toBeDisabled();
    await user.click(backToReview());
    await user.click(within(screen.getByTestId('review-page')).getByRole('button', { name: 'Quay về' }));
    expect(session.index).toBe(1);
    expect(bottom().getByText('2/7')).toBeVisible();
  });

  it.each([
    ['searchbox', 'Tìm câu hỏi'],
    ['combobox', 'Lọc theo trạng thái'],
  ] as const)('keeps the review page open when Esc is pressed in the %s', async (role, name) => {
    const { user } = await openReview();
    const field = screen.getByRole(role, { name });
    field.focus();
    expect(field).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.getByTestId('review-page')).toBeVisible();
  });

  it('returns to the exam when Esc is pressed on the review heading', async () => {
    const { user, session } = await openReview();
    expect(screen.getByRole('heading', { name: 'Xem lại bài làm' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.queryByTestId('review-page')).not.toBeInTheDocument();
    expect(session.index).toBe(1);
  });

  it('can return to review and submit after an answer is cleared during a pass', async () => {
    const { user, session } = await openReview();
    await user.click(within(screen.getByTestId('review-page')).getByRole('button', { name: /^Câu 1\b/ }));
    await session.select(0, []);
    await user.click(next());
    await user.selectOptions(screen.getByRole('combobox', { name: 'Lọc theo trạng thái' }), 'unanswered');
    expect(screen.getByRole('button', { name: /^Câu 1\b/ })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Nộp bài' }));
    expect(within(await screen.findByRole('dialog')).getByText('Bạn còn 1 câu chưa trả lời.')).toBeVisible();
  });

  it.each(['filtered pass', 'single-question visit'] as const)('keeps the review filter and query after a %s', async (visit) => {
    const { user } = await openReview([0, 2]);
    await user.selectOptions(screen.getByRole('combobox', { name: 'Lọc theo trạng thái' }), 'flagged');
    await user.type(screen.getByRole('searchbox', { name: 'Tìm câu hỏi' }), '3');
    expect(screen.getByText('Hiển thị 1 / 7 câu')).toBeVisible();

    const page = within(screen.getByTestId('review-page'));
    const start = visit === 'filtered pass'
      ? page.getByRole('button', { name: 'Xem lại tất cả 2' })
      : page.getByRole('button', { name: /^Câu 3\b/ });
    await user.click(start);
    await user.click(backToReview());

    expect(screen.getByRole('combobox', { name: 'Lọc theo trạng thái' })).toHaveValue('flagged');
    expect(screen.getByRole('searchbox', { name: 'Tìm câu hỏi' })).toHaveValue('3');
    expect(screen.getByText('Hiển thị 1 / 7 câu')).toBeVisible();
  });

  it.each(['filtered pass', 'single-question visit'] as const)('the bottom Review button returns after clearing an answer in a %s', async (visit) => {
    const { user, session } = await openReview([0, 2]);
    const page = within(screen.getByTestId('review-page'));
    await user.selectOptions(page.getByRole('combobox', { name: 'Lọc theo trạng thái' }), 'flagged');
    const start = visit === 'filtered pass'
      ? page.getByRole('button', { name: 'Xem lại tất cả 2' })
      : page.getByRole('button', { name: /^Câu 1\b/ });
    await user.click(start);
    await session.select(0, []);

    const review = bottom().getByRole('button', { name: 'Xem lại' });
    await user.click(review);
    const reopened = within(screen.getByTestId('review-page'));
    await user.selectOptions(reopened.getByRole('combobox', { name: 'Lọc theo trạng thái' }), 'unanswered');
    expect(reopened.getByRole('button', { name: /^Câu 1\b/ })).toBeVisible();
  });
});

describe('exam tools, question list and the review button', () => {
  it.each(['checkpoint', 'capstone'] as const)('exam modes render no submit button on the exam screen (%s)', async (kind) => {
    await mountExam(kind);
    expect(screen.getByTestId('session-top-band')).toHaveAttribute('data-mode', kind);
    expect(screen.queryByRole('button', { name: 'Submit' })).not.toBeInTheDocument();
    expect(bottomBarNames()).toEqual(['Previous question', 'Next question', 'Exit', 'Review']);
    expect(screen.getByTestId('exam-tool-row')).toBeInTheDocument();
  });

  it('practice keeps Nộp bài and has no tool row', async () => {
    await mount({}, {}, 'vi');
    expect(within(screen.getByTestId('session-bottom-bar')).getByRole('button', { name: 'Nộp bài' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xem lại' })).not.toBeInTheDocument();
    expect(screen.queryByTestId('exam-tool-row')).not.toBeInTheDocument();
    expect(screen.queryByTestId('review-page')).not.toBeInTheDocument();
  });

  it('practice opens the question list from the strip', async () => {
    const user = userEvent.setup();
    await mount();
    await user.click(listTrigger()!);
    expect(await screen.findByRole('dialog', { name: 'Question list' })).toBeInTheDocument();
  });

  it('daily review has no list trigger', async () => {
    const env = await makePracticeEnv();
    const session = await PracticeSession.startReview(env.services, ['q1', 'q2'], () => env.appState.refresh());
    renderWithI18n(PracticeSessionView, { services: env.services, appState: env.appState, session });
    expect(screen.getByTestId('session-top-band')).toHaveAttribute('data-mode', 'review');
    expect(listTrigger()).toBeNull();
    expect(screen.queryByTestId('exam-tool-row')).not.toBeInTheDocument();
  });

  it('Xem lại is disabled with N remaining and its description says so', async () => {
    const user = userEvent.setup();
    const { session } = await mountExam('checkpoint', 'vi');
    const review = within(screen.getByTestId('session-bottom-bar')).getByRole('button', { name: 'Xem lại' });
    // Locked with aria-disabled, not native disabled, so it stays focusable and its tooltip shows on focus.
    expect(review).toHaveAttribute('aria-disabled', 'true');
    expect(review).not.toBeDisabled();
    expect(review).toHaveAccessibleDescription('Làm hết 3 câu để xem lại. Còn 3 câu.');
    expect(review.querySelector('[data-tooltip]')).toHaveTextContent('Làm hết 3 câu để xem lại. Còn 3 câu.');
    review.focus();
    expect(review).toHaveFocus();
    await user.keyboard('{Enter}');
    await user.click(review);
    expect(screen.queryByTestId('review-page')).not.toBeInTheDocument();
    await session.select(0, ['A']);
    await waitFor(() => expect(review).toHaveAccessibleDescription('Làm hết 3 câu để xem lại. Còn 2 câu.'));
    expect(review).toHaveAttribute('aria-disabled', 'true');
  });

  it.each([
    ['checkpoint', 'vi', 'Xem lại', 'Nộp bài'],
    ['checkpoint', 'en', 'Review', 'Submit'],
    ['practice', 'vi', 'Nộp bài', 'Xem lại'],
    ['practice', 'en', 'Submit', 'Review'],
  ] as const)('the %s action button reserves the width of both labels (%s)', async (kind, locale, shown, reserved) => {
    if (kind === 'practice') await mount({}, {}, locale);
    else await mountExam(kind, locale);
    const button = within(screen.getByTestId('session-bottom-bar')).getByRole('button', { name: shown });
    // Both labels share one grid cell, so Exit and Options sit at the same x whichever label is shown.
    const slot = button.querySelector('[data-action-slot]');
    expect(slot).toHaveClass('grid');
    const [label, reserve] = Array.from(slot!.children);
    expect(label).toHaveTextContent(shown);
    expect(label).toHaveClass('[grid-area:1/1]');
    expect(reserve).toHaveAttribute('aria-hidden', 'true');
    expect(reserve).toHaveAttribute('data-reserve', reserved);
    expect(reserve).toHaveClass('invisible', '[grid-area:1/1]', 'before:content-[attr(data-reserve)]');
    // The reserved label is drawn by CSS only, so it never adds to the text or the accessible name.
    expect(slot!.textContent?.trim()).toBe(shown);
  });

  it('Draw mode disables the helps that change the answer', async () => {
    const user = userEvent.setup();
    const { session } = await mountPowers();
    await user.click(screen.getByRole('button', { name: 'Draw' }));
    await user.click(screen.getByRole('button', { name: 'Options' }));
    for (const name of [/Show the correct answer/, /Remove 2 wrong answers/]) {
      const item = screen.getByRole('menuitem', { name });
      expect(item).toHaveAttribute('aria-disabled', 'true');
      expect(item).toHaveAccessibleDescription('Answer selection locked. Drag to draw.');
    }
    await user.click(screen.getByRole('menuitem', { name: /Remove 2 wrong answers/ }));
    await user.click(screen.getByRole('menuitem', { name: /Show the correct answer/ }));
    expect(session.questions[0].eliminated).toEqual([]);
    expect(session.questions[0].revealed).toBe(false);
  });

  it.each([
    [/Show the correct answer/, 'reveal'],
    [/Remove 2 wrong answers/, 'eliminate'],
  ] as const)('Highlight mode leaves %s enabled and usable', async (name, help) => {
    const user = userEvent.setup();
    const { session } = await mountPowers();
    await user.click(screen.getByRole('button', { name: 'Highlight' }));
    await user.click(screen.getByRole('button', { name: 'Options' }));
    const item = screen.getByRole('menuitem', { name });
    expect(item).not.toHaveAttribute('aria-disabled', 'true');
    await user.click(item);
    if (help === 'reveal') await waitFor(() => expect(session.questions[0].revealed).toBe(true));
    else await waitFor(() => expect(session.questions[0].eliminated).toHaveLength(2));
  });

  it('the helps are enabled again after leaving draw mode', async () => {
    const user = userEvent.setup();
    await mountPowers();
    await user.click(screen.getByRole('button', { name: 'Draw' }));
    await user.click(screen.getByRole('button', { name: 'Back' }));
    await user.click(screen.getByRole('button', { name: 'Options' }));
    expect(screen.getByRole('menuitem', { name: /Show the correct answer/ })).not.toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('menuitem', { name: /Remove 2 wrong answers/ })).not.toHaveAttribute('aria-disabled', 'true');
  });

  it('Xem lại opens the review page when all answered', async () => {
    const user = userEvent.setup();
    const { session } = await mountExam('checkpoint', 'vi');
    await answerAll(session);
    const review = within(screen.getByTestId('session-bottom-bar')).getByRole('button', { name: 'Xem lại' });
    await waitFor(() => expect(review).not.toHaveAttribute('aria-disabled'));
    expect(review).toBeEnabled();
    expect(review).not.toHaveAccessibleDescription();
    await user.click(review);
    expect(await screen.findByTestId('review-page')).toBeInTheDocument();
    expect(session.submitted).toBe(false);
  });

  it('next on the last question opens review in capstone when all answered', async () => {
    const user = userEvent.setup();
    const { session } = await mountExam('capstone');
    session.goTo(2);
    const next = await screen.findByRole('button', { name: 'Next question' });
    await waitFor(() => expect(screen.getByText('3/3')).toBeInTheDocument());
    expect(next).toBeDisabled();
    await answerAll(session);
    await waitFor(() => expect(next).toBeEnabled());
    await user.click(next);
    expect(await screen.findByTestId('review-page')).toBeInTheDocument();
  });

  it.each(['practice', 'daily review'] as const)('next on the last question stays in %s even if enabled', async (mode) => {
    const user = userEvent.setup();
    let session: PracticeSession;
    if (mode === 'practice') {
      ({ session } = await mount());
    } else {
      const env = await makePracticeEnv();
      session = await PracticeSession.startReview(env.services, ['q1', 'q2'], () => env.appState.refresh());
      renderWithI18n(PracticeSessionView, { services: env.services, appState: env.appState, session });
    }
    await answerAll(session);
    const last = session.questions.length - 1;
    session.goTo(last);
    const next = screen.getByRole('button', { name: 'Next question' });
    await waitFor(() => expect(next).toBeDisabled());
    next.removeAttribute('disabled');
    await user.click(next);
    expect(screen.queryByTestId('review-page')).not.toBeInTheDocument();
    expect(session.index).toBe(last);
  });

  it('the tool row comes before the question legend in DOM order', async () => {
    await mountExam('capstone');
    const row = screen.getByTestId('exam-tool-row');
    const legend = document.querySelector('legend')!;
    expect(row.compareDocumentPosition(legend) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(row).toHaveClass('h-12', 'sticky', 'top-0');
    expect(row.parentElement).toHaveClass('pt-6');
  });

  it('changing question returns to answer mode', async () => {
    const user = userEvent.setup();
    await mountExam();
    await user.click(screen.getByRole('button', { name: 'Draw' }));
    expect(document.querySelector('fieldset')).toHaveAttribute('data-locked');
    await user.click(screen.getByRole('button', { name: 'Next question' }));
    await waitFor(() => expect(screen.getByText('2/3')).toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Draw' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByRole('button', { name: 'Back' })).not.toBeInTheDocument();
    expect(document.querySelector('fieldset')).not.toHaveAttribute('data-locked');
  });

  it('Escape leaves draw mode but not while the list dialog is open', async () => {
    const user = userEvent.setup();
    await mountExam();
    await user.click(screen.getByRole('button', { name: 'Draw' }));
    await user.click(listTrigger()!);
    expect(await screen.findByRole('dialog', { name: 'Question list' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Back' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Back' })).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Draw' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('entering draw always selects the pen, even after the eraser was used', async () => {
    const user = userEvent.setup();
    await mountExam();
    await user.click(screen.getByRole('button', { name: 'Draw' }));
    await user.click(screen.getByRole('button', { name: 'Eraser' }));
    expect(screen.getByRole('button', { name: 'Eraser' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Back' }));
    await user.click(screen.getByRole('button', { name: 'Draw' }));
    expect(screen.getByRole('button', { name: 'Pen' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Eraser' })).toHaveAttribute('aria-pressed', 'false');
  });

  it.each([
    ['Draw', 'Pen', '{Enter}'],
    ['Draw', 'Pen', '{Escape}'],
    ['Highlight', 'Highlight', '{Enter}'],
    ['Highlight', 'Highlight', '{Escape}'],
  ])('keyboard focus follows the tool row: %s → %s, then back with %s', async (opener, active, leave) => {
    const user = userEvent.setup();
    await mountExam();
    screen.getByRole('button', { name: opener }).focus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: active })));
    expect(screen.getByRole('button', { name: active })).toHaveAttribute('aria-pressed', 'true');
    if (leave === '{Enter}') screen.getByRole('button', { name: 'Back' }).focus();
    await user.keyboard(leave);
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Back' })).not.toBeInTheDocument());
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: opener })));
  });

  it('flag toggles and shows on the strip', async () => {
    const user = userEvent.setup();
    const { session } = await mountExam();
    expect(screen.queryByTestId('question-strip-flag')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Flag' }));
    await waitFor(() => expect(session.questions[0].flagged).toBe(true));
    expect(screen.getByRole('button', { name: 'Flagged' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByTestId('question-strip-flag')).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Flagged' }));
    await waitFor(() => expect(session.questions[0].flagged).toBe(false));
    expect(screen.queryByTestId('question-strip-flag')).not.toBeInTheDocument();
  });

  it('a failed flag save shows an error toast', async () => {
    const user = userEvent.setup();
    const { session, services } = await mountExam();
    vi.spyOn(services.repos.attempts, 'saveFlag').mockRejectedValue(new Error('disk full'));
    await user.click(screen.getByRole('button', { name: 'Flag' }));
    await waitFor(() => expect(toasts.items).toEqual([expect.objectContaining({ key: 'practice.tools.saveFailed', kind: 'error' })]));
    expect(session.questions[0].flagged).toBe(false);
  });

  it('clearing strokes and highlights saves empty lists', async () => {
    const user = userEvent.setup();
    const { session, services } = await mountExam();
    const strokes = vi.spyOn(services.repos.attempts, 'saveStrokes');
    const highlights = vi.spyOn(services.repos.attempts, 'saveHighlights');
    await session.setStrokes(0, [{ points: [[0.1, 0.1], [0.2, 0.2]] }]);
    await session.setHighlights(0, [{ part: 'stem', start: 0, end: 4 }]);
    await user.click(screen.getByRole('button', { name: 'Draw' }));
    await user.click(screen.getByRole('button', { name: 'Clear all' }));
    await waitFor(() => expect(strokes).toHaveBeenLastCalledWith(session.attemptId, 0, []));
    await user.click(screen.getByRole('button', { name: 'Back' }));
    await user.click(screen.getByRole('button', { name: 'Highlight' }));
    await user.click(screen.getByRole('button', { name: 'Eraser' }));
    await waitFor(() => expect(highlights).toHaveBeenLastCalledWith(session.attemptId, 0, []));
  });
});
