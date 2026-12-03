<script lang="ts">
  import type { Component, Snippet } from 'svelte';

  interface Props {
    title: string;
    hint?: string;
    icon: Component<{ class?: string }>;
    children: Snippet;
    titleId?: string;
    hintId?: string;
  }

  let { title, hint, icon: Icon, children, titleId, hintId }: Props = $props();

  const uid = $props.id();
  const headingId = $derived(titleId ?? `${uid}-title`);
  const hintElId = $derived(hintId ?? `${uid}-hint`);
</script>

<section aria-labelledby={headingId} class="flex flex-col gap-4 rounded-xl border border-border-subtle bg-surface p-5">
  <div class="flex flex-col gap-1">
    <h2 id={headingId} class="flex items-center gap-2.5 text-base font-semibold">
      <span
        aria-hidden="true"
        class="grid size-8.5 shrink-0 place-items-center rounded-[9px] bg-leaf-next-soft text-leaf-next-ink"
      >
        <Icon class="size-5" />
      </span>
      {title}
    </h2>
    {#if hint}
      <p id={hintElId} class="text-[13px] text-muted-foreground sm:pl-11">{hint}</p>
    {/if}
  </div>
  {@render children()}
</section>
