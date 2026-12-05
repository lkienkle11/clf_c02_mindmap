import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithI18n } from '@/testing/render-with-i18n';
import type { SessionQuestion } from '../session.svelte';
import QuestionStrip from './QuestionStrip.svelte';

function makeQuestions(count: number): SessionQuestion[] {
  return Array.from({ length: count }, (_, position) => ({
    position,
    questionId: `q${position + 1}`,
    optionOrder: [],
    multi: false,
    selected: position === 0 ? ['A'] : [],
    unscored: false,
    revealed: false,
    eliminated: [],
    flagged: false,
    highlights: [],
    strokes: [],
  }));
}

describe('QuestionStrip', () => {
  it.each([
    ['Question 3, unanswered', 1, 'h-[6px]', 'text-strip-pending'],
    ['Question 1, answered', 1, 'h-[10px]', 'text-primary'],
    ['Question 2, unanswered (current)', 1, 'h-[14px]', 'text-foreground'],
    ['Question 1, answered (current)', 0, 'h-[14px]', 'text-foreground'],
  ])('renders the approved bar for %s', (name, index, height, color) => {
    const { getByRole } = renderWithI18n(QuestionStrip, {
      questions: makeQuestions(3),
      index,
      ongo: vi.fn(),
    });

    const button = getByRole('button', { name });
    expect(button.firstElementChild).toHaveClass(height, 'rounded-[3px]', 'bottom-2');
    expect(button).toHaveClass(color);
  });

  it('adds a wider gap after every tenth question', () => {
    const { getAllByRole } = renderWithI18n(QuestionStrip, {
      questions: makeQuestions(21),
      index: 0,
      ongo: vi.fn(),
    });

    const bars = getAllByRole('button').map((button) => button.firstElementChild);
    expect(bars[0]).toHaveClass('start-[min(1px,15%)]', 'end-[min(1px,15%)]');
    expect(bars[9]).toHaveClass('start-[min(1px,15%)]', 'end-[min(1px,15%)]');
    expect(bars[10]).toHaveClass('start-[min(5px,65%)]', 'end-[min(1px,15%)]');
    expect(bars[19]).toHaveClass('start-[min(1px,15%)]', 'end-[min(1px,15%)]');
    expect(bars[20]).toHaveClass('start-[min(5px,65%)]', 'end-[min(1px,15%)]');
  });

  it('labels every question and makes only the current step tabbable', async () => {
    const user = userEvent.setup();
    const { getByRole, getAllByRole } = renderWithI18n(QuestionStrip, {
      questions: makeQuestions(3),
      index: 1,
      ongo: vi.fn(),
    });

    expect(getByRole('navigation', { name: 'Questions' })).toBeInTheDocument();
    const buttons = getAllByRole('button');
    expect(buttons.map((button) => button.getAttribute('aria-label'))).toEqual([
      'Question 1, answered',
      'Question 2, unanswered (current)',
      'Question 3, unanswered',
    ]);
    expect(buttons.map((button) => button.getAttribute('aria-current'))).toEqual([null, 'step', null]);
    expect(buttons.map((button) => button.tabIndex)).toEqual([-1, 0, -1]);

    await user.tab();
    expect(buttons[1]).toHaveFocus();
  });

  it('moves focus with arrow keys and activates the focused question with Enter', async () => {
    const user = userEvent.setup();
    const ongo = vi.fn();
    const { getAllByRole, getByText } = renderWithI18n(QuestionStrip, {
      questions: makeQuestions(4),
      index: 1,
      ongo,
    });
    const buttons = getAllByRole('button');

    await user.tab();
    await user.keyboard('{ArrowRight}');
    expect(buttons[2]).toHaveFocus();
    expect(getByText('Question 3 · not answered')).toBeVisible();
    expect(ongo).not.toHaveBeenCalled();

    await user.keyboard('{Enter}');
    expect(ongo).toHaveBeenCalledExactlyOnceWith(2);

    await user.keyboard('{ArrowLeft}');
    expect(buttons[1]).toHaveFocus();
  });

  it('moves to the edges with End and Home and activates with Space', async () => {
    const user = userEvent.setup();
    const ongo = vi.fn();
    const { getAllByRole } = renderWithI18n(QuestionStrip, {
      questions: makeQuestions(4),
      index: 1,
      ongo,
    });
    const buttons = getAllByRole('button');

    await user.tab();
    await user.keyboard('{End}');
    expect(buttons[3]).toHaveFocus();
    await user.keyboard('{Home}');
    expect(buttons[0]).toHaveFocus();
    expect(ongo).not.toHaveBeenCalled();

    await user.keyboard(' ');
    expect(ongo).toHaveBeenCalledExactlyOnceWith(0);
  });

  it('previews and clicks the same slot through the pointer surface', async () => {
    const user = userEvent.setup();
    const ongo = vi.fn();
    const { getByTestId, getByText } = renderWithI18n(QuestionStrip, {
      questions: makeQuestions(65),
      index: 0,
      ongo,
    });
    const surface = getByTestId('question-strip-hit');
    vi.spyOn(surface, 'getBoundingClientRect').mockReturnValue(new DOMRect(32, 0, 1000, 28));
    const coords = { clientX: 32 + 30.5 * 1000 / 65, clientY: 14 };

    await user.pointer({ target: surface, coords });
    expect(getByText('Question 31 · not answered')).toBeVisible();

    await user.pointer({ target: surface, coords, keys: '[MouseLeft]' });
    expect(ongo).toHaveBeenCalledExactlyOnceWith(30);
  });

  it('shows the Vietnamese answered count after one answer', () => {
    const { getByText } = renderWithI18n(QuestionStrip, {
      questions: makeQuestions(3),
      index: 0,
      ongo: vi.fn(),
    }, 'vi');

    expect(getByText('1 / 3 đã làm')).toBeVisible();
  });

  it('opens the list from the answered count when onopenlist is given', async () => {
    const user = userEvent.setup();
    const onopenlist = vi.fn();
    const { getByRole } = renderWithI18n(QuestionStrip, {
      questions: makeQuestions(3),
      index: 0,
      ongo: vi.fn(),
      onopenlist,
    }, 'vi');

    await user.click(getByRole('button', { name: '1 / 3 đã làm' }));
    expect(onopenlist).toHaveBeenCalledExactlyOnceWith();
  });

  it('shows the answered count as plain text without onopenlist', () => {
    const { getByText, queryByRole } = renderWithI18n(QuestionStrip, {
      questions: makeQuestions(3),
      index: 0,
      ongo: vi.fn(),
    }, 'vi');

    expect(getByText('1 / 3 đã làm')).toBeVisible();
    expect(queryByRole('button', { name: '1 / 3 đã làm' })).toBeNull();
  });

  it('marks flagged questions and shows the flag legend only with showFlags', () => {
    const questions = makeQuestions(3).map((question, i) => (i === 1 ? { ...question, flagged: true } : question));
    const shown = renderWithI18n(QuestionStrip, { questions, index: 0, ongo: vi.fn(), showFlags: true });

    const marks = shown.getAllByTestId('question-strip-flag');
    expect(marks).toHaveLength(1);
    expect(shown.getByRole('button', { name: 'Question 2, unanswered, flagged' })).toContainElement(marks[0]);
    expect(shown.getByText('Flag')).toBeVisible();
    shown.unmount();

    const hidden = renderWithI18n(QuestionStrip, { questions, index: 0, ongo: vi.fn() });
    expect(hidden.queryAllByTestId('question-strip-flag')).toHaveLength(0);
    expect(hidden.queryByText('Flag')).toBeNull();
  });

  it('names a flagged question as flagged only with showFlags', () => {
    const questions = makeQuestions(3).map((question, i) => (i === 1 ? { ...question, flagged: true } : question));

    const shown = renderWithI18n(QuestionStrip, { questions, index: 0, ongo: vi.fn(), showFlags: true });
    expect(shown.getByRole('button', { name: 'Question 2, unanswered, flagged' })).toBeInTheDocument();
    shown.unmount();

    const hidden = renderWithI18n(QuestionStrip, { questions, index: 0, ongo: vi.fn() });
    expect(hidden.getByRole('button', { name: 'Question 2, unanswered' })).toBeInTheDocument();
    expect(hidden.queryByRole('button', { name: /flagged/ })).toBeNull();
  });
});
