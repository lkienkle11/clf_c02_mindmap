<script lang="ts" generics="T extends string">
  import type { Snippet } from 'svelte';
  import IconCheck from '~icons/ph/check-bold';

  interface Option {
    value: T;
    label: string;
    lang?: string;
  }

  interface Props {
    name: string;
    label: string;
    describedby?: string;
    options: Option[];
    value: T;
    onchange: (value: T) => void;
    columns?: 2 | 3;
    option?: Snippet<[opt: Option, checked: boolean]>;
  }

  let { name, label, describedby, options, value, onchange, columns = 2, option }: Props = $props();
</script>

<fieldset
  role="radiogroup"
  aria-label={label}
  aria-describedby={describedby}
  class={['m-0 grid min-w-0 max-w-full gap-3.5 border-0 p-0', columns === 3 ? 'grid-cols-3' : 'grid-cols-2']}
>
  {#each options as opt (opt.value)}
    {@const checked = opt.value === value}
    <label
      class={[
        'relative block min-h-11 min-w-0 cursor-pointer rounded-xl border-[1.5px] bg-surface p-2 text-sm font-medium',
        'motion-safe:transition motion-safe:hover:-translate-y-0.5',
        'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring',
        checked
          ? 'border-primary text-primary ring-3 ring-primary-ring-soft'
          : 'border-border-subtle text-foreground hover:border-border',
      ]}
    >
      <input
        type="radio"
        class="sr-only"
        {name}
        value={opt.value}
        {checked}
        onchange={() => onchange(opt.value)}
      />
      {#if checked}
        <span
          data-testid="choice-check"
          aria-hidden="true"
          class="absolute top-3.5 right-3.5 z-10 grid size-5.5 place-items-center rounded-full bg-primary text-primary-foreground"
        >
          <IconCheck class="size-3.5" />
        </span>
      {/if}
      {#if option}
        {@render option(opt, checked)}
      {:else}
        <span lang={opt.lang}>{opt.label}</span>
      {/if}
    </label>
  {/each}
</fieldset>
