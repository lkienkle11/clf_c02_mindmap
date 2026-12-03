<script lang="ts">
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
  <section class="flex flex-col gap-3" aria-labelledby={headingId}>
    {#if folded}
      <details class="group">
        <summary
          class="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            fill="currentColor"
            class="size-4 shrink-0 text-muted-foreground group-open:rotate-90 motion-safe:transition-transform"
          >
            <path d="M7.2 4.2a1 1 0 0 1 1.4 0l5 5a1 1 0 0 1 0 1.4l-5 5a1 1 0 0 1-1.4-1.4L11.5 10 7.2 5.6a1 1 0 0 1 0-1.4Z" />
          </svg>
          <h3 id={headingId} class="text-base font-semibold">{i18n.t('update.whatsNew.heading')}</h3>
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
