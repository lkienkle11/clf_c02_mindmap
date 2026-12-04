<script lang="ts">
  import { tick } from 'svelte';
  import IconArrowLineDown from '~icons/ph/arrow-line-down';
  import IconArrowLineUp from '~icons/ph/arrow-line-up';
  import IconTimer from '~icons/ph/timer';
  import type { Services } from '@/app/composition';
  import { getI18n } from '@/i18n/i18n.svelte';
  import { renderLessonBody } from '@/features/lesson';
  // TEMP-HIDE-REPORT: import { ReportButton } from '@/features/report';
  import Button from '@/ui/Button.svelte';
  import IconTip from '@/ui/IconTip.svelte';
  import Modal from '@/ui/Modal.svelte';
  import LessonPicker from './LessonPicker.svelte';
  import { spyLesson } from './lesson-picker';

  interface Props {
    services: Services;
    topicId: string | null;
    open: boolean;
    timeLeft: string | null;
    /** True under five minutes remaining so the dialog clock uses the warning colour. */
    warning?: boolean;
    /** Scroll position per topic id, owned by the caller for one run. This overlay only reads and writes it. */
    scrollMemory: Map<string, number>;
    onclose: () => void;
    /** True when a lesson report dialog opens, false when it closes. The caller owns any clock pause; this overlay never touches it. */
    onreportchange?: (open: boolean) => void;
  }

  let { services, topicId, open, timeLeft, warning = false, scrollMemory, onclose, onreportchange }: Props = $props();

  const i18n = getI18n();
  /** The Modal's scrolling body while the dialog is mounted; undefined while it is closed. */
  let scrollArea = $state<HTMLElement>();
  const lessons = $derived(
    topicId === null ? [] : [...services.catalog.lessonsOf(topicId)].sort((a, b) => a.order - b.order),
  );
  const pickerLessons = $derived(lessons.map((lesson) => ({ id: lesson.id, title: lesson.title[i18n.locale] })));
  let currentLesson = $state(0);
  const jumpTolerance = 2;
  let jump: { index: number; top: number } | undefined;
  let jumpTimer: ReturnType<typeof setTimeout> | undefined;

  const body =
    'space-y-3 leading-relaxed [&_h1]:text-xl [&_h1]:font-semibold [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:font-semibold [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6';

  const articleNodes: (HTMLElement | undefined)[] = [];
  const trackArticle = (index: number) => (node: HTMLElement) => {
    articleNodes[index] = node;
    return () => {
      if (articleNodes[index] === node) articleNodes[index] = undefined;
    };
  };

  // One un-clipped content block per lesson article (title + body): a plain block that grows with its content,
  // never the scrolling modal body, so the screenshot is not cut. The report button and dialog sit outside it.
  const contents: Record<string, HTMLElement | undefined> = {};
  const content = (id: string) => (node: HTMLElement) => {
    contents[id] = node;
    return () => delete contents[id];
  };

  /** Read-only: links become plain text, nothing is marked read and no progress changes. */
  function plain(markdown: string): string {
    const doc = new DOMParser().parseFromString(renderLessonBody(markdown), 'text/html');
    for (const a of doc.querySelectorAll('a')) a.replaceWith(...a.childNodes);
    return doc.body.innerHTML;
  }

  function cancelJump(): void {
    jump = undefined;
    clearTimeout(jumpTimer);
    jumpTimer = undefined;
  }

  function lessonTops(): number[] {
    if (!scrollArea) return [];
    const base = articleNodes[0] && articleNodes[0].offsetParent !== scrollArea ? scrollArea.offsetTop : 0;
    return lessons.map((_, i) => {
      const node = articleNodes[i];
      return node ? node.offsetTop - base : 0;
    });
  }

  function updateSpy(): void {
    if (!scrollArea || lessons.length === 0) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollArea;
    if (jump) {
      const target = Math.min(jump.top, Math.max(0, scrollHeight - clientHeight));
      if (Math.abs(scrollTop - target) <= jumpTolerance) {
        clearTimeout(jumpTimer);
        jumpTimer = undefined;
        // Keep the chosen label through any final scroll events at the landing position.
        currentLesson = jump.index;
        return;
      }
      if (jumpTimer !== undefined) return;
      jump = undefined;
    }
    const tops = lessonTops();
    currentLesson = tops.some((t) => t > 0) ? spyLesson(tops, scrollTop + jumpTolerance, clientHeight) : 0;
  }

  // Runs while the body still exists: the Modal unmounts it only after this overlay's `open` turns false.
  function close(): void {
    cancelJump();
    if (topicId !== null && scrollArea) scrollMemory.set(topicId, scrollArea.scrollTop);
    onclose();
  }

  // Once the dialog is open, put the learner back where they stopped for this topic, never past the content's end.
  $effect(() => {
    const el = scrollArea;
    if (!open || !el || topicId === null) {
      cancelJump();
      currentLesson = 0;
      return;
    }
    const saved = scrollMemory.get(topicId) ?? 0;
    void tick().then(() => {
      el.scrollTop = Math.max(0, Math.min(saved, el.scrollHeight - el.clientHeight));
      updateSpy();
    });
  });

  $effect(() => {
    const el = scrollArea;
    if (!el) return;
    el.addEventListener('scroll', updateSpy, { passive: true });
    return () => {
      el.removeEventListener('scroll', updateSpy);
      cancelJump();
    };
  });

  function jumpToLesson(index: number): void {
    currentLesson = index;
    if (!scrollArea) return;
    cancelJump();
    const top = Math.max(0, lessonTops()[index] ?? 0);
    jump = { index, top };
    jumpTimer = setTimeout(() => {
      cancelJump();
      updateSpy();
    }, 1_500);
    const reduceMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
    if (typeof scrollArea.scrollTo === 'function') {
      scrollArea.scrollTo({ top, behavior: reduceMotion ? 'auto' : 'smooth' });
    } else {
      scrollArea.scrollTop = top;
    }
    updateSpy();
  }

  function scrollBody(to: 'top' | 'bottom'): void {
    if (!scrollArea) return;
    cancelJump();
    const reduceMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
    scrollArea.scrollTo({ top: to === 'top' ? 0 : scrollArea.scrollHeight, behavior: reduceMotion ? 'auto' : 'smooth' });
  }
</script>

{#snippet pickerSubheader()}
  <div class="mb-4 border-b border-border-subtle pb-3">
    <LessonPicker lessons={pickerLessons} current={currentLesson} onchoose={jumpToLesson} />
  </div>
{/snippet}

<Modal
  bind:body={scrollArea}
  initialFocus="body"
  {open}
  title={i18n.t('practice.reviewKnowledge')}
  subheader={lessons.length > 0 ? pickerSubheader : undefined}
  onclose={close}
  closeOnBackdrop
>
  {#snippet headerExtra()}
    {#if timeLeft !== null}
      <span
        role="timer"
        aria-live="off"
        class={[
          'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xl font-semibold tabular-nums transition-colors duration-200 motion-reduce:transition-none',
          warning && 'text-clock-warning',
        ]}
      >
        <IconTimer class="size-5 shrink-0" aria-hidden="true" />
        <span class="sr-only">{i18n.t('practice.timerLabel')}: </span>{timeLeft}
      </span>
    {/if}
  {/snippet}
  {#each lessons as lesson, index (lesson.id)}
    <article {@attach trackArticle(index)} class="mb-6">
      <div {@attach content(lesson.id)}>
        <h3 class="mb-2 text-lg font-semibold">{lesson.title[i18n.locale]}</h3>
        <!-- eslint-disable-next-line svelte/no-at-html-tags -- bundled, trusted content; raw HTML is escaped by renderLessonBody -->
        <div class={body}>{@html plain(lesson.body[i18n.locale])}</div>
      </div>
      <div class="mt-3 flex justify-end">
        <!-- TEMP-HIDE-REPORT: <ReportButton
          {services}
          context={{ type: 'lesson', lessonId: lesson.id, sourceScreen: 'knowledge' }}
          captureTarget={() => contents[lesson.id] ?? null}
          onopenchange={onreportchange}
        /> -->
      </div>
    </article>
  {:else}
    <p>{i18n.t('practice.reviewEmpty')}</p>
  {/each}
  {#snippet footer()}
    <div class="flex justify-end gap-2">
      <Button variant="ghost" class="group relative" aria-label={i18n.t('practice.scrollTop')} onclick={() => scrollBody('top')}>
        <IconArrowLineUp class="size-5" aria-hidden="true" />
        <IconTip text={i18n.t('practice.scrollTop')} side="top" />
      </Button>
      <Button variant="ghost" class="group relative" aria-label={i18n.t('practice.scrollBottom')} onclick={() => scrollBody('bottom')}>
        <IconArrowLineDown class="size-5" aria-hidden="true" />
        <IconTip text={i18n.t('practice.scrollBottom')} side="top" />
      </Button>
    </div>
  {/snippet}
</Modal>
