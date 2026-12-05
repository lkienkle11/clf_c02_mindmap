import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithI18n } from '@/testing/render-with-i18n';
import ExamToolRow from './ExamToolRow.svelte';

function props(mode: 'answer' | 'highlight' | 'draw' = 'answer', flagged = false) {
  return { mode, drawTool: 'pen' as const, flagged, onmode: vi.fn(), ondrawtool: vi.fn(), onflag: vi.fn(), onclearhighlights: vi.fn(), onclearstrokes: vi.fn() };
}

describe('ExamToolRow', () => {
  it('shows the answer tools and enters highlight mode', async () => {
    const p = props();
    const { getByRole } = renderWithI18n(ExamToolRow, p, 'vi');
    for (const name of ['Tô sáng', 'Vẽ', 'Gắn cờ']) expect(getByRole('button', { name })).toBeInTheDocument();
    await userEvent.setup().click(getByRole('button', { name: 'Tô sáng' }));
    expect(p.onmode).toHaveBeenCalledExactlyOnceWith('highlight');
  });

  it('returns from highlight mode', async () => {
    const p = props('highlight');
    const { getByRole } = renderWithI18n(ExamToolRow, p, 'vi');
    await userEvent.setup().click(getByRole('button', { name: 'Quay về' }));
    expect(p.onmode).toHaveBeenCalledExactlyOnceWith('answer');
  });

  it('turns highlight mode off when the pressed highlighter is clicked', async () => {
    const p = props('highlight');
    const { getByRole } = renderWithI18n(ExamToolRow, p, 'vi');
    await userEvent.setup().click(getByRole('button', { name: 'Tô sáng' }));
    expect(p.onmode).toHaveBeenCalledExactlyOnceWith('answer');
  });

  it.each([false, true])('reflects flagged=%s', (flagged) => {
    const { getByRole } = renderWithI18n(ExamToolRow, props('answer', flagged), 'vi');
    // Label in name (WCAG 2.5.3): the spoken name follows the visible text.
    expect(getByRole('button', { name: flagged ? 'Đã gắn cờ' : 'Gắn cờ' })).toHaveAttribute('aria-pressed', String(flagged));
  });

  it('clears drawing strokes', async () => {
    const p = props('draw');
    const { getByRole } = renderWithI18n(ExamToolRow, p, 'vi');
    await userEvent.setup().click(getByRole('button', { name: 'Xóa hết' }));
    expect(p.onclearstrokes).toHaveBeenCalledOnce();
  });

  it('selects the pen', async () => {
    const p = props('draw');
    const { getByRole } = renderWithI18n(ExamToolRow, p, 'vi');
    await userEvent.setup().click(getByRole('button', { name: 'Bút' }));
    expect(p.ondrawtool).toHaveBeenCalledExactlyOnceWith('pen');
  });

  it('selects the eraser', async () => {
    const p = props('draw');
    const { getByRole } = renderWithI18n(ExamToolRow, p, 'vi');
    await userEvent.setup().click(getByRole('button', { name: 'Tẩy' }));
    expect(p.ondrawtool).toHaveBeenCalledExactlyOnceWith('eraser');
  });

  it('clears highlights', async () => {
    const p = props('highlight');
    const { getByRole } = renderWithI18n(ExamToolRow, p, 'vi');
    await userEvent.setup().click(getByRole('button', { name: 'Tẩy' }));
    expect(p.onclearhighlights).toHaveBeenCalledOnce();
  });

  it('toggles the flag', async () => {
    const p = props();
    const { getByRole } = renderWithI18n(ExamToolRow, p, 'vi');
    await userEvent.setup().click(getByRole('button', { name: 'Gắn cờ' }));
    expect(p.onflag).toHaveBeenCalledOnce();
  });

  it('leaves draw mode', async () => {
    const p = props('draw');
    const { getByRole } = renderWithI18n(ExamToolRow, p, 'vi');
    await userEvent.setup().click(getByRole('button', { name: 'Quay về' }));
    expect(p.onmode).toHaveBeenCalledExactlyOnceWith('answer');
  });

  it.each(['pen', 'eraser'] as const)('reflects the selected draw tool %s', (drawTool) => {
    const { getByRole } = renderWithI18n(ExamToolRow, { ...props('draw'), drawTool }, 'vi');
    expect(getByRole('button', { name: 'Bút' })).toHaveAttribute('aria-pressed', String(drawTool === 'pen'));
    expect(getByRole('button', { name: 'Tẩy' })).toHaveAttribute('aria-pressed', String(drawTool === 'eraser'));
  });

  it.each(['answer', 'highlight', 'draw'] as const)('keeps the row fixed in %s mode', (mode) => {
    const { getByTestId } = renderWithI18n(ExamToolRow, props(mode), 'vi');
    expect(getByTestId('exam-tool-row')).toHaveClass('h-12', 'sticky', 'top-0');
  });
});
