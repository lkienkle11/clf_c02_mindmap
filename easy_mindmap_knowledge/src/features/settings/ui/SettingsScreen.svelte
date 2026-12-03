<script lang="ts">
  import { version } from '../../../../package.json';
  import type { AppState } from '@/app/app-state.svelte';
  import { SETTING_LOCALE } from '@/app/app-state.svelte';
  import type { Services } from '@/app/composition';
  // TEMP-HIDE-REPORT: import { ReportButton } from '@/features/report';
  import { UpdateSection, WhatsNew } from '@/features/update';
  import { onMount } from 'svelte';
  import { getI18n } from '@/i18n/i18n.svelte';
  import type { Locale } from '@/i18n/i18n.svelte';
  import { theme } from '../theme.svelte';
  import type { ThemeSetting } from '../theme.svelte';
  import IconMonitor from '~icons/ph/monitor';
  import IconMonitorFill from '~icons/ph/monitor-fill';
  import IconMoon from '~icons/ph/moon';
  import IconMoonFill from '~icons/ph/moon-fill';
  import IconPalette from '~icons/ph/palette-duotone';
  import IconSun from '~icons/ph/sun';
  import IconSunFill from '~icons/ph/sun-fill';
  import IconTranslate from '~icons/ph/translate-duotone';
  import IconWarning from '~icons/ph/warning-circle';
  import ChoiceGroup from './ChoiceGroup.svelte';
  import SettingsPanel from './SettingsPanel.svelte';
  import SettingsSection from './SettingsSection.svelte';
  import ThemePreview from './ThemePreview.svelte';

  interface Props {
    services: Services;
    appState: AppState;
  }

  let { services }: Props = $props();

  const i18n = getI18n();
  // Native names are never translated.
  const languages: { value: Locale; label: string; lang: string }[] = [
    { value: 'en', label: 'English', lang: 'en' },
    { value: 'vi', label: 'Tiếng Việt', lang: 'vi' },
  ];
  const themes = $derived<{ value: ThemeSetting; label: string }[]>([
    { value: 'system', label: i18n.t('settings.themeSystem') },
    { value: 'light', label: i18n.t('settings.themeLight') },
    { value: 'dark', label: i18n.t('settings.themeDark') },
  ]);
  // Regular icon, and the Fill icon for the chosen card.
  const themeIcons: Record<ThemeSetting, [typeof IconMonitor, typeof IconMonitor]> = {
    system: [IconMonitor, IconMonitorFill],
    light: [IconSun, IconSunFill],
    dark: [IconMoon, IconMoonFill],
  };
  // Each language's name in the other language: Vietnamese in English, English in Vietnamese.
  const otherName: Record<Locale, { text: string; lang: Locale }> = {
    vi: { text: i18n.messages.en['settings.languageNameVi'], lang: 'en' },
    en: { text: i18n.messages.vi['settings.languageNameEn'], lang: 'vi' },
  };
  const themeHintId = $props.id();
  let failed = $state(false);
  let themeFailed = $state(false);
  let seq = 0;

  onMount(() => {
    void services.updates?.check();
  });

  async function choose(value: Locale): Promise<void> {
    const previous = i18n.locale;
    if (value === previous) return;
    const mine = ++seq;
    failed = false;
    i18n.setLocale(value);
    try {
      await services.repos.settings.set(SETTING_LOCALE, value);
    } catch (e) {
      console.error('Could not save the language', e);
      if (mine !== seq) return;
      i18n.setLocale(previous);
      failed = true;
    }
  }

  async function chooseTheme(value: ThemeSetting): Promise<void> {
    themeFailed = false;
    themeFailed = !(await theme.choose(value, services.repos.settings));
  }
</script>

{#snippet themeOption(opt: { value: ThemeSetting; label: string }, checked: boolean)}
  {@const [Regular, Fill] = themeIcons[opt.value]}
  {@const Icon = checked ? Fill : Regular}
  <ThemePreview
    variant={opt.value}
    class="aspect-[4/3] overflow-hidden rounded-lg border border-border-subtle sm:aspect-[16/10]"
  />
  <span class="flex items-center gap-1 px-0.5 pt-2 pb-0.5 text-xs font-semibold sm:gap-1.5 sm:px-1 sm:pt-2.5 sm:text-sm">
    <Icon class="size-4 shrink-0" aria-hidden="true" />
    <span class="min-w-0">{opt.label}</span>
    {#if opt.value === 'system'}
      <small aria-hidden="true" class="ml-auto hidden text-xs font-normal text-muted-foreground sm:inline">
        {i18n.t('settings.themeSystemAuto')}
      </small>
    {/if}
  </span>
{/snippet}

{#snippet languageOption(opt: { value: Locale; label: string; lang?: string }, checked: boolean)}
  <span class="flex min-h-12 items-center gap-3.5 px-2 py-1.5">
    <span
      aria-hidden="true"
      class={[
        'grid size-10 shrink-0 place-items-center rounded-[10px] text-[13px] font-bold tracking-wide',
        'motion-safe:transition-colors',
        checked ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
      ]}
    >
      {opt.value.toUpperCase()}
    </span>
    <span class="flex min-w-0 flex-col">
      <span lang={opt.lang} class="text-[15px] font-semibold">{opt.label}</span>
      <span aria-hidden="true" lang={otherName[opt.value].lang} class="mt-0.5 text-xs font-normal text-muted-foreground">
        {otherName[opt.value].text}
      </span>
    </span>
  </span>
{/snippet}

<section class="mx-auto flex max-w-2xl flex-col gap-6 p-4">
  <header class="flex flex-col gap-1">
    <h1 class="text-[28px] font-semibold">{i18n.t('nav.settings')}</h1>
    <p class="text-sm text-muted-foreground">{i18n.t('settings.subtitle')}</p>
  </header>

  <SettingsPanel
    title={i18n.t('settings.theme')}
    hint={i18n.t('settings.themeHint')}
    hintId={themeHintId}
    icon={IconPalette}
  >
    <ChoiceGroup
      name="theme"
      label={i18n.t('settings.theme')}
      describedby={themeHintId}
      columns={3}
      options={themes}
      value={theme.setting}
      onchange={chooseTheme}
      option={themeOption}
    />
    {#if themeFailed}
      <p role="alert" class="flex items-center gap-2 text-sm font-medium text-danger">
        <IconWarning class="size-4 shrink-0" aria-hidden="true" />
        {i18n.t('settings.themeSaveFailed')}
      </p>
    {/if}
  </SettingsPanel>

  <SettingsPanel title={i18n.t('settings.language')} hint={i18n.t('settings.languageHint')} icon={IconTranslate}>
    <div class="[&>fieldset]:grid-cols-1 sm:[&>fieldset]:grid-cols-2">
      <ChoiceGroup
        name="locale"
        label={i18n.t('settings.language')}
        options={languages}
        value={i18n.locale}
        onchange={choose}
        option={languageOption}
      />
    </div>
    {#if failed}
      <p role="alert" class="flex items-center gap-2 text-sm font-medium text-danger">
        <IconWarning class="size-4 shrink-0" aria-hidden="true" />
        {i18n.t('settings.languageSaveFailed')}
      </p>
    {/if}
  </SettingsPanel>

  <!-- TEMP-HIDE-REPORT: <ReportButton {services} context={{ type: 'system' }} class="self-start" /> -->

  <SettingsSection title={i18n.t('settings.groupAbout')}>
    <div class="flex min-h-14 items-center px-4 py-3">
      <p class="text-sm text-muted-foreground">{i18n.t('settings.version', { version })}</p>
    </div>
    {#if services.updates}
      <div class="px-4 py-3">
        <UpdateSection controller={services.updates} />
      </div>
      <div class="px-4 py-2">
        <WhatsNew installedVersion={version} folded />
      </div>
    {/if}
  </SettingsSection>
</section>
