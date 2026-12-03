<script lang="ts">
  import IconCaretRight from '~icons/ph/caret-right';
  import IconSparkle from '~icons/ph/sparkle-duotone';
  import { getI18n } from '@/i18n/i18n.svelte';
  import bundled from '../../../../CHANGELOG.md?raw';
  import { entriesUpTo, parseChangelog, pickNotes, sortNewestFirst } from '../logic/changelog';

  interface Props {
    installedVersion: string;
    changelog?: string;
    /** Puts the list inside a closed `<details>` whose summary holds the heading. */
    folded?: boolean;
  }

  let { installedVersion, changelog = bundled, folded = false }: Props = $props();

  const i18n = getI18n();
  const headingId = $props.id();
  const entries = $derived(sortNewestFirst(entriesUpTo(parseChangelog(changelog), installedVersion)));
</script>

{#snippet list()}
  {#each entries as entry, index (entry.version)}
    <details open={index === 0} class="rounded-lg border border-border-subtle bg-surface px-3 py-2">
      <summary class="cursor-pointer font-medium">
        {i18n.t('update.whatsNew.version', { version: entry.version })}
      </summary>
      <ul class="mt-2 list-disc pl-5 text-sm">
        {#each pickNotes(entry.notes, i18n.locale) as note, noteIndex (noteIndex)}
          <li>{note}</li>
        {/each}
      </ul>
    </details>
  {/each}
{/snippet}

{#if entries.length > 0}
  <section class={['flex flex-col gap-3', folded && 'border-t border-border-subtle']} aria-labelledby={headingId}>
    {#if folded}
      <details class="group">
        <summary
          class="flex min-h-12 cursor-pointer list-none items-center gap-2.5 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden"
        >
          <IconSparkle aria-hidden="true" class="size-5 shrink-0 text-primary" />
          <h3 id={headingId} class="min-w-0 text-sm font-medium">{i18n.t('update.whatsNew.heading')}</h3>
          <IconCaretRight
            aria-hidden="true"
            class="ml-auto size-4 shrink-0 text-muted-foreground group-open:rotate-90 motion-safe:transition-transform"
          />
        </summary>
        <div class="mt-3 flex flex-col gap-3">
          {@render list()}
        </div>
      </details>
    {:else}
      <h3 id={headingId} class="text-lg font-semibold">{i18n.t('update.whatsNew.heading')}</h3>
      {@render list()}
    {/if}
  </section>
{/if}
