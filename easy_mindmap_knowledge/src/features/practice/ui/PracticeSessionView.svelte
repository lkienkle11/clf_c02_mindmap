<script lang="ts">
  import { tick } from 'svelte';
  import type { Component, Snippet } from 'svelte';
  import IconArrowCounterClockwise from '~icons/ph/arrow-counter-clockwise';
  import IconBookOpenText from '~icons/ph/book-open-text';
  import IconCaretLeft from '~icons/ph/caret-left';
  import IconCaretRight from '~icons/ph/caret-right';
  import IconDoorOpen from '~icons/ph/door-open';
  import IconDotsThreeOutline from '~icons/ph/dots-three-outline';
  import IconEraser from '~icons/ph/eraser';
  import IconEye from '~icons/ph/eye';
  import IconListChecks from '~icons/ph/list-checks';
  import IconPaperPlaneTilt from '~icons/ph/paper-plane-tilt';
  import IconTrophy from '~icons/ph/trophy';
  import type { AppState } from '@/app/app-state.svelte';
  import type { Services } from '@/app/composition';
  import { isCapstoneExamTopic } from '@/content/capstone-exams';
  import { getI18n } from '@/i18n/i18n.svelte';
  // TEMP-HIDE-REPORT: import { ReportButton } from '@/features/report';
  import { AttemptMissingError } from '@/persistence';
  import Button from '@/ui/Button.svelte';
  import IconTip from '@/ui/IconTip.svelte';
  import MenuButton from '@/ui/MenuButton.svelte';
  import type { MenuButtonItem } from '@/ui/MenuButton.svelte';
  import Modal from '@/ui/Modal.svelte';
  import { toasts } from '@/ui/toast.svelte';
  import type { PracticeSession } from '../session.svelte';
  import { revealCheck, eliminateCheck } from '../logic/help';
  import { optionsMenuItems } from '../logic/options-menu';
  import type { MenuItemId } from '../logic/options-menu';
  import KnowledgeOverlay from './KnowledgeOverlay.svelte';
  import QuestionPanel from './QuestionPanel.svelte';
  import QuestionStrip from './QuestionStrip.svelte';
  import SessionTimer from './SessionTimer.svelte';
  import { formatClock } from './time';

  interface Props {
    services: Services;
    appState: AppState;
    session: PracticeSession;
    /** Exam mode has no knowledge review at all, so the menu item is not offered (not just disabled). */
    hideKnowledge?: boolean;
    /** Knowledge-dialog scroll positions for the run this view belongs to. A review passes one map to all its batches. */
    scrollMemory?: Map<string, number>;
    /** A short line beside the title in the top band (the daily review's batch line). */
    subtitle?: Snippet;
  }

  let { services, appState, session, hideKnowledge = false, scrollMemory = new Map<string, number>(), subtitle }: Props = $props();

  type Mode = 'practice' | 'review' | 'checkpoint' | 'capstone';

  /** Mode identity on the top band: icon and accent colour (per the approved mockup). */
  const MODE_LOOK: Record<Mode, { icon: Component<{ class?: string }>; accent: string }> = {
    practice: { icon: IconBookOpenText, accent: 'text-mode-practice' },
    review: { icon: IconArrowCounterClockwise, accent: 'text-mode-review' },
    checkpoint: { icon: IconListChecks, accent: 'text-mode-checkpoint' },
    capstone: { icon: IconTrophy, accent: 'text-mode-capstone' },
  };

  const MENU_ICONS: Record<MenuItemId, Component<{ class?: string }>> = {
    knowledge: IconBookOpenText,
    reveal: IconEye,
    eliminate: IconEraser,
  };

  /** The bottom bar's icon buttons (previous, next, exit): the options trigger's look. */
  const ICON_BUTTON = [
    'group relative inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border-subtle bg-surface text-surface-foreground transition-colors',
    'hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
    'disabled:cursor-not-allowed disabled:text-muted-foreground disabled:hover:bg-surface',
  ];

  const i18n = getI18n();
  const questionsById = $derived(new Map(services.catalog.questions.map((q) => [q.id, q])));
  const total = $derived(session.questions.length);
  const current = $derived(session.questions[session.index]);
  const question = $derived(current ? questionsById.get(current.questionId) : undefined);
  const revealRefusal = $derived(current ? revealCheck(session.helpMode, current, session.questions) : 'off');
  const eliminateRefusal = $derived(current && question ? eliminateCheck(session.helpMode, current, session.questions, current.optionOrder.filter((key) => !question.correct.includes(key)).length) : 'off');
  const unanswered = $derived(session.questions.filter((q) => q.selected.length === 0).length);
  const isReview = $derived(session.kind === 'review');
  // The Capstone exam is a timed practice attempt on a Capstone exam topic (a checkpoint always has a group).
  const mode = $derived<Mode>(
    isReview ? 'review' : session.kind === 'checkpoint' ? 'checkpoint' : isCapstoneExamTopic(session.topicId) ? 'capstone' : 'practice',
  );
  const modeLook = $derived(MODE_LOOK[mode]);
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
  // A topic practice names its mode before the topic title; every other mode's title already says it.
  const kindLabel = $derived(mode === 'practice' && session.topicId !== null ? i18n.t('nav.practice') : null);
  // A review mixes topics, so "Review knowledge" follows the question on screen.
  const knowledgeTopicId = $derived(isReview ? (question?.topicId ?? null) : session.topicId);
  const menuItems = $derived<MenuButtonItem[]>(
    optionsMenuItems({
      hideKnowledge,
      allowReview: session.allowReview,
      isReview,
      knowledgeTopicId,
      helpMode: current && question ? session.helpMode : 'off',
      revealRefusal,
      eliminateRefusal,
      helpLeft: session.helpLeft,
    }).map((item) => ({
      id: item.id,
      label: i18n.t(item.labelKey, item.labelParams),
      meta: item.uses,
      icon: MENU_ICONS[item.id],
      disabledReason: item.disabledReasonKey === null ? null : i18n.t(item.disabledReasonKey),
    })),
  );
  const answeredFraction = $derived(total === 0 ? 0 : (total - unanswered) / total);
  const timeLeft = $derived(session.remainingMs === null ? null : formatClock(session.remainingMs));

  let submitOpen = $state(false);
  let exitOpen = $state(false);
  let busy = $state(false);
  let announcement = $state('');
  let panel = $state<HTMLElement>();

  /**
   * The view fills the window below the app header: its own height is the window's minus its top, so the top band
   * and the bottom bar stay put and only the middle band scrolls. Re-measured when the window resizes.
   */
  function fillWindowBelow(node: HTMLElement) {
    const measure = () => node.style.setProperty('--band-top', `${node.getBoundingClientRect().top + window.scrollY}px`);
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }

  /** Navigate, tell screen readers which question this is, open it at the top, and move focus to its legend. */
  async function go(index: number): Promise<void> {
    session.goTo(index);
    announcement = i18n.t('practice.questionAnnounce', { current: session.index + 1, total });
    await tick();
    // The middle band (the panel's parent) is the scroll container; without this the next question opens scrolled.
    if (panel?.parentElement) panel.parentElement.scrollTop = 0;
    panel?.querySelector<HTMLElement>('legend')?.focus();
  }

  async function useHelp(kind: 'reveal' | 'eliminate'): Promise<void> {
    if (!current) return;
    try {
      if (kind === 'reveal') {
        await session.reveal(current.position);
        announcement = i18n.t('practice.help.announceRevealed');
      } else {
        await session.eliminate(current.position);
        announcement = i18n.t('practice.help.announceEliminated');
      }
    } catch {
      toasts.show('practice.selectFailed', 'error');
    }
  }

  function onmenuselect(id: string): void {
    if (id === 'knowledge') session.openKnowledge();
    else if (id === 'reveal' || id === 'eliminate') void useHelp(id);
  }

  async function submit(): Promise<void> {
    if (busy) return;
    busy = true;
    submitOpen = false;
    try {
      await session.submit('manual');
      toasts.show('toast.attemptSubmitted');
    } catch (e) {
      // A follow-up failure after a committed submit still shows the result; only report a real failure.
      if (session.submitted) toasts.show('toast.attemptSubmitted');
      else toasts.show(e instanceof AttemptMissingError ? 'practice.attemptMissing' : 'practice.submitFailed', 'error');
    } finally {
      busy = false;
    }
  }

  async function exit(): Promise<void> {
    if (busy) return;
    busy = true;
    try {
      await session.exit();
      exitOpen = false;
      // Refresh first: otherwise the stale in-progress row would flash the resume prompt on the tree.
      await appState.refresh().catch(() => {});
      appState.open({ view: 'tree' });
    } catch (e) {
      exitOpen = false;
      toasts.show(e instanceof AttemptMissingError ? 'practice.exitPartial' : 'practice.exitFailed', 'error');
    } finally {
      busy = false;
    }
  }
</script>

<div {@attach fillWindowBelow} class="flex h-[calc(100dvh-var(--band-top,0px))] min-h-0 flex-col bg-reading">
  <header
    data-testid="session-top-band"
    data-mode={mode}
    class="flex min-h-[70px] shrink-0 items-center gap-5 border-b border-header-inset bg-header px-8 py-2.5 text-header-foreground"
  >
    <div class="flex min-w-0 flex-1 items-center gap-2.5">
      <span aria-hidden="true" class={['grid size-9 shrink-0 place-items-center rounded-[9px] bg-header-inset', modeLook.accent]}>
        <modeLook.icon class="size-[22px]" />
      </span>
      <div class="flex min-w-0 flex-wrap items-baseline gap-x-[9px] gap-y-0.5">
        {#if kindLabel}
          <span class={['text-[.8125rem] font-semibold whitespace-nowrap', modeLook.accent]}>
            {kindLabel}<span aria-hidden="true" class="ms-[9px] inline-block size-[3px] rounded-full bg-current align-[.19em]"></span>
          </span>
        {/if}
        <h1 class="text-lg leading-[1.3] font-bold tracking-[-.022em]">{title}</h1>
        {#if subtitle}
          <span class="text-[.8125rem] whitespace-nowrap text-header-muted tabular-nums">{@render subtitle()}</span>
        {/if}
      </div>
    </div>
    <SessionTimer {services} {session} onerror={(what) => toasts.show(what === 'submit' ? 'practice.timeoutSubmitFailed' : 'practice.tickFailed', 'error')} />
  </header>

  <p class="sr-only" role="status" aria-live="polite" data-testid="question-announcement">{announcement}</p>

  <!-- The middle band is the only part that scrolls; the bands above and below never move within an attempt. -->
  <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain">
    <!-- The screenshot target is the question wrapper (`panel`): a plain block that grows with its content, so the image is not cut. -->
    <div bind:this={panel} class="mx-auto w-full max-w-3xl px-6 pt-10 pb-9">
      {#if current && question}
        {#key current.position}
          <QuestionPanel {session} item={current} {question} onannounce={async (text) => {
            announcement = '';
            await tick();
            announcement = text;
          }} />
        {/key}
      {/if}
    </div>
  </div>

  <footer class="relative shrink-0 border-t border-border-subtle bg-rail">
    <span
      aria-hidden="true"
      class="pointer-events-none absolute inset-x-0 -top-px h-0.5 origin-left bg-primary transition-transform duration-200 motion-reduce:transition-none"
      style:transform={`scaleX(${answeredFraction})`}
    ></span>
    <div class="px-8">
      <QuestionStrip questions={session.questions} index={session.index} ongo={go} />
    </div>
    <div data-testid="session-bottom-bar" class="border-t border-border-subtle">
      <div class="mx-auto flex h-16 w-full max-w-3xl items-center justify-between gap-2 px-6">
        <div class="flex items-center gap-[5px]">
          <button type="button" class={ICON_BUTTON} aria-label={i18n.t('practice.previous')} disabled={session.index === 0} onclick={() => go(session.index - 1)}>
            <IconCaretLeft class="size-5" aria-hidden="true" />
            <IconTip text={i18n.t('practice.previous')} side="top" />
          </button>
          <span class="w-[9ch] shrink-0 text-center text-[.9375rem] whitespace-nowrap tabular-nums">{i18n.t('practice.progress', { current: session.index + 1, total })}</span>
          <button type="button" class={ICON_BUTTON} aria-label={i18n.t('practice.next')} disabled={session.index >= total - 1} onclick={() => go(session.index + 1)}>
            <IconCaretRight class="size-5" aria-hidden="true" />
            <IconTip text={i18n.t('practice.next')} side="top" />
          </button>
        </div>
        <div class="flex items-center gap-2">
          {#if menuItems.length > 0}
            <MenuButton label={i18n.t('practice.options')} items={menuItems} onselect={onmenuselect}>
              {#snippet trigger()}
                <IconDotsThreeOutline class="size-5" aria-hidden="true" />
              {/snippet}
            </MenuButton>
          {/if}
          <!-- TEMP-HIDE-REPORT: {#if current}
            <ReportButton
              {services}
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
          <button type="button" class={ICON_BUTTON} aria-label={i18n.t('practice.exit')} disabled={busy} onclick={() => (exitOpen = true)}>
            <IconDoorOpen class="size-5" aria-hidden="true" />
            <IconTip text={i18n.t('practice.exit')} side="top" />
          </button>
          <Button disabled={busy} onclick={() => (submitOpen = true)}>
            <IconPaperPlaneTilt class="size-4" aria-hidden="true" />{i18n.t('practice.submit')}
          </Button>
        </div>
      </div>
    </div>
  </footer>
</div>

<KnowledgeOverlay {services} topicId={knowledgeTopicId} open={session.knowledgeOpen} {timeLeft} warning={session.remainingMs !== null && session.remainingMs <= 300_000} {scrollMemory} onclose={() => session.closeKnowledge()} onreportchange={(open) => (open ? session.beginReport() : session.endReport())} />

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
