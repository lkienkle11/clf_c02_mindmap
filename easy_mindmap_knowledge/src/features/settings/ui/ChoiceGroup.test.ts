import { describe, expect, it, vi } from 'vitest';
import { createRawSnippet } from 'svelte';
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

  it('links the hint with aria-describedby', () => {
    mount('system', { describedby: 'h1' });
    expect(screen.getByRole('radiogroup', { name: 'Theme' })).toHaveAttribute('aria-describedby', 'h1');
  });

  it('renders the option snippet with the checked flag', () => {
    const option = createRawSnippet((opt: () => { label: string }, checked: () => boolean) => ({
      render: () => `<span>${opt().label}:${checked()}</span>`,
    }));
    mount('vi', {
      options: [
        { value: 'en', label: 'English', lang: 'en' },
        { value: 'vi', label: 'Tiếng Việt', lang: 'vi' },
      ],
      option,
    });
    expect(screen.getByText('English:false')).toBeInTheDocument();
    expect(screen.getByText('Tiếng Việt:true')).toBeInTheDocument();
  });

  it('lays out the given number of columns', () => {
    mount('system', { columns: 3 });
    expect(screen.getByRole('radiogroup', { name: 'Theme' })).toHaveClass('grid', 'grid-cols-3');
  });

  it('lifts cards only when motion is allowed', () => {
    mount();
    const card = screen.getByRole('radio', { name: 'Light' }).closest('label')!;
    expect(card).toHaveClass('motion-safe:hover:-translate-y-0.5');
    const bareLift = card.className.split(/\s+/).filter((c) => c.startsWith('hover:-translate-y'));
    expect(bareLift).toEqual([]);
  });

  it('draws the tick as a Phosphor icon', () => {
    mount('dark');
    const tick = screen.getByTestId('choice-check');
    expect(tick.querySelector('svg[viewBox="0 0 256 256"]')).not.toBeNull();
  });
});
