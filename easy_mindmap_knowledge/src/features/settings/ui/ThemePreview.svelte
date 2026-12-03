<script lang="ts">
  type Palette = {
    canvas: string;
    chrome: string;
    line: string;
    lineStroke: string;
    ink: string;
    node: string;
    nodeStroke: string;
    done: string;
    soft: string;
  };

  // Class names are written out in full so Tailwind can find them in this file.
  const light: Palette = {
    canvas: 'fill-preview-light-canvas',
    chrome: 'fill-preview-light-chrome',
    line: 'fill-preview-light-line',
    lineStroke: 'stroke-preview-light-line',
    ink: 'fill-preview-light-ink',
    node: 'fill-preview-light-node',
    nodeStroke: 'stroke-preview-light-node',
    done: 'fill-preview-light-done',
    soft: 'fill-preview-light-soft'
  };

  const dark: Palette = {
    canvas: 'fill-preview-dark-canvas',
    chrome: 'fill-preview-dark-chrome',
    line: 'fill-preview-dark-line',
    lineStroke: 'stroke-preview-dark-line',
    ink: 'fill-preview-dark-ink',
    node: 'fill-preview-dark-node',
    nodeStroke: 'stroke-preview-dark-node',
    done: 'fill-preview-dark-done',
    soft: 'fill-preview-dark-soft'
  };

  let {
    variant,
    class: className = ''
  }: { variant: 'light' | 'dark' | 'system'; class?: string } = $props();
</script>

{#snippet drawing(p: Palette)}
  <rect width="160" height="100" class={p.canvas} />
  <rect width="160" height="12" class={p.chrome} />
  <circle cx="7" cy="6" r="2" class="fill-preview-dot-close" />
  <circle cx="13" cy="6" r="2" class="fill-preview-dot-min" />
  <circle cx="19" cy="6" r="2" class="fill-preview-dot-max" />
  <rect x="58" y="4" width="44" height="4" rx="2" class={p.line} />
  <g class="fill-none {p.lineStroke}" stroke-width="1.5">
    <path d="M40 52 L18 32 M40 52 L18 72 M40 52 L66 34 M40 52 L66 70" />
  </g>
  <circle cx="40" cy="52" r="8" class={p.node} />
  <circle cx="18" cy="32" r="5" class={p.done} />
  <circle cx="18" cy="72" r="5" class={p.done} />
  <circle cx="66" cy="34" r="5" class="{p.soft} {p.nodeStroke}" stroke-width="1.5" />
  <circle cx="66" cy="70" r="5" class={p.line} />
  <rect x="88" y="20" width="62" height="70" rx="4" class="{p.chrome} {p.lineStroke}" />
  <rect x="95" y="28" width="38" height="5" rx="2" class={p.node} />
  <rect x="95" y="40" width="48" height="3" rx="1.5" class={p.ink} />
  <rect x="95" y="47" width="44" height="3" rx="1.5" class={p.ink} />
  <rect x="95" y="54" width="46" height="3" rx="1.5" class={p.ink} />
  <rect x="95" y="61" width="30" height="3" rx="1.5" class={p.ink} />
  <rect x="95" y="74" width="28" height="9" rx="3" class={p.node} />
{/snippet}

<div aria-hidden="true" data-preview={variant} class={className}>
  <svg viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" class="block size-full">
    {#if variant === 'light'}
      {@render drawing(light)}
    {:else if variant === 'dark'}
      {@render drawing(dark)}
    {:else}
      {@render drawing(light)}
      <defs>
        <clipPath id="theme-preview-right-half">
          <rect x="80" y="0" width="80" height="100" />
        </clipPath>
      </defs>
      <g clip-path="url(#theme-preview-right-half)">
        {@render drawing(dark)}
      </g>
    {/if}
  </svg>
</div>
