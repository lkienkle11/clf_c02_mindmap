<script lang="ts">
  import Circle from '~icons/ph/circle';
  import Flag from '~icons/ph/flag';
  import ListChecks from '~icons/ph/list-checks';
  import { getI18n } from '@/i18n/i18n.svelte';
  import Button from '@/ui/Button.svelte';
  import type { ReviewPass } from '../logic/review-flow';

  interface Props {
    pass: ReviewPass;
    onback: () => void;
  }

  let { pass, onback }: Props = $props();
  const i18n = getI18n();
  const FILTER_KEYS = {
    all: 'practice.reviewPage.filterAll',
    unanswered: 'practice.reviewPage.filterUnanswered',
    flagged: 'practice.reviewPage.filterFlagged',
  } as const;
  const FILTER_ICONS = { all: ListChecks, unanswered: Circle, flagged: Flag, single: ListChecks };
  const FilterIcon = $derived(FILTER_ICONS[pass.filter]);
  const label = $derived(pass.filter === 'single'
    ? i18n.t('practice.reviewPage.single', { n: pass.positions[pass.at] + 1 })
    : i18n.t('practice.reviewPage.passPosition', {
      name: i18n.t(FILTER_KEYS[pass.filter]), at: pass.at + 1, count: pass.positions.length,
    }));
</script>

<div class="shrink-0 border-b border-border-subtle bg-rail">
  <div class="mx-auto flex w-full max-w-3xl items-center justify-between gap-1.5 px-6 py-1 max-[520px]:px-3.5">
    <div class="flex min-w-0 items-center gap-[7px] text-[.8125rem] font-semibold tabular-nums">
      <FilterIcon class="size-4 shrink-0 text-primary" aria-hidden="true" />
      <span>{label}</span>
    </div>
    <Button variant="secondary" class="min-h-[38px] shrink-0 px-2 text-[.8125rem]" onclick={onback}>
      <ListChecks class="size-4" aria-hidden="true" />
      {i18n.t('practice.reviewPage.backToReview')}
    </Button>
  </div>
</div>
