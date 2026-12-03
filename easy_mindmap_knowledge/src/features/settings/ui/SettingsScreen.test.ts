import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { version } from '../../../../package.json';
import { AppState } from '@/app/app-state.svelte';
import { UpdateController } from '@/features/update';
import { makeFakeUpdater } from '@/testing/fake-updater';
import { makeHistoryEnv } from '@/testing/history-env';
import { makePracticeEnv } from '@/testing/practice-env';
import { makeReportEnv, PNG_BYTES } from '@/testing/report-env';
import { renderWithI18n } from '@/testing/render-with-i18n';
import { toasts } from '@/ui/toast.svelte';
import { theme } from '../theme.svelte';
import SettingsScreen from './SettingsScreen.svelte';

async function mount(o: Parameters<typeof makeHistoryEnv>[0] = {}) {
  const env = await makeHistoryEnv(o);
  const view = renderWithI18n(SettingsScreen, { services: env.services, appState: env.appState });
  return { ...env, ...view };
}

describe('SettingsScreen', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    theme.setting = 'system';
    delete document.documentElement.dataset.theme;
  });

  it('has one h1, a subtitle, then the Theme and Language panels', async () => {
    await mount();
    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent?.trim())).toEqual(['Settings']);
    expect(screen.getByText('Make the app comfortable for how you study.')).toBeInTheDocument();
    expect(
      screen
        .getAllByRole('heading', { level: 2 })
        .slice(0, 2)
        .map((h) => h.textContent?.trim()),
    ).toEqual(['Theme', 'Language']);
  });

  it('shows a preview in each theme card and the filled icon on the chosen one', async () => {
    await mount();
    const group = screen.getByRole('radiogroup', { name: 'Theme' });
    const previews = group.querySelectorAll('[data-preview]');
    expect([...previews].map((p) => p.getAttribute('data-preview'))).toEqual(['system', 'light', 'dark']);
    const checked = within(group).getByRole('radio', { name: 'System' });
    expect(checked.closest('label')).toHaveClass('text-primary');
    expect(within(group).getByRole('radio', { name: 'Light' }).closest('label')).not.toHaveClass('text-primary');
  });

  it('shows each language with a monogram and its name in the other language', async () => {
    await mount();
    const vi = screen.getByRole('radio', { name: 'Tiếng Việt' }).closest('label')!;
    const en = screen.getByRole('radio', { name: 'English' }).closest('label')!;
    expect(within(vi).getByText('VI')).toBeInTheDocument();
    expect(within(vi).getByText('Tiếng Việt')).toHaveAttribute('lang', 'vi');
    expect(within(vi).getByText('Vietnamese')).toBeInTheDocument();
    expect(within(en).getByText('EN')).toBeInTheDocument();
    expect(within(en).getByText('English')).toHaveAttribute('lang', 'en');
    expect(within(en).getByText('Tiếng Anh')).toBeInTheDocument();
  });

  it('re-translates the cards when the language changes', async () => {
    await mount();
    await userEvent.click(screen.getByRole('radio', { name: 'Tiếng Việt' }));
    const themes = screen.getByRole('radiogroup', { name: 'Giao diện' });
    expect(within(themes).getByText('Theo máy')).toBeInTheDocument();
    expect(within(themes).getByText('Tự động')).toBeInTheDocument();
    expect(screen.getByText('Đổi ngay, không cần mở lại app.')).toBeInTheDocument();
    const en = screen.getByRole('radio', { name: 'English' }).closest('label')!;
    expect(within(en).getByText('Tiếng Anh')).toBeInTheDocument();
  });

  it('shows no toast when a setting is saved', async () => {
    await mount();
    const group = screen.getByRole('radiogroup', { name: 'Theme' });
    await userEvent.click(within(group).getByRole('radio', { name: 'Dark' }));
    await waitFor(() => expect(theme.setting).toBe('dark'));
    expect(toasts.items).toEqual([]);
  });

  it('offers the theme choice with System chosen by default and applies Dark', async () => {
    const { services } = await mount();
    const choose = vi.spyOn(theme, 'choose');
    const group = screen.getByRole('radiogroup', { name: 'Theme' });
    expect(within(group).getByRole('radio', { name: 'System' })).toBeChecked();
    expect(screen.getByText("System follows your computer's light or dark mode.")).toBeInTheDocument();
    await userEvent.click(within(group).getByRole('radio', { name: 'Dark' }));
    expect(choose).toHaveBeenCalledWith('dark', services.repos.settings);
    expect(within(group).getByRole('radio', { name: 'Dark' })).toBeChecked();
    expect(within(group).getByRole('radio', { name: 'System' })).not.toBeChecked();
  });

  it('puts the theme back and alerts next to the Theme row when saving fails', async () => {
    const { store } = await mount({ failSettingKey: 'theme' });
    const group = screen.getByRole('radiogroup', { name: 'Theme' });
    await userEvent.click(within(group).getByRole('radio', { name: 'Dark' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Could not save the theme. It was changed back.');
    expect(within(group).getByRole('radio', { name: 'System' })).toBeChecked();
    expect(within(group).getByRole('radio', { name: 'Dark' })).not.toBeChecked();
    expect(store.has('theme')).toBe(false);
    expect(alert.querySelector('svg[viewBox="0 0 256 256"]')).not.toBeNull();
    // directly under the theme cards, inside the Theme panel
    expect(group.compareDocumentPosition(alert) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(alert.closest('section')).toHaveAccessibleName('Theme');
  });

  it('folds the release history on entry and opens it from its summary', async () => {
    const env = await makeHistoryEnv();
    const services = { ...env.services, updates: new UpdateController(makeFakeUpdater({ update: null })) };
    renderWithI18n(SettingsScreen, { services, appState: env.appState });
    const heading = await screen.findByRole('heading', { name: 'Release history' });
    const summary = heading.closest('summary')!;
    expect(summary).not.toBeNull();
    const details = summary.closest('details')!;
    expect(details.open).toBe(false);
    // newest entry inside: its own details is open, but the outer fold hides it
    const newest = details.querySelector('details')!;
    expect(newest.open).toBe(true);
    const firstNote = newest.querySelector('li')!;
    expect(firstNote).not.toBeVisible();
    await userEvent.click(summary);
    expect(details.open).toBe(true);
    expect(firstNote).toBeVisible();
  });

  it('offers both languages by their own names, with the current one chosen', async () => {
    await mount();
    const group = screen.getByRole('radiogroup', { name: 'Language' });
    expect(group).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'English' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Tiếng Việt' })).not.toBeChecked();
    expect(screen.getByText(new RegExp(version.replaceAll('.', '\\.')))).toBeInTheDocument();
  });

  it('shows no update section when there is no updater (development channel)', async () => {
    const env = await makeHistoryEnv();
    expect(env.services.updates).toBeNull();
    renderWithI18n(SettingsScreen, { services: env.services, appState: env.appState }, 'vi');
    expect(screen.queryByRole('heading', { name: 'Cập nhật' })).toBeNull();
  });

  it('shows the update section under the version and checks for updates on open', async () => {
    const env = await makeHistoryEnv();
    const fake = makeFakeUpdater({ update: { version: '9.9.9', sizeBytes: null, notes: null } });
    const services = { ...env.services, updates: new UpdateController(fake) };
    renderWithI18n(SettingsScreen, { services, appState: env.appState }, 'vi');
    expect(await screen.findByRole('button', { name: 'Tải bản cập nhật' })).toBeInTheDocument();
    expect(fake.calls).toEqual(['check']);
    // the release history repeats the version in its summaries, so pick the plain version line
    const versionLine = screen.getByText(new RegExp(version.replaceAll('.', '\\.')), { selector: 'p' });
    const heading = screen.getByRole('heading', { name: 'Cập nhật' });
    expect(versionLine.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('keeps the pending update visible when checking on open', async () => {
    const env = await makeHistoryEnv();
    const options = { update: { version: '9.9.9', sizeBytes: null, notes: null }, failCheck: false };
    const fake = makeFakeUpdater(options);
    const updates = new UpdateController(fake);
    await updates.check();
    options.failCheck = true;
    const services = { ...env.services, updates };

    renderWithI18n(SettingsScreen, { services, appState: env.appState }, 'vi');

    expect(screen.getByRole('button', { name: 'Tải bản cập nhật' })).toBeInTheDocument();
    expect(updates.hasUpdate).toBe(true);
    expect(fake.calls).toEqual(['check']);
    await waitFor(() => expect(updates.status).toBe('available'));
    expect(screen.getByRole('button', { name: 'Tải bản cập nhật' })).toBeInTheDocument();
  });

  it('renders the release history only when services.updates is set', async () => {
    const env = await makeHistoryEnv();
    const { unmount } = renderWithI18n(SettingsScreen, { services: env.services, appState: env.appState });
    expect(screen.queryByRole('heading', { name: 'Release history' })).toBeNull();
    unmount();
    const services = { ...env.services, updates: new UpdateController(makeFakeUpdater({ update: null })) };
    renderWithI18n(SettingsScreen, { services, appState: env.appState });
    expect(await screen.findByRole('heading', { name: 'Release history' })).toBeInTheDocument();
  });

  it('switches the language at once and saves it', async () => {
    const { store, i18n, services } = await mount();
    await userEvent.click(screen.getByRole('radio', { name: 'Tiếng Việt' }));
    expect(i18n.locale).toBe('vi');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Cài đặt');
    expect(screen.getByRole('radiogroup', { name: 'Ngôn ngữ' })).toBeInTheDocument();
    await waitFor(() => expect(store.get('locale')).toBe('vi'));
    // reopening the app reads the saved language
    expect(await new AppState(services).load()).toBe('vi');
  });

  it('puts the language back and alerts when saving fails', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { i18n, store } = await mount({ failSettingKey: 'locale' });
    await userEvent.click(screen.getByRole('radio', { name: 'Tiếng Việt' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Could not save your language. It was changed back.');
    expect(alert.querySelector('svg[viewBox="0 0 256 256"]')).not.toBeNull();
    expect(logged).toHaveBeenCalledWith('Could not save the language', expect.any(Error));
    logged.mockRestore();
    expect(i18n.locale).toBe('en');
    expect(screen.getByRole('radio', { name: 'English' })).toBeChecked();
    expect(store.has('locale')).toBe(false);
  });
});

// TEMP-HIDE-REPORT: report UI is hidden for now; remove .skip when it is shown again
describe.skip('SettingsScreen system report', () => {
  const png = (name: string) => new File([PNG_BYTES], name, { type: 'image/png' });

  async function mountWithReports() {
    const env = await makeReportEnv();
    const { appState } = await makePracticeEnv();
    renderWithI18n(SettingsScreen, { services: env.services, appState }, 'vi');
    return env;
  }

  it('puts a "Báo cáo" button below the Language section, outside its fieldset', async () => {
    await mountWithReports();
    const group = screen.getByRole('radiogroup', { name: 'Ngôn ngữ' });
    const report = screen.getByRole('button', { name: 'Báo cáo' });
    expect(group.compareDocumentPosition(report) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(report.closest('fieldset')).toBeNull();
  });

  it('opens the "Báo cáo hệ thống" dialog with the image upload and no capture button', async () => {
    await mountWithReports();
    await userEvent.click(screen.getByRole('button', { name: 'Báo cáo' }));
    const dialog = screen.getByRole('dialog', { name: 'Báo cáo hệ thống' });
    expect(within(dialog).getByLabelText(/Tải ảnh lên/)).toHaveAttribute('type', 'file');
    expect(within(dialog).queryByRole('button', { name: 'Chụp màn hình' })).toBeNull();
  });

  it('stores a system report with its 2 image paths and no question or lesson ids', async () => {
    const env = await mountWithReports();
    await userEvent.click(screen.getByRole('button', { name: 'Báo cáo' }));
    await fireEvent.input(screen.getByRole('textbox'), { target: { value: 'Nút lưu bị lỗi' } });
    await fireEvent.change(screen.getByLabelText(/Tải ảnh lên/), { target: { files: [png('1.png'), png('2.png')] } });
    await waitFor(() => expect(screen.getAllByRole('img')).toHaveLength(2));
    await userEvent.click(screen.getByRole('button', { name: 'Nộp báo cáo' }));
    await waitFor(() => expect(env.created).toHaveLength(1));
    expect(env.created[0].row).toMatchObject({ type: 'system', questionId: null, lessonId: null, body: 'Nút lưu bị lỗi' });
    expect(env.created[0].paths).toHaveLength(2);
  });
});
