<script lang="ts">
  import ListChecks from '~icons/ph/list-checks';
  import Flag from '~icons/ph/flag';
  import { getI18n } from '@/i18n/i18n.svelte';
  import type { SessionQuestion } from '../session.svelte';
  import { magnifyScale, slotAt } from './strip-math';

  interface Props {
    questions: readonly SessionQuestion[];
    index: number;
    ongo: (index: number) => void;
    /** Opens the question list; the answered count becomes a button when this is given. */
    onopenlist?: () => void;
    /** Shows flag marks and the flag legend (checkpoint and Capstone). */
    showFlags?: boolean;
  }

  let { questions, index, ongo, onopenlist, showFlags = false }: Props = $props();
  const i18n = getI18n();
  let buttons = $state<HTMLDivElement>();
  let hovered = $state<number | null>(null);
  let focused = $state<number | null>(null);
  let rowWidth = $state(0);
  let preview = $derived(hovered ?? focused);
  let previewQuestion = $derived(preview === null ? undefined : questions[preview]);
  let tipFraction = $derived(preview === null ? 0.5 : (preview + 0.5) / questions.length);
  // Reserve half of the tooltip's maximum 160px width at each edge.
  let tipAnchor = $derived(
    tipFraction * rowWidth < 80 ? 'left-0'
      : (1 - tipFraction) * rowWidth < 80 ? 'right-0'
        : 'left-(--tip-center) -translate-x-1/2',
  );
  let answered = $derived(questions.filter((question) => question.selected.length > 0).length);

  function label(question: SessionQuestion, current: boolean): string {
    const base = i18n.t(question.selected.length > 0 ? 'practice.navAnswered' : 'practice.navUnanswered', {
      n: question.position + 1,
    });
    const named = showFlags && question.flagged ? `${base}, ${i18n.t('practice.list.flagged')}` : base;
    return current ? i18n.t('practice.navCurrent', { label: named }) : named;
  }

  function pointerSlot(event: MouseEvent): number {
    const { left, width } = (event.currentTarget as HTMLElement).getBoundingClientRect();
    rowWidth = width;
    return slotAt(event.clientX - left, width, questions.length);
  }

  function previewFocus(slot: number) {
    rowWidth = buttons?.getBoundingClientRect().width ?? 0;
    focused = slot;
    hovered = null;
  }

  function moveFocus(event: KeyboardEvent, slot: number) {
    let target: number;
    switch (event.key) {
      case 'ArrowLeft': target = Math.max(0, slot - 1); break;
      case 'ArrowRight': target = Math.min(questions.length - 1, slot + 1); break;
      case 'Home': target = 0; break;
      case 'End': target = questions.length - 1; break;
      default: return;
    }
    event.preventDefault();
    (buttons?.children[target] as HTMLButtonElement | undefined)?.focus({ preventScroll: true });
  }
</script>

<nav class="w-full min-w-0 bg-rail pt-3" aria-label={i18n.t('practice.navLabel')}>
  <div class="flex min-h-[19px] items-center justify-between gap-2.5 text-muted-foreground">
    {#snippet answeredCount()}
      <ListChecks class="size-4 text-primary" aria-hidden="true" />
      <span>{i18n.t('practice.stripAnswered', { done: answered, total: questions.length })}</span>
    {/snippet}
    {#if onopenlist}
      <button
        type="button"
        class="inline-flex cursor-pointer items-center gap-[7px] rounded-md text-[.8125rem] font-semibold tabular-nums hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"
        onclick={() => onopenlist?.()}
      >
        {@render answeredCount()}
      </button>
    {:else}
      <span class="inline-flex items-center gap-[7px] text-[.8125rem] font-semibold tabular-nums">
        {@render answeredCount()}
      </span>
    {/if}
    <span class="inline-flex items-center gap-3 text-xs">
      <span class="inline-flex items-center gap-[5px]">
        <span class="h-[7px] w-3 rounded-[3px] bg-primary" aria-hidden="true"></span>
        {i18n.t('practice.stripLegendDone')}
      </span>
      <span class="inline-flex items-center gap-[5px]">
        <span class="h-1 w-3 rounded-[3px] bg-strip-pending" aria-hidden="true"></span>
        {i18n.t('practice.stripLegendTodo')}
      </span>
      {#if showFlags}
        <span class="inline-flex items-center gap-[5px] text-leaf-review-ink">
          <Flag class="size-3.5" aria-hidden="true" />
          {i18n.t('practice.tools.flag')}
        </span>
      {/if}
    </span>
  </div>

  {#if questions.length > 0}
    <div class="relative h-7">
      <div bind:this={buttons} role="group" class="pointer-events-none flex h-full overflow-x-clip">
        {#each questions as question, slot (question.position)}
          {@const current = slot === index}
          {@const highlighted = slot === preview}
          {@const answered = question.selected.length > 0}
          <button
            type="button"
            class={[
              'slot relative min-w-0 flex-1 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary',
              current ? 'current text-foreground' : answered || highlighted ? 'text-primary' : 'text-strip-pending',
              highlighted && 'preview z-10',
            ]}
            aria-label={label(question, current)}
            aria-current={current ? 'step' : undefined}
            tabindex={current ? 0 : -1}
            onfocus={() => previewFocus(slot)}
            onblur={() => { focused = null; }}
            onkeydown={(event) => moveFocus(event, slot)}
            onclick={() => ongo(slot)}
          >
            <span
              aria-hidden="true"
              class={[
                'ink absolute end-[min(1px,15%)] bottom-2 block rounded-[3px]',
                slot > 0 && slot % 10 === 0 ? 'start-[min(5px,65%)]' : 'start-[min(1px,15%)]',
                current ? 'h-[14px]' : answered ? 'h-[10px]' : 'h-[6px]',
              ]}
              style:--scale={preview === null ? 1 : magnifyScale(slot - preview)}
            ></span>
            {#if showFlags && question.flagged}
              <span
                data-testid="question-strip-flag"
                class="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center text-leaf-review-ink"
                aria-hidden="true"
              >
                <Flag class="size-2" />
              </span>
            {/if}
          </button>
        {/each}
      </div>
      <div
        class="absolute inset-0 z-20 cursor-pointer select-none"
        role="presentation"
        aria-hidden="true"
        data-testid="question-strip-hit"
        onpointerenter={(event) => { hovered = pointerSlot(event); }}
        onpointermove={(event) => { hovered = pointerSlot(event); }}
        onpointerleave={() => { hovered = null; }}
        onclick={(event) => ongo(pointerSlot(event))}
      ></div>
      {#if preview !== null && previewQuestion}
        <span
          class={[
            'pointer-events-none absolute bottom-full z-30 mb-1 w-max max-w-[min(100%,160px)] rounded-md bg-foreground px-[9px] py-1.5 text-xs font-medium text-background',
            tipAnchor,
          ]}
          aria-hidden="true"
          style:--tip-center={`${tipFraction * 100}%`}
        >{i18n.t('practice.stripTip', {
          n: previewQuestion.position + 1,
          state: i18n.t(previewQuestion.selected.length > 0 ? 'practice.stripDone' : 'practice.stripTodo'),
        })}</span>
      {/if}
    </div>
  {/if}
</nav>

<style>
  .ink {
    background: currentColor;
    transform-origin: center bottom;
    transform: scale(calc(1 + (var(--scale) - 1) * 0.15), var(--scale));
    transition: transform 120ms ease-out;
  }

  .slot:is(.current, .preview)::after {
    content: '';
    position: absolute;
    inset: auto 0 2px;
    width: min(6px, 100%);
    height: 4px;
    margin-inline: auto;
    background: currentColor;
    clip-path: polygon(50% 0, 100% 100%, 0 100%);
  }

  @media (prefers-reduced-motion: reduce) {
    .ink {
      transform: none;
      transition: none;
    }
  }
</style>
