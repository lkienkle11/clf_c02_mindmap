import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { renderWithI18n } from '@/testing/render-with-i18n';
import LessonPicker from './LessonPicker.svelte';

const LESSONS = [
  { id: 'l1', title: 'Vùng và AZ' },
  { id: 'l2', title: 'Edge Location' },
  { id: 'l3', title: 'Định tuyến vùng' },
  { id: 'l4', title: 'IAM cơ bản' },
];

function mountPicker(current = 0, onchoose = vi.fn()) {
  const view = renderWithI18n(LessonPicker, { lessons: LESSONS, current, onchoose }, 'vi');
  const trigger = screen.getByRole('button');
  return { ...view, trigger, onchoose };
}

describe('LessonPicker', () => {
  it('names the lesson list trigger with the current lesson', () => {
    const { trigger } = mountPicker(1);
    expect(trigger).toHaveAccessibleName(/^Bài học.*Edge Location$/);
  });

  it('announces that the trigger opens a listbox', () => {
    const { trigger } = mountPicker();
    expect(trigger).toHaveAttribute('aria-haspopup', 'listbox');
  });

  it('opens with focus in the search field', async () => {
    const user = userEvent.setup();
    const { trigger } = mountPicker();

    expect(trigger).toHaveTextContent('1. Vùng và AZ');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await user.click(trigger);

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const search = screen.getByRole('combobox');
    const listbox = screen.getByRole('listbox', { name: 'Bài học' });
    expect(trigger).toHaveAttribute('aria-controls', listbox.id);
    expect(search).toHaveFocus();
    expect(search).toHaveAttribute('aria-expanded', 'true');
    expect(search).toHaveAttribute('aria-controls', listbox.id);
    expect(search).toHaveAttribute('placeholder', 'Tìm bài học…');

    const options = within(listbox).getAllByRole('option');
    expect(options).toHaveLength(4);
    expect(options[0]).toHaveAttribute('aria-selected', 'true');
    expect(options[0].querySelector('svg[viewBox="0 0 256 256"]')).not.toBeNull();
    expect(options[1]).toHaveAttribute('aria-selected', 'false');
  });

  it('chooses a lesson with a real pointer sequence', async () => {
    const user = userEvent.setup();
    const onchoose = vi.fn();
    const { trigger } = mountPicker(0, onchoose);

    await user.click(trigger);
    const search = screen.getByRole('combobox');
    const option3 = screen.getByRole('option', { name: /Định tuyến vùng/ });

    // Mousedown prevents blur so focus remains in the search field until click lands; touch pointerdown is never prevented.
    const mousedown = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    option3.dispatchEvent(mousedown);
    expect(mousedown.defaultPrevented).toBe(true);
    expect(search).toHaveFocus();

    const touchDown = new Event('touchstart', { bubbles: true, cancelable: true });
    option3.dispatchEvent(touchDown);
    expect(touchDown.defaultPrevented).toBe(false);

    await user.click(option3);

    expect(onchoose).toHaveBeenCalledTimes(1);
    expect(onchoose).toHaveBeenCalledWith(2);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveTextContent('3. Định tuyến vùng');
  });

  it('filters by title without diacritics and shows empty message when none match', async () => {
    const user = userEvent.setup();
    const { trigger } = mountPicker();

    await user.click(trigger);
    const search = screen.getByRole('combobox');
    await user.type(search, 'vung');

    const filtered = screen.getAllByRole('option');
    expect(filtered).toHaveLength(2);
    expect(filtered[0]).toHaveTextContent('Vùng và AZ');
    expect(filtered[1]).toHaveTextContent('Định tuyến vùng');
    const mark = filtered[0].querySelector('mark');
    expect(mark).toHaveTextContent('Vùng');
    expect(mark).toHaveClass('font-bold');

    const clearBtn = screen.getByRole('button', { name: 'Xóa tìm kiếm' });
    await user.type(search, 'zzz');
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    expect(screen.getByText('Không tìm thấy bài nào')).toBeInTheDocument();

    await user.click(clearBtn);
    expect(search).toHaveValue('');
    expect(search).toHaveFocus();
    expect(screen.getAllByRole('option')).toHaveLength(4);
  });

  it('moves with arrows and chooses with Enter', async () => {
    const user = userEvent.setup();
    const onchoose = vi.fn();
    const { trigger } = mountPicker(0, onchoose);

    await user.click(trigger);
    const search = screen.getByRole('combobox');
    const options = screen.getAllByRole('option');
    expect(search).toHaveAttribute('aria-activedescendant', options[0].id);

    await user.keyboard('{ArrowDown}');
    expect(search).toHaveAttribute('aria-activedescendant', options[1].id);

    await user.keyboard('{ArrowDown}');
    expect(search).toHaveAttribute('aria-activedescendant', options[2].id);

    await user.keyboard('{ArrowUp}');
    expect(search).toHaveAttribute('aria-activedescendant', options[1].id);

    await user.keyboard('{Enter}');
    expect(onchoose).toHaveBeenCalledTimes(1);
    expect(onchoose).toHaveBeenCalledWith(1);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(trigger).toHaveTextContent('2. Edge Location');
  });

  it('closes on Escape with preventDefault, Tab leaves and closes, and outside pointer press closes', async () => {
    const user = userEvent.setup();
    const { trigger } = mountPicker();
    const sawPrevented: boolean[] = [];
    const onWindowKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') sawPrevented.push(e.defaultPrevented);
    };
    window.addEventListener('keydown', onWindowKey);

    try {
      await user.click(trigger);
      await user.keyboard('{Escape}');
      expect(sawPrevented).toEqual([true]);
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
      expect(trigger).toHaveFocus();

      await user.click(trigger);
      await user.tab();
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

      await user.click(trigger);
      expect(screen.getByRole('listbox')).toBeInTheDocument();
      await fireEvent.pointerDown(document.body);
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    } finally {
      window.removeEventListener('keydown', onWindowKey);
    }
  });
});
