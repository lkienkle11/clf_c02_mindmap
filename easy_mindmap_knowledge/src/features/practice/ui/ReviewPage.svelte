<script lang="ts">
  import CaretDown from '~icons/ph/caret-down';
  import CaretLeft from '~icons/ph/caret-left';
  import CheckCircle from '~icons/ph/check-circle';
  import Circle from '~icons/ph/circle';
  import DoorOpen from '~icons/ph/door-open';
  import Flag from '~icons/ph/flag';
  import ListChecks from '~icons/ph/list-checks';
  import MagnifyingGlass from '~icons/ph/magnifying-glass';
  import PaperPlaneTilt from '~icons/ph/paper-plane-tilt';
  import { getI18n } from '@/i18n/i18n.svelte';
  import Button from '@/ui/Button.svelte';
  import IconTip from '@/ui/IconTip.svelte';
  import { searchQuestions } from '../logic/question-search';
  import { filterPositions, type ReviewFilter } from '../logic/review-flow';
  import type { SessionQuestion } from '../session.svelte';
  import QuestionListItem from './QuestionListItem.svelte';

  interface Props {
    questions: readonly SessionQuestion[];
    textOf: (questionId: string) => string;
    filter: ReviewFilter;
    query: string;
    onfilterchange: (filter: ReviewFilter) => void;
    onquerychange: (query: string) => void;
    onopen: (position: number) => void;
    onreviewall: (filter: ReviewFilter, positions: number[]) => void;
    onback: () => void;
    onexit: () => void;
    onsubmit: () => void;
    busy: boolean;
  }

  let { questions, textOf, filter, query, onfilterchange, onquerychange, onopen, onreviewall, onback, onexit, onsubmit, busy }: Props = $props();
  const i18n = getI18n();
  const uid = $props.id();
  const titleId = `${uid}-title`;
  const searchId = `${uid}-search`;
  const filterId = `${uid}-filter`;
  const FILTERS = [
    { value: 'all', label: 'practice.reviewPage.filterAll', icon: ListChecks },
    { value: 'unanswered', label: 'practice.reviewPage.filterUnanswered', icon: Circle },
    { value: 'flagged', label: 'practice.reviewPage.filterFlagged', icon: Flag },
  ] as const;
  const FIELD = 'min-h-11 w-full min-w-0 rounded-lg border border-border bg-surface text-sm focus-visible:outline-2 focus-visible:outline-ring';

  let scroll = $state<HTMLElement>();
  const positions = $derived({
    all: filterPositions(questions, 'all'),
    unanswered: filterPositions(questions, 'unanswered'),
    flagged: filterPositions(questions, 'flagged'),
  });
  const filtered = $derived(positions[filter]);
  const filteredQuestions = $derived(filtered.map((position) => ({ position, text: textOf(questions[position].questionId) })));
  const shown = $derived(searchQuestions(filteredQuestions, query));
  const FilterIcon = $derived(FILTERS.find(({ value }) => value === filter)?.icon ?? ListChecks);

  function focusHeading(heading: HTMLHeadingElement) {
    heading.focus({ preventScroll: true });
  }

  function scrollToStart() {
    if (scroll) scroll.scrollTop = 0;
  }
</script>

<section data-testid="review-page" aria-labelledby={titleId} class="review-page flex min-h-0 min-w-0 flex-1 flex-col">
  <div class="mx-auto grid w-full max-w-3xl shrink-0 gap-2.5 px-6 pt-5 pb-[9px] max-[520px]:gap-[7px] max-[520px]:px-3.5 max-[520px]:pt-[13px]">
    <h2 id={titleId} tabindex="-1" {@attach focusHeading} class="text-2xl font-bold tracking-[-.022em] outline-none max-[520px]:text-xl">
      {i18n.t('practice.reviewPage.title')}
    </h2>
    <div class="flex flex-wrap items-center gap-x-3.5 gap-y-[5px] border-b border-border-subtle pb-2.5 text-[.8125rem] text-muted-foreground tabular-nums max-[520px]:gap-x-[9px] max-[520px]:pb-[7px] max-[520px]:text-xs">
      <span class="inline-flex items-center gap-1 whitespace-nowrap text-leaf-done-ink">
        <CheckCircle class="size-[15px]" aria-hidden="true" />
        <strong>{questions.length - positions.unanswered.length}</strong> {i18n.t('practice.stripLegendDone')}
      </span>
      <span class="inline-flex items-center gap-1 whitespace-nowrap">
        <Circle class="size-[15px]" aria-hidden="true" />
        <strong>{positions.unanswered.length}</strong> {i18n.t('practice.stripLegendTodo')}
      </span>
      <span class="inline-flex items-center gap-1 whitespace-nowrap text-leaf-review-ink">
        <Flag class="size-[15px]" aria-hidden="true" />
        <strong>{positions.flagged.length}</strong> {i18n.t('practice.tools.flagged')}
      </span>
    </div>
    <div class="grid grid-cols-[minmax(0,1fr)_minmax(170px,31%)] gap-2.5 max-[520px]:grid-cols-[minmax(0,1fr)_minmax(0,144px)] max-[520px]:gap-[7px]">
      <div class="grid min-w-0 gap-1">
        <label for={searchId} class="text-[.8125rem] font-semibold">{i18n.t('practice.list.search')}</label>
        <div class="relative min-w-0">
          <MagnifyingGlass class="pointer-events-none absolute inset-y-0 start-2.5 my-auto size-[17px] text-muted-foreground" aria-hidden="true" />
          <input
            id={searchId}
            type="search"
            bind:value={() => query, onquerychange}
            oninput={scrollToStart}
            autocomplete="off"
            placeholder={i18n.t('practice.list.searchPlaceholder')}
            class={[FIELD, 'ps-9 pe-3 placeholder:text-muted-foreground']}
          />
        </div>
      </div>
      <div class="grid min-w-0 gap-1">
        <label for={filterId} class="text-[.8125rem] font-semibold">{i18n.t('practice.reviewPage.filterLabel')}</label>
        <div class="relative min-w-0">
          <select id={filterId} bind:value={() => filter, onfilterchange} onchange={scrollToStart} class={[FIELD, 'cursor-pointer appearance-none truncate ps-3 pe-8']}>
            {#each FILTERS as { value, label } (value)}
              <option {value}>{i18n.t(label)} ({positions[value].length})</option>
            {/each}
          </select>
          <CaretDown class="pointer-events-none absolute inset-y-0 end-2.5 my-auto size-[17px] text-muted-foreground" aria-hidden="true" />
        </div>
      </div>
    </div>
    <p role="status" class="text-[.8125rem] text-muted-foreground tabular-nums">
      {i18n.t('practice.list.shown', { shown: shown.length, total: questions.length })}
    </p>
  </div>

  <div bind:this={scroll} class="min-h-0 flex-1 overflow-y-auto overscroll-contain min-[521px]:[scrollbar-gutter:stable_both-edges]">
    {#if shown.length === 0}
      <div class="grid justify-items-center gap-1.5 px-3.5 py-7 text-center">
        <span class="mb-0.5 grid size-[38px] place-items-center rounded-lg border border-border-subtle bg-surface text-muted-foreground">
          <MagnifyingGlass class="size-4" aria-hidden="true" />
        </span>
        <strong class="text-sm">{i18n.t('practice.list.empty')}</strong>
      </div>
    {:else}
      <ol aria-label={i18n.t('practice.list.title')} class="mx-auto grid w-full max-w-3xl gap-1.5 px-6 pt-0.5 pb-3.5 max-[520px]:px-3.5">
        {#each shown as position (position)}
          {@const question = questions[position]}
          <QuestionListItem
            n={position + 1}
            text={textOf(question.questionId)}
            answered={question.selected.length > 0}
            flagged={question.flagged}
            showFlag={true}
            current={false}
            onpick={() => onopen(position)}
          />
        {/each}
      </ol>
    {/if}
  </div>

  <footer class="shrink-0 border-t border-border-subtle bg-rail">
    <div class="mx-auto flex w-full max-w-3xl items-center justify-between gap-1.5 px-6 pt-[9px] pb-3 max-[520px]:px-3.5 max-[520px]:pt-[7px] max-[520px]:pb-2">
      <div class="flex items-center gap-1.5">
        <Button variant="secondary" class="group relative px-0" aria-label={i18n.t('practice.tools.back')} disabled={busy} onclick={onback}>
          <CaretLeft class="size-5" aria-hidden="true" />
          <IconTip text={i18n.t('practice.tools.back')} side="top" />
        </Button>
        <Button variant="secondary" class="group relative px-0" aria-label={i18n.t('practice.exit')} disabled={busy} onclick={onexit}>
          <DoorOpen class="size-5" aria-hidden="true" />
          <IconTip text={i18n.t('practice.exit')} side="top" />
        </Button>
      </div>
      <div class="flex items-center gap-1.5">
        <Button variant="secondary" class="whitespace-nowrap max-[520px]:gap-1.5 max-[520px]:px-[9px] max-[520px]:text-sm" disabled={busy || filtered.length === 0} onclick={() => onreviewall(filter, filtered)}>
          <FilterIcon class="size-4 max-[520px]:hidden" aria-hidden="true" />
          {i18n.t('practice.reviewPage.reviewAll')}
          <span class="rounded-sm bg-muted px-[5px] py-px text-xs text-muted-foreground tabular-nums">{filtered.length}</span>
        </Button>
        <Button class="whitespace-nowrap max-[520px]:px-[9px] max-[520px]:text-sm" disabled={busy} onclick={onsubmit}>
          <PaperPlaneTilt class="size-4 max-[520px]:hidden" aria-hidden="true" />
          {i18n.t('practice.submit')}
        </Button>
      </div>
    </div>
  </footer>
</section>

<style>
  @media (prefers-reduced-motion: no-preference) {
    .review-page {
      animation: review-in 175ms ease-out both;
    }
  }

  @keyframes review-in {
    from { opacity: .75; transform: translateY(4px); }
  }
</style>
