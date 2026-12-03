<script lang="ts" generics="T extends string">
  interface Option {
    value: T;
    label: string;
    lang?: string;
  }

  interface Props {
    name: string;
    label: string;
    options: Option[];
    value: T;
    onchange: (value: T) => void;
  }

  let { name, label, options, value, onchange }: Props = $props();
</script>

<fieldset role="radiogroup" aria-label={label} class="m-0 flex min-w-0 max-w-full flex-wrap gap-1 border-0 p-0">
  {#each options as option (option.value)}
    {@const checked = option.value === value}
    <label
      class={[
        'inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-md border px-3 text-sm font-medium',
        'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring',
        checked
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-border-subtle bg-surface text-foreground hover:bg-muted',
      ]}
    >
      <input
        type="radio"
        class="sr-only"
        {name}
        value={option.value}
        {checked}
        onchange={() => onchange(option.value)}
      />
      {#if checked}
        <svg
          data-testid="choice-check"
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="currentColor"
          class="size-4 shrink-0"
        >
          <path
            d="M16.7 5.3a1 1 0 0 1 0 1.4l-8 8a1 1 0 0 1-1.4 0l-4-4a1 1 0 1 1 1.4-1.4L8 12.6l7.3-7.3a1 1 0 0 1 1.4 0Z"
          />
        </svg>
      {/if}
      <span lang={option.lang}>{option.label}</span>
    </label>
  {/each}
</fieldset>
