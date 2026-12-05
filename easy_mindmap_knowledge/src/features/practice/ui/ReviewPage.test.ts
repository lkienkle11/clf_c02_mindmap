import { screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { makePracticeEnv, makePracticeRawCatalog } from '@/testing/practice-env';
import { renderWithI18n } from '@/testing/render-with-i18n';
import { PracticeSession } from '../index';
import PracticeSessionView from './PracticeSessionView.svelte';

const FLAGGED = [1, 3, 5, 7, 9];

async function openPage() {
  const user = userEvent.setup();
  const rawCatalog = makePracticeRawCatalog();
  const question = rawCatalog.questions[0];
  rawCatalog.questions = Array.from({ length: 65 }, (_, index) => ({
    ...question,
    id: `q${index + 1}`,
    text: index === 2 ? 'Có 12 mục' : 'Chọn một đáp án',
  }));
  const env = await makePracticeEnv({ rawCatalog });
  const plan = rawCatalog.questions.map(({ id, options }) => ({ questionId: id, optionOrder: options.map(({ key }) => key) }));
  const session = await PracticeSession.startExam(env.services, {
    kind: 'checkpoint', topicId: null, groupIndex: 1, plan, limitMs: 600_000,
  }, () => env.appState.refresh());
  for (const { position } of session.questions) await session.select(position, ['A']);
  for (const position of FLAGGED) await session.toggleFlag(position);
  renderWithI18n(PracticeSessionView, { services: env.services, appState: env.appState, session, hideKnowledge: true }, 'vi');
  await user.click(screen.getByRole('button', { name: 'Xem lại' }));
  return user;
}

const rows = () => within(screen.getByTestId('review-page')).getByRole('list', { name: 'Danh sách câu hỏi' });

describe('ReviewPage', () => {
  it('focuses the heading and lists all 65 questions with icon-only row statuses', async () => {
    await openPage();
    expect(screen.getByRole('heading', { level: 2, name: 'Xem lại bài làm' })).toHaveFocus();
    const list = within(rows());
    expect(list.getAllByRole('listitem')).toHaveLength(65);
    expect(list.getAllByRole('img', { name: 'đã làm' })).toHaveLength(65);
    expect(list.getAllByRole('img', { name: 'đã gắn cờ' })).toHaveLength(5);
    expect(list.queryByText(/đã làm|chưa làm|đã gắn cờ/i)).not.toBeInTheDocument();
  });

  it('filters to the five flagged questions and shows the review-all count', async () => {
    const user = await openPage();
    const filter = screen.getByRole('combobox', { name: 'Lọc theo trạng thái' });
    expect(within(filter).getByRole('option', { name: /Câu gắn cờ.*5/ })).toBeInTheDocument();
    await user.selectOptions(filter, 'flagged');
    const list = within(rows());
    expect(list.getAllByRole('listitem')).toHaveLength(5);
    expect(list.getAllByRole('img', { name: 'đã gắn cờ' })).toHaveLength(5);
    expect(screen.getByRole('button', { name: 'Xem lại tất cả 5' })).toBeEnabled();
  });

  it('shows an empty state and disables review all for the unanswered filter', async () => {
    const user = await openPage();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Lọc theo trạng thái' }), 'unanswered');
    expect(screen.getByText('Không có câu nào khớp.')).toBeVisible();
    expect(screen.getByText('Hiển thị 0 / 65 câu')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Xem lại tất cả 0' })).toBeDisabled();
  });

  it('puts the number match for 12 before a question mentioning 12', async () => {
    const user = await openPage();
    await user.type(screen.getByRole('searchbox', { name: 'Tìm câu hỏi' }), '12');
    const entries = within(rows()).getAllByRole('button');
    expect(entries).toHaveLength(2);
    expect(entries[0]).toHaveAccessibleName(/^Câu 12\b/);
    expect(entries[1]).toHaveAccessibleName(/^Câu 3\b/);
    expect(screen.getByText('Hiển thị 2 / 65 câu')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Xem lại tất cả 65' })).toBeEnabled();
  });
});
