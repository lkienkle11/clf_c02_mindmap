import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import ChoiceGroup from './ChoiceGroup.svelte';

const options = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

function mount(value = 'system', extra: Record<string, unknown> = {}) {
  const onchange = vi.fn();
  render(ChoiceGroup, { props: { name: 'theme', label: 'Theme', options, value, onchange, ...extra } });
  return { onchange };
}

describe('ChoiceGroup', () => {
  it('is a radiogroup named by its label', () => {
    mount();
    expect(screen.getByRole('radiogroup', { name: 'Theme' })).toBeInTheDocument();
  });

  it('checks the radio that matches the value', () => {
    mount('light');
    expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'System' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Dark' })).not.toBeChecked();
  });

  it('calls onchange with the value of the option clicked', async () => {
    const { onchange } = mount();
    await userEvent.click(screen.getByRole('radio', { name: 'Dark' }));
    expect(onchange).toHaveBeenCalledWith('dark');
  });

  it('moves the check with ArrowRight from the checked radio', async () => {
    const { onchange } = mount();
    screen.getByRole('radio', { name: 'System' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Light' })).toHaveFocus();
    expect(onchange).toHaveBeenCalledWith('light');
  });

  it('marks only the checked option with a check mark, not colour alone', () => {
    mount('dark');
    const checks = screen.getAllByTestId('choice-check');
    expect(checks).toHaveLength(1);
    const darkOption = screen.getByRole('radio', { name: 'Dark' }).closest('label')!;
    expect(within(darkOption).getByTestId('choice-check')).toHaveAttribute('aria-hidden', 'true');
  });

  it('puts an option lang on its text', () => {
    mount('en', {
      options: [
        { value: 'en', label: 'English', lang: 'en' },
        { value: 'vi', label: 'Tiếng Việt', lang: 'vi' },
      ],
    });
    expect(screen.getByText('Tiếng Việt')).toHaveAttribute('lang', 'vi');
    expect(screen.getByText('English')).toHaveAttribute('lang', 'en');
  });
});
