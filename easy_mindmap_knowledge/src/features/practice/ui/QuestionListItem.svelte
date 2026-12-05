<script lang="ts">
  import CaretRight from '~icons/ph/caret-right';
  import CheckCircle from '~icons/ph/check-circle';
  import Circle from '~icons/ph/circle';
  import Flag from '~icons/ph/flag';
  import { getI18n } from '@/i18n/i18n.svelte';

  interface Props {
    n: number;
    text: string;
    answered: boolean;
    flagged: boolean;
    /** Shows the flag icon (checkpoint and Capstone only). */
    showFlag: boolean;
    current: boolean;
    onpick: () => void;
  }

  let { n, text, answered, flagged, showFlag, current, onpick }: Props = $props();
  const i18n = getI18n();
</script>

<li>
  <button
    type="button"
    class={[
      'flex w-full min-w-0 cursor-pointer items-center gap-3 rounded-lg border bg-surface px-3 py-2.5 text-start transition-colors hover:border-border focus-visible:outline-2 focus-visible:outline-primary',
      current ? 'border-primary bg-row-selected' : 'border-border-subtle',
    ]}
    aria-current={current ? 'true' : undefined}
    onclick={() => onpick()}
  >
    <span class="grid min-w-0 flex-1 gap-1">
      <span class="flex items-center gap-2 text-sm">
        <strong class="font-semibold">{i18n.t('practice.result.question', { n })}</strong>
        {#if current}
          <span role="img" aria-label={i18n.t('practice.list.current')} class="inline-flex text-primary">
            <CaretRight class="size-3.5" aria-hidden="true" />
          </span>
        {/if}
      </span>
      <span lang="en" class="line-clamp-2 text-sm leading-snug">{text}</span>
    </span>
    <span class="flex shrink-0 items-center gap-2 text-muted-foreground">
      <span
        role="img"
        aria-label={i18n.t(answered ? 'practice.list.answered' : 'practice.list.unanswered')}
        class={['inline-flex', answered && 'text-primary']}
      >
        {#if answered}
          <CheckCircle class="size-4" aria-hidden="true" />
        {:else}
          <Circle class="size-4" aria-hidden="true" />
        {/if}
      </span>
      {#if showFlag && flagged}
        <span role="img" aria-label={i18n.t('practice.list.flagged')} class="inline-flex text-leaf-review-ink">
          <Flag class="size-4" aria-hidden="true" />
        </span>
      {/if}
    </span>
  </button>
</li>
