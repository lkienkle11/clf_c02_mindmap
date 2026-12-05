import userEvent from '@testing-library/user-event';
import { within } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithI18n } from '@/testing/render-with-i18n';
import type { SessionQuestion } from '../session.svelte';
import QuestionListDialog from './QuestionListDialog.svelte';

const ANSWERED = new Set([0, 2]);

function makeQuestions(count: number): SessionQuestion[] {
  return Array.from({ length: count }, (_, position) => ({
    position,
    questionId: `q${position + 1}`,
    optionOrder: [],
    multi: false,
    selected: ANSWERED.has(position) ? ['A'] : [],
    unscored: false,
    revealed: false,
    eliminated: [],
    flagged: false,
    highlights: [],
    strokes: [],
  }));
}

const textOf = (questionId: string) => `Nội dung ${questionId.slice(1)}`;

interface ListOverrides {
  questions?: SessionQuestion[];
  textOf?: (questionId: string) => string;
  index?: number;
  showFlags?: boolean;
  onpick?: (index: number) => void;
  onclose?: () => void;
}

function renderList(overrides: ListOverrides = {}) {
  return renderWithI18n(QuestionListDialog, {
    open: true,
    questions: makeQuestions(65),
    textOf,
    index: 0,
    showFlags: false,
    onpick: vi.fn(),
    onclose: vi.fn(),
    ...overrides,
  }, 'vi');
}

afterEach(() => {
  delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
});

describe('QuestionListDialog', () => {
  it('lists every question by number and text, in attempt order', () => {
    const { getAllByRole, getByText } = renderList();

    const numbers = getAllByRole('listitem').map((item) => item.querySelector('strong')?.textContent);
    expect(numbers).toEqual(Array.from({ length: 65 }, (_, i) => `Câu ${i + 1}`));
    expect(getByText('Nội dung 1')).toBeVisible();
    expect(getByText('Nội dung 65')).toBeVisible();
  });

  it('marks the English question text with lang=en', () => {
    const { getByText } = renderList();
    expect(getByText('Nội dung 1')).toHaveAttribute('lang', 'en');
  });

  it('shows answered and unanswered only as icons with accessible names', () => {
    const { getAllByRole, queryAllByText } = renderList();

    expect(queryAllByText(/đã làm|chưa làm/i)).toHaveLength(0);
    expect(getAllByRole('img', { name: 'đã làm' })).toHaveLength(2);
    expect(getAllByRole('img', { name: 'chưa làm' })).toHaveLength(63);
  });

  it('shows the flag icon only when showFlags is set', () => {
    const questions = makeQuestions(65).map((question) => (question.position === 4 ? { ...question, flagged: true } : question));

    const shown = renderList({ questions, showFlags: true });
    expect(shown.getByRole('img', { name: 'đã gắn cờ' })).toBeInTheDocument();
    shown.unmount();

    const hidden = renderList({ questions, showFlags: false });
    expect(hidden.queryByRole('img', { name: 'đã gắn cờ' })).toBeNull();
  });

  it('marks the current question with aria-current and a named marker', () => {
    const { getByRole } = renderList({ index: 4 });

    const current = getByRole('button', { name: /^Câu 5\b/ });
    expect(current).toHaveAttribute('aria-current', 'true');
    expect(within(current).getByRole('img', { name: 'đang xem' })).toBeInTheDocument();
  });

  it('scrolls the current question into view when the list opens', () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;

    renderList({ index: 4 });

    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView.mock.instances[0]).toHaveTextContent(/^Câu 5/);
  });

  it('puts a question found by number before text matches', async () => {
    const user = userEvent.setup();
    const { getByLabelText, getAllByRole, getByText } = renderList({
      textOf: (questionId) => (questionId === 'q3' ? 'Có 12 mục' : textOf(questionId)),
    });

    await user.type(getByLabelText('Tìm câu hỏi'), '12');

    const numbers = getAllByRole('listitem').map((item) => item.querySelector('strong')?.textContent);
    expect(numbers).toEqual(['Câu 12', 'Câu 3']);
    expect(getByText('Hiển thị 2 / 65 câu')).toBeVisible();
  });

  it('shows an empty message and a zero count when nothing matches', async () => {
    const user = userEvent.setup();
    const { getByLabelText, getByText, queryAllByRole } = renderList();

    await user.type(getByLabelText('Tìm câu hỏi'), 'zzz');

    expect(getByText('Không có câu nào khớp.')).toBeVisible();
    expect(getByText('Hiển thị 0 / 65 câu')).toBeVisible();
    expect(queryAllByRole('listitem')).toHaveLength(0);
  });

  it('picks a question by its index and then closes', async () => {
    const user = userEvent.setup();
    const onpick = vi.fn();
    const onclose = vi.fn();
    const { getByRole } = renderList({ onpick, onclose });

    await user.click(getByRole('button', { name: /^Câu 2\b/ }));

    expect(onpick).toHaveBeenCalledExactlyOnceWith(1);
    expect(onclose).toHaveBeenCalledExactlyOnceWith();
    expect(onpick.mock.invocationCallOrder[0]).toBeLessThan(onclose.mock.invocationCallOrder[0]);
  });

  it('closes with Escape or a backdrop click without picking', async () => {
    const user = userEvent.setup();
    const onpick = vi.fn();
    const onclose = vi.fn();
    const { getByTestId } = renderList({ onpick, onclose });

    await user.keyboard('{Escape}');
    await user.click(getByTestId('modal-backdrop'));

    expect(onclose).toHaveBeenCalledTimes(2);
    expect(onpick).not.toHaveBeenCalled();
  });
});
