import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/svelte';
import ThemePreview from './ThemePreview.svelte';

describe('ThemePreview', () => {
  it('is hidden from assistive technology', () => {
    const { container } = render(ThemePreview, { props: { variant: 'light' } });
    expect(container.querySelector('[data-preview="light"]')).toHaveAttribute('aria-hidden', 'true');
  });

  it('draws the light palette for light', () => {
    const { container } = render(ThemePreview, { props: { variant: 'light' } });
    expect(container.querySelector('.fill-preview-light-canvas')).not.toBeNull();
    expect(container.querySelector('.fill-preview-dark-canvas')).toBeNull();
  });

  it('draws both palettes for system, the dark one clipped to the right half', () => {
    const { container } = render(ThemePreview, { props: { variant: 'system' } });
    expect(container.querySelector('.fill-preview-light-canvas')).not.toBeNull();
    const dark = container.querySelector('.fill-preview-dark-canvas');
    expect(dark).not.toBeNull();
    expect(dark?.closest('[clip-path]')).not.toBeNull();
  });
});
