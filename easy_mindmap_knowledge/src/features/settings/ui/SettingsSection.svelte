<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    title: string;
    children: Snippet;
  }

  let { title, children }: Props = $props();

  const headingId = $props.id();
</script>

<section class="flex flex-col gap-2" aria-labelledby={headingId}>
  <h2
    id={headingId}
    class="border-b border-border-subtle pb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
  >
    {title}
  </h2>
  <div class="flex flex-col divide-y divide-border-subtle rounded-lg border border-border-subtle bg-surface">
    {@render children()}
  </div>
</section>
