<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    label: string;
    labelId?: string;
    hint?: string;
    children: Snippet;
  }

  let { label, labelId, hint, children }: Props = $props();
</script>

<div class="flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
  <div class="flex min-w-40 flex-1 flex-col gap-0.5">
    <span id={labelId} class="font-medium">{label}</span>
    {#if hint}
      <span class="text-sm text-muted-foreground">{hint}</span>
    {/if}
  </div>
  <div class="max-w-full">
    {@render children()}
  </div>
</div>
