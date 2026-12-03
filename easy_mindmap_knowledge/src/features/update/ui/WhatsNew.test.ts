import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/svelte';
import { renderWithI18n } from '@/testing/render-with-i18n';
import WhatsNew from './WhatsNew.svelte';

const entry = (version: string, en: string, vi: string) =>
  `## ${version}\n\n### English\n- ${en}\n\n### Tiếng Việt\n- ${vi}\n\n`;
const CHANGELOG =
  '# Changelog\n\n' + entry('0.3.0', 'Three', 'Ba') + entry('0.2.0', 'Two', 'Hai') + entry('0.1.0', 'One', 'Một');

describe('WhatsNew', () => {
  it('lists only versions up to the installed one, newest first', () => {
    const { container } = renderWithI18n(WhatsNew, { installedVersion: '0.2.0', changelog: CHANGELOG });
    expect(screen.getByRole('heading', { name: 'Release history' })).toBeInTheDocument();
    const sections = [...container.querySelectorAll('details')];
    expect(sections.map((d) => d.querySelector('summary')?.textContent?.trim())).toEqual([
      'Version 0.2.0',
      'Version 0.1.0',
    ]);
    expect(sections.map((d) => d.open)).toEqual([true, false]);
    expect(screen.queryByText('Version 0.3.0')).toBeNull();
  });

  it('lists the newest version first and opens it even when the changelog is in ascending order', () => {
    const ascending = '# Changelog\n\n' + entry('0.1.0', 'One', 'Một') + entry('0.2.0', 'Two', 'Hai') + entry('0.10.0', 'Ten', 'Mười');
    const { container } = renderWithI18n(WhatsNew, { installedVersion: '0.10.0', changelog: ascending });
    const sections = [...container.querySelectorAll('details')];
    expect(sections.map((d) => d.querySelector('summary')?.textContent?.trim())).toEqual([
      'Version 0.10.0',
      'Version 0.2.0',
      'Version 0.1.0',
    ]);
    expect(sections.map((d) => d.open)).toEqual([true, false, false]);
  });

  it('shows the chosen language', () => {
    renderWithI18n(WhatsNew, { installedVersion: '0.3.0', changelog: CHANGELOG }, 'vi');
    expect(screen.getByText('Phiên bản 0.3.0')).toBeInTheDocument();
    expect(screen.getByText('Ba')).toBeInTheDocument();
    expect(screen.queryByText('Three')).toBeNull();
  });

  it('shows nothing when the changelog is empty', () => {
    const { container } = renderWithI18n(WhatsNew, { installedVersion: '0.3.0', changelog: '' });
    expect(screen.queryByRole('heading', { name: 'Release history' })).toBeNull();
    expect(container.querySelector('details')).toBeNull();
  });

  it('uses an h3 heading', () => {
    renderWithI18n(WhatsNew, { installedVersion: '0.3.0', changelog: CHANGELOG });
    expect(screen.getByRole('heading', { name: 'Release history', level: 3 })).toBeInTheDocument();
  });

  it('when folded, puts the list in a closed details whose summary holds the heading', () => {
    renderWithI18n(WhatsNew, { installedVersion: '0.3.0', changelog: CHANGELOG, folded: true });
    const heading = screen.getByRole('heading', { name: 'Release history', level: 3 });
    const summary = heading.closest('summary')!;
    const outer = summary.closest('details')!;
    expect(summary.querySelector('svg[viewBox="0 0 256 256"]')).not.toBeNull();
    expect(summary.firstElementChild?.matches('svg[aria-hidden="true"]')).toBe(true);
    expect(summary.firstElementChild?.querySelector('path[opacity]')).not.toBeNull();
    const caret = summary.lastElementChild;
    expect(caret?.matches('svg[viewBox="0 0 256 256"][aria-hidden="true"]')).toBe(true);
    expect(caret).toHaveClass('group-open:rotate-90', 'motion-safe:transition-transform');
    expect(caret).not.toHaveClass('transition-transform');
    expect(outer.open).toBe(false);
    const versions = [...outer.querySelectorAll('details')];
    expect(versions.map((d) => d.open)).toEqual([true, false, false]);
    expect(screen.getByText('Three')).not.toBeVisible();
  });

  it('when folded, shows nothing when the changelog is empty', () => {
    const { container } = renderWithI18n(WhatsNew, { installedVersion: '0.3.0', changelog: '', folded: true });
    expect(container.querySelector('details')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Release history' })).toBeNull();
  });
});
