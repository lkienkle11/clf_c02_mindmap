<script lang="ts">
  import type { AppState } from '@/app/app-state.svelte';
  import type { Services } from '@/app/composition';
  import { getI18n } from '@/i18n/i18n.svelte';
  import { PracticeResult, PracticeSessionView } from '@/features/practice';
  import Button from '@/ui/Button.svelte';
  import { toasts } from '@/ui/toast.svelte';

  interface Props {
    services: Services;
    appState: AppState;
  }

  let { services, appState }: Props = $props();

  const i18n = getI18n();
  const run = $derived(appState.reviewRun);
  const session = $derived(run?.session);
  let busy = $state(false);
  // One run, one memory: a topic reopened in a later batch of this run starts where the learner left it.
  const scrollMemory = new Map<string, number>();

  // No run to show (e.g. the route was opened directly): go home.
  $effect(() => {
    if (!appState.reviewRun) appState.open({ view: 'tree' });
  });
  // Leaving the screen ends the run; nothing keeps a stale one around.
  $effect(() => {
    if (appState.view !== 'review') appState.reviewRun = null;
  });
  $effect(() => () => {
    appState.reviewRun = null;
  });

  async function next(): Promise<void> {
    if (!run || busy) return;
    busy = true;
    try {
      await run.nextBatch();
    } catch {
      toasts.show('review.nextFailed', 'error');
    } finally {
      busy = false;
    }
  }

  async function stop(): Promise<void> {
    if (!run || busy) return;
    busy = true;
    try {
      await run.stop();
      // Refresh first so the badge and button reflect the batches already finished.
      await appState.refresh().catch(() => {});
      appState.open({ view: 'tree' });
    } catch {
      toasts.show('review.stopFailed', 'error');
    } finally {
      busy = false;
    }
  }
</script>

{#if run && session}
  {#snippet batchLine()}{i18n.t('review.batchProgress', { current: run.batchIndex + 1, total: run.batchCount })}{/snippet}
  <!-- On the result the batch line stays above it; on the question screen it sits in the top band beside the title. -->
  {#if session.submitted}
    <div class="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 px-6 pt-6 text-sm text-muted-foreground">
      <p class="tabular-nums">{@render batchLine()}</p>
      <p class="tabular-nums">{i18n.t('review.answeredSoFar', { count: run.answeredSoFar })}</p>
    </div>
  {/if}
  {#key session.attemptId}
    {#if session.submitted && session.result}
      <PracticeResult {services} mode="review" attemptId={session.attemptId} result={session.result} onback={() => appState.open({ view: 'tree' })}>
        {#snippet actions()}
          {#if run.finished || run.remainingAfterCurrent === 0}
            <Button onclick={() => appState.open({ view: 'tree' })}>{i18n.t('practice.result.backToMap')}</Button>
          {:else}
            <Button disabled={busy} onclick={next}>{i18n.t('review.nextBatch', { count: run.remainingAfterCurrent })}</Button>
            <Button variant="secondary" disabled={busy} onclick={stop}>{i18n.t('review.stopHere')}</Button>
          {/if}
        {/snippet}
      </PracticeResult>
    {:else}
      <PracticeSessionView {services} {appState} {session} {scrollMemory} subtitle={batchLine} />
    {/if}
  {/key}
{/if}
