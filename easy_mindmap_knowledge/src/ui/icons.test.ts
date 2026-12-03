import { expect, it } from 'vitest';
import { render } from '@testing-library/svelte';
import IconX from '~icons/ph/x-bold';

it('compiles a Phosphor icon into an svg component', () => {
  const { container } = render(IconX, { 'aria-hidden': 'true', class: 'size-5' });

  const icon = container.querySelector('svg[viewBox="0 0 256 256"]');
  expect(icon).not.toBeNull();
  expect(icon).toHaveAttribute('aria-hidden', 'true');
  expect(icon).toHaveClass('size-5');
});
