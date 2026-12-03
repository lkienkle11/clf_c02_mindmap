import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/svelte';
import { UpdateController } from '@/features/update';
import { makeFakeUpdater } from '@/testing/fake-updater';
import { renderWithI18n } from '@/testing/render-with-i18n';
import AboutCard from './AboutCard.svelte';

describe('AboutCard', () => {
  it('shows the app mark, name, tagline and version chip', () => {
    const { container } = renderWithI18n(AboutCard, { version: '1.2.3' });

    const mark = container.querySelector('img');
    expect(mark).toHaveAttribute('src', expect.stringMatching(/app-mark\.png$/));
    expect(mark).toHaveAttribute('alt', '');
    expect(screen.getByRole('heading', { name: 'Easy Mindmap Knowledge', level: 2 })).toBeInTheDocument();
    expect(screen.getByText('Study for AWS Cloud Practitioner (CLF-C02)')).toBeInTheDocument();
    expect(screen.getByText('v1.2.3')).toBeInTheDocument();
  });

  it('shows identity and version only without an updater', () => {
    const { container } = renderWithI18n(AboutCard, { version: '1.2.3' });

    expect(screen.getByRole('heading', { name: 'Easy Mindmap Knowledge', level: 2 })).toBeInTheDocument();
    expect(screen.getByText('v1.2.3')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Updates' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Check for updates' })).toBeNull();
    expect(container.querySelector('details')).toBeNull();
  });

  it('renders the release history in its folded form', () => {
    const updates = new UpdateController(makeFakeUpdater());
    renderWithI18n(AboutCard, { version: '1.2.3', updates });

    const heading = screen.getByRole('heading', { name: 'Release history', level: 3 });
    const summary = heading.closest('summary')!;
    expect(summary.closest('details')?.open).toBe(false);
    expect(summary.querySelector('svg[viewBox="0 0 256 256"][aria-hidden="true"] path[d^="m194.82 151.43"][opacity]')).not.toBeNull();
  });
});
