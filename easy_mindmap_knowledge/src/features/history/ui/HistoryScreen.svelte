<script lang="ts">
  import { untrack } from 'svelte';
  import IconX from '~icons/ph/x-bold';
  import type { AppState } from '@/app/app-state.svelte';
  import type { Services } from '@/app/composition';
  import { getI18n } from '@/i18n/i18n.svelte';
  import type { AttemptQuestionRow, AttemptRow } from '@/persistence';
  import Button from '@/ui/Button.svelte';
  import { missedDetails, scoreSeries, weakTopics } from '../logic/history-stats';
  import AttemptDetail from './AttemptDetail.svelte';
  import AttemptsTable from './AttemptsTable.svelte';
  import Insights from './Insights.svelte';
  import MissedQuestionsDialog from './MissedQuestionsDialog.svelte';
  import ScoreChart from './ScoreChart.svelte';

  interface Props {
    services: Services;
    appState: AppState;
  }

  let { services, appState }: Props = $props();

  const i18n = getI18n();

  let status = $state<'loading' | 'ready' | 'error'>('loading');
  /** Question rows by attempt id; grows as more attempts are shown, never reloaded for an id it holds. */
  let rowsByAttempt = $state.raw(new Map<string, AttemptQuestionRow[]>());
  let selected = $state.raw<AttemptRow | null>(null);
  let loadSeq = 0;

  /** Loads, with one bulk query, the rows of the given attempts that are not loaded yet. */
  async function load(list: AttemptRow[]): Promise<void> {
    const seq = ++loadSeq;
    const have = untrack(() => rowsByAttempt);
    const missing = list.map((a) => a.id).filter((id) => !have.has(id));
    if (missing.length === 0) {
      status = 'ready';
      return;
    }
    status = 'loading';
    try {
      const got = await services.repos.attempts.questionsOfMany(missing);
      if (seq !== loadSeq) return;
      rowsByAttempt = new Map([...have, ...got]);
      status = 'ready';
    } catch (e) {
      console.error('Could not load the history', e);
      if (seq === loadSeq) status = 'error';
    }
  }

  const filterTopic = $derived(appState.route.view === 'history' ? (appState.route.topicId ?? null) : null);
  const topicById = $derived(new Map(services.catalog.topics.map((t) => [t.id, t])));
  const questionById = $derived(new Map(services.catalog.questions.map((q) => [q.id, q])));
  let missedOpen = $state(false);
  const topicName = (id: string | null): string =>
    id === null ? i18n.t('history.mixed') : (topicById.get(id)?.title[i18n.locale] ?? id);

  const shown = $derived(
    appState.submittedAttempts.filter((a) => a.status === 'submitted' && (filterTopic === null || a.topicId === filterTopic)),
  );
  // Only the attempts on screen need their rows (most-missed and the detail dialog both read `shown`).
  $effect(() => {
    void load(shown);
  });
  const newestFirst = $derived([...shown].sort((x, y) => (y.submittedAt ?? 0) - (x.submittedAt ?? 0) || (x.id < y.id ? 1 : -1)));
  const points = $derived(scoreSeries(shown));
  const weak = $derived(filterTopic === null ? weakTopics(shown, 5) : null);
  const missed = $derived(missedDetails(shown, rowsByAttempt, (id) => questionById.get(id)?.topicId ?? null));
</script>

<section class="mx-auto flex max-w-4xl flex-col gap-6 p-4">
  <h1 class="text-2xl font-semibold">{i18n.t('history.title')}</h1>

  {#if filterTopic !== null}
    <div class="flex">
      <span class="inline-flex items-center gap-1 rounded-full bg-leaf-next-soft py-0.5 pl-3 text-leaf-next-ink">
        {i18n.t('history.filter.topic', { topic: topicName(filterTopic) })}
        <button
          type="button"
          aria-label={i18n.t('history.filter.remove', { topic: topicName(filterTopic) })}
          class="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-full hover:bg-leaf-next/20 focus-visible:outline-2 focus-visible:outline-ring"
          onclick={() => appState.open({ view: 'history' })}
        ><IconX class="size-4" aria-hidden="true" /></button>
      </span>
    </div>
  {/if}

  {#if status === 'loading'}
    <p role="status" class="text-muted-foreground">{i18n.t('common.loading')}</p>
  {:else if status === 'error'}
    <div role="alert" class="flex flex-col items-start gap-3">
      <p class="font-medium text-danger">{i18n.t('history.loadFailed')}</p>
      <Button variant="secondary" onclick={() => load(shown)}>{i18n.t('common.retry')}</Button>
    </div>
  {:else if shown.length === 0}
    <div class="flex flex-col items-start gap-3">
      <p class="text-lg font-medium">{i18n.t('history.empty')}</p>
      <p class="text-muted-foreground">{i18n.t('history.emptyHint')}</p>
      <Button onclick={() => appState.open({ view: 'tree' })}>{i18n.t('history.goToMap')}</Button>
    </div>
  {:else}
    <ScoreChart {points} />
    <AttemptsTable attempts={newestFirst} {topicName} onopen={(a) => (selected = a)} />
    <Insights {weak} missedCount={missed.length} {topicName} onopen={() => (missedOpen = true)} />
  {/if}
</section>

{#if missedOpen}
  <MissedQuestionsDialog items={missed} {services} initialTopicId={filterTopic} onclose={() => (missedOpen = false)} />
{/if}

{#if selected}
  <AttemptDetail {services} attempt={selected} rows={rowsByAttempt.get(selected.id) ?? []} onclose={() => (selected = null)} />
{/if}
