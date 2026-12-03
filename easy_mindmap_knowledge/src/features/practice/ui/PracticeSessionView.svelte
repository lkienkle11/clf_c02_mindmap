<script lang="ts">
  import { tick } from 'svelte';
  import type { AppState } from '@/app/app-state.svelte';
  import type { Services } from '@/app/composition';
  import { getI18n } from '@/i18n/i18n.svelte';
  // TEMP-HIDE-REPORT: import { ReportButton } from '@/features/report';
  import { AttemptMissingError } from '@/persistence';
  import Button from '@/ui/Button.svelte';
  import Modal from '@/ui/Modal.svelte';
  import type { PracticeSession } from '../session.svelte';
  import { HELP_USES, revealCheck, eliminateCheck } from '../logic/help';
  import KnowledgeOverlay from './KnowledgeOverlay.svelte';
  import QuestionNav from './QuestionNav.svelte';
  import QuestionPanel from './QuestionPanel.svelte';
  import SessionTimer from './SessionTimer.svelte';
  import { formatClock } from './time';
  import { toasts } from '@/ui/toast.svelte';

  interface Props {
    services: Services;
    appState: AppState;
    session: PracticeSession;
    /** Exam mode has no knowledge review at all, so the button is not offered (not just disabled). */
    hideKnowledge?: boolean;
    /** Knowledge-dialog scroll positions for the run this view belongs to. A review passes one map to all its batches. */
    scrollMemory?: Map<string, number>;
  }

  let { services, appState, session, hideKnowledge = false, scrollMemory = new Map<string, number>() }: Props = $props();

  const i18n = getI18n();
  const questionsById = $derived(new Map(services.catalog.questions.map((q) => [q.id, q])));
  const total = $derived(session.questions.length);
  const current = $derived(session.questions[session.index]);
  const question = $derived(current ? questionsById.get(current.questionId) : undefined);
  const revealRefusal = $derived(current ? revealCheck(session.helpMode, current, session.questions) : 'off');
  const eliminateRefusal = $derived(current && question ? eliminateCheck(session.helpMode, current, session.questions, current.optionOrder.filter((key) => !question.correct.includes(key)).length) : 'off');
  const unanswered = $derived(session.questions.filter((q) => q.selected.length === 0).length);
  const isReview = $derived(session.kind === 'review');
  // A checkpoint exam has no topic; it is named by its group. The Capstone exam is titled by the Capstone topic.
  const title = $derived(
    isReview
      ? i18n.t('nav.review')
      : session.kind === 'checkpoint' && session.groupIndex !== null
        ? i18n.t('exam.setup.checkpointTitle', { n: session.groupIndex })
        : session.topicId === null
          ? i18n.t('nav.practice')
          : services.catalog.topic(session.topicId).title[i18n.locale],
  );
  // A review mixes topics, so "Review knowledge" follows the question on screen.
  const knowledgeTopicId = $derived(isReview ? (question?.topicId ?? null) : session.topicId);
  const canReviewKnowledge = $derived(session.allowReview && (!isReview || knowledgeTopicId !== null));
  const reviewReason = $derived(session.allowReview ? i18n.t('review.noLesson') : i18n.t('practice.reviewDisabled'));
  const timeLeft = $derived(session.remainingMs === null ? null : formatClock(session.remainingMs));

  let submitOpen = $state(false);
  let exitOpen = $state(false);
  let busy = $state(false);
  let alert = $state<string | null>(null);
  let announcement = $state('');
  let panel = $state<HTMLElement>();

  /** Navigate, tell screen readers which question this is, and move focus to its legend. */
  async function go(index: number): Promise<void> {
    session.goTo(index);
    announcement = i18n.t('practice.questionAnnounce', { current: session.index + 1, total });
    await tick();
    panel?.querySelector<HTMLElement>('legend')?.focus();
  }

  async function useHelp(kind: 'reveal' | 'eliminate'): Promise<void> {
    if (!current) return;
    alert = null;
    try {
      if (kind === 'reveal') {
        await session.reveal(current.position);
        announcement = i18n.t('practice.help.announceRevealed');
      } else {
        await session.eliminate(current.position);
        announcement = i18n.t('practice.help.announceEliminated');
      }
    } catch {
      alert = i18n.t('practice.selectFailed');
    }
  }

  async function submit(): Promise<void> {
    if (busy) return;
    busy = true;
    submitOpen = false;
    alert = null;
    try {
      await session.submit('manual');
      toasts.show('toast.attemptSubmitted');
    } catch (e) {
      // A follow-up failure after a committed submit still shows the result; only report a real failure.
      if (session.submitted) toasts.show('toast.attemptSubmitted');
      else {
        alert = i18n.t(e instanceof AttemptMissingError ? 'practice.attemptMissing' : 'practice.submitFailed');
      }
    } finally {
      busy = false;
    }
  }

  async function exit(): Promise<void> {
    if (busy) return;
    busy = true;
    alert = null;
    try {
      await session.exit();
      exitOpen = false;
      // Refresh first: otherwise the stale in-progress row would flash the resume prompt on the tree.
      await appState.refresh().catch(() => {});
      appState.open({ view: 'tree' });
    } catch (e) {
      exitOpen = false;
      alert = i18n.t(e instanceof AttemptMissingError ? 'practice.exitPartial' : 'practice.exitFailed');
    } finally {
      busy = false;
    }
  }
</script>

<div class="mx-auto flex max-w-3xl flex-col gap-5 p-6">
  <header class="flex flex-wrap items-center justify-between gap-3">
    <h1 class="text-xl font-semibold">{title}</h1>
    <p class="text-lg tabular-nums">{i18n.t('practice.progress', { current: session.index + 1, total })}</p>
    <SessionTimer {services} {session} onerror={(what) => (alert = i18n.t(what === 'submit' ? 'practice.timeoutSubmitFailed' : 'practice.tickFailed'))} />
  </header>

  {#if alert}
    <p role="alert" class="rounded-lg border border-danger p-3 text-danger">{alert}</p>
  {/if}

  <p class="sr-only" role="status" aria-live="polite" data-testid="question-announcement">{announcement}</p>

  <div bind:this={panel}>
    {#if current && question}
      {#key current.position}
        <QuestionPanel {session} item={current} {question} onfailed={() => (alert = i18n.t('practice.selectFailed'))} />
      {/key}
    {/if}
  </div>

  <div class="flex flex-wrap justify-between gap-3">
    <Button variant="secondary" disabled={session.index === 0} onclick={() => go(session.index - 1)}>{i18n.t('practice.previous')}</Button>
    <Button variant="secondary" disabled={session.index >= total - 1} onclick={() => go(session.index + 1)}>{i18n.t('practice.next')}</Button>
  </div>

  <QuestionNav questions={session.questions} index={session.index} ongo={go} />

  <div class="flex flex-wrap items-start gap-3 border-t border-border-subtle pt-4">
    {#if !hideKnowledge}
      <div class="flex flex-col gap-1">
        <Button variant="secondary" disabled={!canReviewKnowledge} aria-describedby={canReviewKnowledge ? undefined : 'review-reason'} onclick={() => session.openKnowledge()}>
          {i18n.t('practice.reviewKnowledge')}
        </Button>
        {#if !canReviewKnowledge}
          <p id="review-reason" class="text-sm text-muted-foreground">{reviewReason}</p>
        {/if}
      </div>
    {/if}
    <Button disabled={busy} onclick={() => (submitOpen = true)}>{i18n.t('practice.submit')}</Button>
    {#if session.helpMode !== 'off' && current && question}
      <div class="ml-auto flex flex-wrap items-start gap-3">
        <div class="flex flex-col gap-1">
          <Button variant="secondary" disabled={revealRefusal !== null} aria-describedby={revealRefusal === 'noneLeft' ? 'reveal-reason' : undefined} onclick={() => useHelp('reveal')}>
            {session.helpMode === 'reveal' ? i18n.t('practice.help.reveal') : i18n.t('practice.help.revealPower', { left: session.helpLeft.reveal, max: HELP_USES })}
          </Button>
          {#if revealRefusal === 'noneLeft'}<p id="reveal-reason" class="text-sm text-muted-foreground">{i18n.t('practice.help.noneLeft')}</p>{/if}
        </div>
        {#if session.helpMode === 'powers'}
          <div class="flex flex-col gap-1">
            <Button variant="secondary" disabled={eliminateRefusal !== null} aria-describedby={eliminateRefusal === 'revealed' || eliminateRefusal === 'noneLeft' || eliminateRefusal === 'noWrong' ? 'eliminate-reason' : undefined} onclick={() => useHelp('eliminate')}>
              {i18n.t('practice.help.eliminate', { left: session.helpLeft.eliminate, max: HELP_USES })}
            </Button>
            {#if eliminateRefusal === 'revealed'}<p id="eliminate-reason" class="text-sm text-muted-foreground">{i18n.t('practice.help.blockedRevealed')}</p>
            {:else if eliminateRefusal === 'noneLeft'}<p id="eliminate-reason" class="text-sm text-muted-foreground">{i18n.t('practice.help.noneLeft')}</p>
            {:else if eliminateRefusal === 'noWrong'}<p id="eliminate-reason" class="text-sm text-muted-foreground">{i18n.t('practice.help.noWrong')}</p>{/if}
          </div>
        {/if}
      </div>
    {/if}
    <!-- The screenshot target is the question wrapper (`panel`): a plain block that grows with its content, never a scrolling container, so the image is not cut. -->
    <!-- TEMP-HIDE-REPORT: {#if current}
      <ReportButton
        {services}
        class="ml-auto"
        context={{
          type: 'question',
          questionId: current.questionId,
          sourceScreen: session.kind,
          attempt: { attemptId: session.attemptId, position: current.position, optionOrder: [...current.optionOrder], selected: [...current.selected], isCorrect: null },
        }}
        captureTarget={() => panel ?? null}
        onopenchange={(open) => (open ? session.beginReport() : session.endReport())}
      />
    {/if} -->
    <Button variant="ghost" disabled={busy} onclick={() => (exitOpen = true)}>{i18n.t('practice.exit')}</Button>
  </div>
</div>

<KnowledgeOverlay {services} topicId={knowledgeTopicId} open={session.knowledgeOpen} {timeLeft} showClockNotice={!isReview} {scrollMemory} onclose={() => session.closeKnowledge()} onreportchange={(open) => (open ? session.beginReport() : session.endReport())} />

<Modal open={submitOpen} title={i18n.t('practice.submitTitle')} onclose={() => (submitOpen = false)}>
  <p class="mb-5">
    {unanswered > 0 ? i18n.t('practice.submitUnanswered', { count: unanswered }) : i18n.t('practice.submitAllAnswered')}
  </p>
  <div class="flex justify-end gap-3">
    <Button variant="secondary" onclick={() => (submitOpen = false)}>{i18n.t('common.cancel')}</Button>
    <Button onclick={submit}>{i18n.t('practice.submit')}</Button>
  </div>
</Modal>

<Modal open={exitOpen} title={i18n.t(isReview ? 'review.exitTitle' : 'practice.exitTitle')} onclose={() => (exitOpen = false)}>
  <p class="mb-5">{i18n.t(isReview ? 'review.exitBody' : 'practice.exitBody')}</p>
  <div class="flex justify-end gap-3">
    <Button variant="secondary" onclick={() => (exitOpen = false)}>{i18n.t('common.cancel')}</Button>
    <Button class="bg-danger text-danger-foreground hover:bg-danger/90" disabled={busy} onclick={exit}>{i18n.t('practice.exitConfirm')}</Button>
  </div>
</Modal>
