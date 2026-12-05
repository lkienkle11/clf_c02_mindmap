import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import type { Locale } from '@/i18n/i18n.svelte';
import { makePracticeEnv } from '@/testing/practice-env';
import { renderWithI18n } from '@/testing/render-with-i18n';
import { makeQuestion } from '@/testing/fixtures';
import { toasts } from '@/ui/toast.svelte';
import { DEFAULT_PRACTICE_OPTIONS, PracticeSession } from '../index';
import type { SessionQuestion } from '../index';
import QuestionPanel from './QuestionPanel.svelte';

const KEYS = ['A', 'B', 'C', 'D'];
const options = KEYS.map((k) => ({ key: k, text: `Opt ${k}` }));

function sessionItem(over: Partial<SessionQuestion>): SessionQuestion {
  return { position: 1, questionId: 'q1', optionOrder: KEYS, multi: false, selected: [], unscored: false, revealed: false, eliminated: [], flagged: false, highlights: [], strokes: [], ...over };
}

function renderPanel(over: Partial<SessionQuestion>, question = makeQuestion({ options, correct: ['A'] }), locale: Locale = 'en') {
  const select = vi.fn().mockResolvedValue(undefined);
  const onannounce = vi.fn();
  const session = { select, questions: [] } as unknown as PracticeSession;
  const view = renderWithI18n(QuestionPanel, { session, item: sessionItem(over), question, onannounce }, locale);
  return { select, onannounce, ...view };
}

const input = (key: string): HTMLInputElement => document.querySelector<HTMLInputElement>(`input[value="${key}"]`)!;
const rowOf = (key: string): HTMLElement => input(key).closest('label') as HTMLElement;

describe('QuestionPanel reveal and eliminate', () => {
  it('a revealed question marks correct options green with the correct badge', () => {
    renderPanel({ revealed: true, selected: [] });
    expect(rowOf('A').className).toContain('border-leaf-done');
    expect(within(rowOf('A')).getByText('Correct answer')).toBeInTheDocument();
    expect(rowOf('B').className).not.toContain('border-leaf-done');
  });

  it('a revealed question marks a picked wrong option red with the wrong badge', () => {
    renderPanel({ revealed: true, selected: ['B'] });
    expect(rowOf('B').className).toContain('border-danger');
    expect(within(rowOf('B')).getByText('Your answer · Incorrect')).toBeInTheDocument();
  });

  it('the explanation appears only when revealed', () => {
    const question = makeQuestion({ options, correct: ['A'], explanation: 'Because A.' });
    const hidden = renderPanel({ revealed: false }, question);
    expect(screen.queryByText('Because A.')).not.toBeInTheDocument();
    expect(screen.queryByText('Explanation')).not.toBeInTheDocument();
    hidden.unmount();
    renderPanel({ revealed: true }, question);
    expect(screen.getByText('Because A.')).toBeInTheDocument();
    expect(screen.getByText('Explanation')).toBeInTheDocument();
  });

  it('inputs stay enabled after reveal and changing the answer calls session.select', async () => {
    const { select } = renderPanel({ revealed: true, selected: ['A'] });
    const radioB = screen.getByRole('radio', { name: 'Opt B' });
    expect(radioB).toBeEnabled();
    await userEvent.click(radioB);
    expect(select).toHaveBeenCalledWith(1, ['B']);
  });

  it('eliminated options are disabled, struck through and carry the hidden "Đã loại" text', () => {
    renderPanel({ eliminated: ['B'] }, undefined, 'vi');
    expect(input('B')).toBeDisabled();
    expect(input('A')).toBeEnabled();
    expect(rowOf('B').className).toContain('line-through');
    expect(rowOf('B').className).toContain('opacity-60');
    expect(within(rowOf('B')).getByText('Đã loại')).toBeInTheDocument();
    expect(within(rowOf('A')).queryByText('Đã loại')).not.toBeInTheDocument();
  });

  it('a not revealed question shows no badges and no explanation', () => {
    const question = makeQuestion({ options, correct: ['A'], explanation: 'Because A.' });
    renderPanel({ revealed: false, selected: ['A'] }, question);
    expect(screen.queryByText('Your answer · Correct')).not.toBeInTheDocument();
    expect(screen.queryByText('Correct answer')).not.toBeInTheDocument();
    expect(screen.queryByText('Because A.')).not.toBeInTheDocument();
    expect(screen.queryByText('Explanation')).not.toBeInTheDocument();
    expect(screen.queryByText('No explanation for this question yet')).not.toBeInTheDocument();
    expect(rowOf('A').className).not.toContain('border-leaf-done');
  });

  it('reveal does not change the number of option rows', () => {
    const hidden = renderPanel({ revealed: false, selected: ['A'] });
    expect(screen.getAllByRole('radio')).toHaveLength(4);
    hidden.unmount();
    renderPanel({ revealed: true, selected: ['A'] });
    expect(screen.getAllByRole('radio')).toHaveLength(4);
  });

  it('a revealed question without explanation shows the no-explanation text', () => {
    renderPanel({ revealed: true, selected: ['B'] });
    expect(screen.getByText('No explanation for this question yet')).toBeInTheDocument();
  });

  it('option rows stay lang en and the eliminated label uses the interface language', () => {
    renderPanel({ eliminated: ['B'] }, undefined, 'vi');
    for (const key of KEYS) {
      const spans = Array.from(rowOf(key).children).filter((c): c is HTMLElement => c.tagName === 'SPAN');
      expect(spans.length).toBeGreaterThan(0);
      for (const span of spans) expect(span).toHaveAttribute('lang', 'en');
    }
    expect(within(rowOf('B')).getByText('Đã loại')).toHaveAttribute('lang', 'vi');
  });

  it('a revealed question shows the note of a marked option', () => {
    const question = makeQuestion({ options, correct: ['A'], optionNotes: { A: 'Note A', B: 'Note B' } });
    renderPanel({ revealed: true, selected: ['B'] }, question);
    expect(within(rowOf('A')).getByText('Note A')).toBeInTheDocument();
    expect(within(rowOf('B')).getByText('Note B')).toBeInTheDocument();
  });

  it('an unrevealed question shows no option notes', () => {
    const question = makeQuestion({ options, correct: ['A'], optionNotes: { A: 'Note A', B: 'Note B' } });
    renderPanel({ revealed: false, selected: ['B'] }, question);
    expect(screen.queryByText('Note A')).not.toBeInTheDocument();
    expect(screen.queryByText('Note B')).not.toBeInTheDocument();
  });

  it('a revealed question does not show the note of an unmarked option', () => {
    const question = makeQuestion({ options, correct: ['A'], optionNotes: { A: 'Note A', B: 'Note B', C: 'Note C' } });
    renderPanel({ revealed: true, selected: ['B'] }, question);
    expect(within(rowOf('B')).getByText('Note B')).toBeInTheDocument();
    expect(screen.queryByText('Note C')).not.toBeInTheDocument();
  });
});

async function renderSessionPanel(multi: boolean, locale: Locale = 'en') {
  const env = await makePracticeEnv();
  const session = await PracticeSession.start(env.services, 'compute', DEFAULT_PRACTICE_OPTIONS, async () => {});
  const pos = session.questions.findIndex((q) => q.multi === multi);
  const question = env.services.catalog.questions.find((q) => q.id === session.questions[pos].questionId)!;
  const onannounce = vi.fn();
  const view = renderWithI18n(
    QuestionPanel,
    {
      session,
      get item() { return session.questions[pos]; },
      question,
      onannounce,
    },
    locale,
  );
  return { ...env, session, pos, question, onannounce, ...view };
}

describe('QuestionPanel selection rules', () => {
  afterEach(() => {
    toasts.clear();
    vi.restoreAllMocks();
  });

  it('clears a single-choice answer when the selected option is clicked again', async () => {
    const user = userEvent.setup();
    const { session, pos, onannounce } = await renderSessionPanel(false, 'vi');
    await user.click(input('A'));
    expect(input('A')).toBeChecked();
    expect(session.questions[pos].selected).toEqual(['A']);

    await user.click(input('A'));
    for (const radio of screen.getAllByRole('radio')) expect(radio).not.toBeChecked();
    expect(session.questions[pos].selected).toEqual([]);
    expect(onannounce).toHaveBeenCalledWith('Đã bỏ chọn.');
  });

  it('clicking the checked radio is not canceled, so the browser keeps it unchecked', async () => {
    const user = userEvent.setup();
    const { session, pos } = await renderSessionPanel(false);
    await user.click(input('A'));
    expect(input('A')).toBeChecked();

    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    input('A').dispatchEvent(click);
    expect(click.defaultPrevented).toBe(false);
    await vi.waitFor(() => expect(session.questions[pos].selected).toEqual([]));
    expect(input('A')).not.toBeChecked();
  });

  it('pressing Space on the checked radio clears a single-choice answer without scrolling', async () => {
    const user = userEvent.setup();
    const { session, pos, onannounce } = await renderSessionPanel(false, 'vi');
    await user.click(input('A'));
    expect(input('A')).toBeChecked();

    const space = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
    input('A').dispatchEvent(space);
    expect(space.defaultPrevented).toBe(true);
    await vi.waitFor(() => expect(session.questions[pos].selected).toEqual([]));
    expect(input('A')).not.toBeChecked();
    await vi.waitFor(() => expect(onannounce).toHaveBeenCalledWith('Đã bỏ chọn.'));
  });

  it('pressing Enter on the checked radio clears a single-choice answer', async () => {
    const user = userEvent.setup();
    const { session, pos, onannounce } = await renderSessionPanel(false, 'vi');
    await user.click(input('A'));
    expect(input('A')).toBeChecked();

    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    input('A').dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(true);
    await vi.waitFor(() => expect(session.questions[pos].selected).toEqual([]));
    expect(input('A')).not.toBeChecked();
    await vi.waitFor(() => expect(onannounce).toHaveBeenCalledWith('Đã bỏ chọn.'));
  });

  it('pressing Enter on an unchecked radio changes nothing', async () => {
    const user = userEvent.setup();
    const { session, pos, onannounce } = await renderSessionPanel(false);
    await user.click(input('A'));

    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    input('B').dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(session.questions[pos].selected).toEqual(['A']);
    expect(input('A')).toBeChecked();
    expect(input('B')).not.toBeChecked();
    expect(onannounce).not.toHaveBeenCalled();
  });

  it('switches a single-choice answer to another option', async () => {
    const user = userEvent.setup();
    const { session, pos } = await renderSessionPanel(false);
    await user.click(input('A'));
    await user.click(input('B'));
    expect(input('A')).not.toBeChecked();
    expect(input('B')).toBeChecked();
    expect(session.questions[pos].selected).toEqual(['B']);
  });

  it('refuses a pick beyond the number of correct answers', async () => {
    const user = userEvent.setup();
    const { session, pos } = await renderSessionPanel(true);
    await user.click(input('A'));
    await user.click(input('B'));
    await user.click(input('C'));
    expect(input('C')).not.toBeChecked();
    expect(session.questions[pos].selected).toHaveLength(2);
    expect(toasts.items).toEqual([
      expect.objectContaining({ key: 'practice.pickLimit', kind: 'warning', params: { count: 2 } }),
    ]);
  });

  it('keeps the radio checked without announcing a clear while submission is in flight', async () => {
    const user = userEvent.setup();
    const { services, session, pos, onannounce } = await renderSessionPanel(false);
    const radio = input('A');
    await user.click(radio);
    expect(radio).toBeChecked();

    let releaseSubmit!: () => void;
    const pendingSubmit = new Promise<void>((resolve) => { releaseSubmit = resolve; });
    const attempts = services.repos.attempts;
    const markSubmitted = attempts.markSubmitted.bind(attempts);
    vi.spyOn(attempts, 'markSubmitted').mockImplementationOnce(async (...args) => {
      await pendingSubmit;
      return markSubmitted(...args);
    });
    const submission = session.submit('manual');
    try {
      await user.click(radio);
      expect(session.questions[pos].selected).toEqual(['A']);
      expect(radio).toBeChecked();
      expect(onannounce).not.toHaveBeenCalled();
    } finally {
      releaseSubmit();
      await submission;
    }
  });

  it('restores the selection and shows an error toast when clearing fails', async () => {
    const user = userEvent.setup();
    const { services, session, pos, onannounce } = await renderSessionPanel(false);
    await user.click(input('A'));
    vi.spyOn(services.repos.attempts, 'saveAnswer').mockRejectedValueOnce(new Error('disk full'));

    await user.click(input('A'));
    expect(input('A')).toBeChecked();
    expect(session.questions[pos].selected).toEqual(['A']);
    expect(toasts.items).toEqual([
      expect.objectContaining({ key: 'practice.selectFailed', kind: 'error' }),
    ]);
    expect(onannounce).not.toHaveBeenCalled();
  });
});

describe('QuestionPanel tool modes', () => {
  function renderTool(toolMode: 'answer' | 'highlight' | 'draw', over: Partial<SessionQuestion> = {}, multi = false) {
    const select = vi.fn().mockResolvedValue(undefined);
    const onhighlight = vi.fn();
    const session = { select, questions: [] } as unknown as PracticeSession;
    const question = makeQuestion({ options, correct: multi ? ['A', 'B'] : ['A'] });
    const view = renderWithI18n(QuestionPanel, { session, item: sessionItem({ multi, ...over }), question, onannounce: vi.fn(), toolMode, onhighlight }, 'en');
    return { select, onhighlight, ...view };
  }
  const textOfOption = (key: string): Text => {
    const walker = document.createTreeWalker(rowOf(key), NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) if (n.textContent === `Opt ${key}`) return n as Text;
    throw new Error(`no text for ${key}`);
  };

  it('renders stored highlights of the stem and options as marks', () => {
    renderTool('answer', { highlights: [{ part: 'B', start: 0, end: 3 }] });
    expect(rowOf('B').querySelector('mark')).toHaveTextContent('Opt');
    expect(rowOf('A').querySelector('mark')).toBeNull();
  });

  it('a text selection inside an option in highlight mode does not change the answer', async () => {
    const { select, onhighlight } = renderTool('highlight');
    const text = textOfOption('B');
    await userEvent.setup().pointer([{ keys: '[MouseLeft>]', target: text.parentElement!, node: text, offset: 0 }, { node: text, offset: 3 }, { keys: '[/MouseLeft]' }]);
    expect(onhighlight).toHaveBeenCalledExactlyOnceWith([{ part: 'B', start: 0, end: 3 }]);
    expect(select).not.toHaveBeenCalled();
    expect(input('B').checked).toBe(false);
  });

  it('a highlight drag released past the end of an option text paints it without answering', async () => {
    const { select, onhighlight } = renderTool('highlight');
    const text = textOfOption('B');
    const row = rowOf('B');
    await userEvent.setup().pointer([{ keys: '[MouseLeft>]', target: text.parentElement!, node: text, offset: 4 }, { target: row, node: row, offset: row.childNodes.length }, { keys: '[/MouseLeft]', target: row }]);
    expect(onhighlight).toHaveBeenCalledExactlyOnceWith([{ part: 'B', start: 4, end: 5 }]);
    expect(select).not.toHaveBeenCalled();
    expect(input('B').checked).toBe(false);
  });

  it('double-clicking a word in an option in highlight mode does not answer', async () => {
    const { select } = renderTool('highlight');
    await userEvent.setup().dblClick(textOfOption('B').parentElement!);
    expect(select).not.toHaveBeenCalled();
    expect(input('B').checked).toBe(false);
  });

  it('clicking a highlight inside an option removes it without answering', async () => {
    const { select, onhighlight } = renderTool('highlight', { highlights: [{ part: 'B', start: 0, end: 3 }] });
    await userEvent.setup().click(rowOf('B').querySelector('mark')!);
    expect(onhighlight).toHaveBeenCalledExactlyOnceWith([]);
    expect(select).not.toHaveBeenCalled();
    expect(input('B').checked).toBe(false);
  });

  it('a drag that ends between two options does not block the next keyboard answer', async () => {
    const { select } = renderTool('highlight');
    const from = textOfOption('B');
    const to = textOfOption('C');
    const user = userEvent.setup();
    // Press in B, release in C: the click lands on their shared parent, so neither row's click handler runs.
    await user.pointer([{ keys: '[MouseLeft>]', target: from.parentElement!, node: from, offset: 1 }, { target: to.parentElement!, node: to, offset: 2 }, { keys: '[/MouseLeft]', target: rowOf('C') }]);
    select.mockClear();
    screen.getByRole('radio', { name: 'Opt D' }).focus();
    await user.keyboard(' ');
    expect(select).toHaveBeenCalledWith(1, ['D']);
  });

  it('a plain click still answers in highlight mode', async () => {
    const { select } = renderTool('highlight');
    await userEvent.setup().click(screen.getByRole('radio', { name: 'Opt B' }));
    expect(select).toHaveBeenCalledWith(1, ['B']);
  });

  it('options cannot be chosen in draw mode', async () => {
    const { select, container } = renderTool('draw');
    expect(container.querySelector('fieldset')).toHaveAttribute('data-locked');
    const user = userEvent.setup();
    await user.click(screen.getByRole('radio', { name: 'Opt B' }));
    await user.click(rowOf('C'));
    expect(select).not.toHaveBeenCalled();
    expect(input('B').checked).toBe(false);
    expect(input('C').checked).toBe(false);
  });

  it('checkboxes cannot be toggled in draw mode', async () => {
    const { select } = renderTool('draw', {}, true);
    await userEvent.setup().click(screen.getByRole('checkbox', { name: 'Opt B' }));
    expect(select).not.toHaveBeenCalled();
    expect(input('B').checked).toBe(false);
  });
});
