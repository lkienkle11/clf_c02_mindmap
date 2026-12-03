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
  import ChoiceGroup from './ChoiceGroup.svelte';
  import SettingRow from './SettingRow.svelte';
  import SettingsSection from './SettingsSection.svelte';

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

<section class="mx-auto flex max-w-2xl flex-col gap-6 p-4">
  <h1 class="text-2xl font-semibold">{i18n.t('nav.settings')}</h1>

  <SettingsSection title={i18n.t('settings.groupGeneral')}>
    <div>
      <SettingRow label={i18n.t('settings.language')}>
        <ChoiceGroup
          name="locale"
          label={i18n.t('settings.language')}
          options={languages}
          value={i18n.locale}
          onchange={choose}
        />
      </SettingRow>
      {#if failed}
        <p role="alert" class="px-4 pb-3 text-sm font-medium text-danger">{i18n.t('settings.languageSaveFailed')}</p>
      {/if}
    </div>
    <div>
      <SettingRow label={i18n.t('settings.theme')} hint={i18n.t('settings.themeHint')}>
        <ChoiceGroup
          name="theme"
          label={i18n.t('settings.theme')}
          options={themes}
          value={theme.setting}
          onchange={chooseTheme}
        />
      </SettingRow>
      {#if themeFailed}
        <p role="alert" class="px-4 pb-3 text-sm font-medium text-danger">{i18n.t('settings.themeSaveFailed')}</p>
      {/if}
    </div>
  </SettingsSection>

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
