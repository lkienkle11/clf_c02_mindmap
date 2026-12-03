export const feature = 'settings' as const;
export { resolveTheme, SETTING_THEME, theme, THEME_MIRROR_KEY, ThemeController } from './theme.svelte';
export type { ThemeEnv, ThemeSetting } from './theme.svelte';
export { default as SettingsScreen } from './ui/SettingsScreen.svelte';
