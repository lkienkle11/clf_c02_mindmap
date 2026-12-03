// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SettingsRepo } from '@/persistence';
import { resolveTheme, ThemeController } from './theme.svelte';

describe('resolveTheme', () => {
  it.each([
    ['system', true, 'dark'],
    ['system', false, 'light'],
    ['light', true, 'light'],
    ['light', false, 'light'],
    ['dark', true, 'dark'],
    ['dark', false, 'dark'],
  ] as const)('resolves %s with prefersDark=%s as %s', (setting, prefersDark, expected) => {
    expect(resolveTheme(setting, prefersDark)).toBe(expected);
  });
});

function makeMedia() {
  return Object.assign(new EventTarget(), {
    matches: false,
    media: '(prefers-color-scheme: dark)',
    onchange: null,
    addListener() {},
    removeListener() {},
    change(this: EventTarget & { matches: boolean }, matches: boolean) {
      this.matches = matches;
      this.dispatchEvent(new Event('change'));
    },
  });
}

describe('ThemeController', () => {
  let root: HTMLElement;
  let media: ReturnType<typeof makeMedia>;
  let storage: Pick<Storage, 'getItem' | 'setItem'>;
  let repo: SettingsRepo;
  let controller: ThemeController;

  beforeEach(() => {
    root = document.createElement('html');
    media = makeMedia();
    const mirror = new Map<string, string>();
    storage = {
      getItem: (key) => mirror.get(key) ?? null,
      setItem: (key, value) => { mirror.set(key, value); },
    };
    const settings = new Map<string, string>();
    repo = {
      async get(key) { return settings.get(key) ?? null; },
      async set(key, value) { settings.set(key, value); },
    };
    controller = new ThemeController({ root, media, storage });
  });

  it.each([[true, 'dark'], [false, 'light']] as const)(
    'follows the OS with prefersDark=%s when nothing is saved',
    async (prefersDark, expected) => {
      media.matches = prefersDark;

      await controller.load(repo);

      expect(controller.setting).toBe('system');
      expect(root.dataset.theme).toBe(expected);
      expect(storage.getItem('theme')).toBe('system');
    },
  );

  it('uses the saved dark theme when the OS is light', async () => {
    await repo.set('theme', 'dark');
    storage.setItem('theme', 'light');

    await controller.load(repo);

    expect(controller.setting).toBe('dark');
    expect(root.dataset.theme).toBe('dark');
    expect(storage.getItem('theme')).toBe('dark');
  });

  it('treats an unknown saved value as system', async () => {
    await repo.set('theme', 'unknown');
    media.matches = true;

    await controller.load(repo);

    expect(controller.setting).toBe('system');
    expect(root.dataset.theme).toBe('dark');
    expect(storage.getItem('theme')).toBe('system');
  });

  it('preserves the boot theme and mirror when the settings read fails', async () => {
    root.dataset.theme = 'dark';
    storage.setItem('theme', 'dark');
    const failure = new Error('read failed');
    vi.spyOn(repo, 'get').mockRejectedValueOnce(failure);
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      await controller.load(repo);

      expect(root.dataset.theme).toBe('dark');
      expect(storage.getItem('theme')).toBe('dark');
      expect(log).toHaveBeenCalledWith(expect.any(String), failure);
    } finally {
      log.mockRestore();
    }
  });

  it('follows OS changes until an explicit theme is chosen', async () => {
    await controller.load(repo);

    media.change(true);
    expect(root.dataset.theme).toBe('dark');
    expect(storage.getItem('theme')).toBe('system');

    await controller.choose('light', repo);
    media.change(false);
    media.change(true);

    expect(root.dataset.theme).toBe('light');
    expect(storage.getItem('theme')).toBe('light');
  });

  it('applies a choice immediately and persists it', async () => {
    await controller.load(repo);

    const saving = controller.choose('dark', repo);

    expect(controller.setting).toBe('dark');
    expect(root.dataset.theme).toBe('dark');
    expect(storage.getItem('theme')).toBe('dark');
    expect(await saving).toBe(true);
    expect(await repo.get('theme')).toBe('dark');
  });

  it('rolls back the setting, applied theme and mirror if the save fails', async () => {
    await controller.load(repo);
    vi.spyOn(repo, 'set').mockRejectedValueOnce(new Error('save failed'));

    const saving = controller.choose('dark', repo);
    expect(root.dataset.theme).toBe('dark');

    expect(await saving).toBe(false);
    expect(controller.setting).toBe('system');
    expect(root.dataset.theme).toBe('light');
    expect(storage.getItem('theme')).toBe('system');
  });

  it('keeps a newer choice when an older save fails later', async () => {
    await controller.load(repo);
    let rejectOlder!: (reason: Error) => void;
    vi.spyOn(repo, 'set').mockImplementationOnce(
      () => new Promise<void>((_, reject) => { rejectOlder = reject; }),
    );

    const older = controller.choose('dark', repo);
    expect(await controller.choose('light', repo)).toBe(true);
    rejectOlder(new Error('older save failed'));
    expect(await older).toBe(true);

    expect(controller.setting).toBe('light');
    expect(root.dataset.theme).toBe('light');
    expect(storage.getItem('theme')).toBe('light');
    expect(await repo.get('theme')).toBe('light');
  });

  it('loads the saved theme even when writing the mirror throws', async () => {
    vi.spyOn(storage, 'setItem').mockImplementation(() => { throw new Error('storage unavailable'); });
    await repo.set('theme', 'dark');

    await controller.load(repo);

    expect(controller.setting).toBe('dark');
    expect(root.dataset.theme).toBe('dark');
  });

  it('defaults to light when media and storage are unavailable', async () => {
    controller = new ThemeController({ root, media: null, storage: null });

    await controller.load(repo);

    expect(controller.setting).toBe('system');
    expect(root.dataset.theme).toBe('light');
    expect(await controller.choose('dark', repo)).toBe(true);
    expect(root.dataset.theme).toBe('dark');
  });
});
