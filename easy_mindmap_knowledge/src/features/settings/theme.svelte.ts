import type { SettingsRepo } from '@/persistence';

export type ThemeSetting = 'system' | 'light' | 'dark';
export const SETTING_THEME = 'theme';
export const THEME_MIRROR_KEY = 'theme';

export function resolveTheme(setting: ThemeSetting, prefersDark: boolean): 'light' | 'dark' {
  if (setting !== 'system') return setting;
  return prefersDark ? 'dark' : 'light';
}

export interface ThemeEnv {
  root: HTMLElement;
  media: MediaQueryList | null;
  storage: Pick<Storage, 'getItem' | 'setItem'> | null;
}

export class ThemeController {
  setting = $state<ThemeSetting>('system');
  readonly #env: ThemeEnv;
  #chooseSequence = 0;

  constructor(env: ThemeEnv) {
    this.#env = env;
    env.media?.addEventListener('change', () => {
      if (this.setting === 'system') this.#apply();
    });
  }

  async load(repo: SettingsRepo): Promise<void> {
    try {
      const saved = await repo.get(SETTING_THEME);
      this.setting = saved === 'light' || saved === 'dark' ? saved : 'system';
      this.#apply();
    } catch (error) {
      console.error('Could not load the theme setting', error);
    }
  }

  async choose(value: ThemeSetting, repo: SettingsRepo): Promise<boolean> {
    const previous = this.setting;
    const sequence = ++this.#chooseSequence;
    this.setting = value;
    this.#apply();

    try {
      await repo.set(SETTING_THEME, value);
      return true;
    } catch {
      // A superseded save must not revert the latest choice or report its failure.
      if (sequence !== this.#chooseSequence) return true;
      this.setting = previous;
      this.#apply();
      return false;
    }
  }

  #apply(): void {
    const { root, media, storage } = this.#env;
    root.dataset.theme = resolveTheme(this.setting, media?.matches ?? false);
    try {
      storage?.setItem(THEME_MIRROR_KEY, this.setting);
    } catch {
      // The mirror is optional. The settings repository stores the choice.
    }
  }
}

let storage: ThemeEnv['storage'] = null;
try {
  storage = window.localStorage;
} catch {
  // Access can be denied by the browser.
}

export const theme = new ThemeController({
  root: document.documentElement,
  media: window.matchMedia?.('(prefers-color-scheme: dark)') ?? null,
  storage,
});
