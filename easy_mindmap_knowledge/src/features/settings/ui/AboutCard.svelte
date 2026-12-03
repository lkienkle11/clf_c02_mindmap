<script lang="ts">
  import appMark from '@/assets/app-mark.png';
  import { UpdateSection, WhatsNew } from '@/features/update';
  import type { UpdateController } from '@/features/update';
  import { getI18n } from '@/i18n/i18n.svelte';

  interface Props {
    version: string;
    updates?: UpdateController;
  }

  let { version, updates }: Props = $props();

  const i18n = getI18n();
  const headingId = $props.id();
</script>

<section
  aria-labelledby={headingId}
  class="rounded-xl border border-border-subtle bg-surface bg-radial-[120%_100%_at_0%_0%] from-primary-glow to-transparent to-70% bg-size-[100%_6rem] bg-top bg-no-repeat p-5"
>
  <div class="flex items-center gap-3.5">
    <img src={appMark} alt="" width="56" height="56" class="size-14 shrink-0 rounded-[14px]" />
    <div class="min-w-0 wrap-break-word">
      <h2 id={headingId} class="text-base font-semibold">{i18n.t('settings.appName')}</h2>
      <p class="mt-0.5 text-xs text-muted-foreground">{i18n.t('settings.appTagline')}</p>
      <span class="mt-1.5 inline-block rounded-full bg-muted px-2 py-0.5 text-xs font-semibold tabular-nums">
        v{version}
      </span>
    </div>
  </div>

  {#if updates}
    <div class="mt-4.5 flex flex-col gap-3">
      <UpdateSection controller={updates} />
      <WhatsNew installedVersion={version} folded />
    </div>
  {/if}
</section>
