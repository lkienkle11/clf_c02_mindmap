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

  const body =
    'space-y-3 leading-relaxed [&_h1]:text-xl [&_h1]:font-semibold [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:font-semibold [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6';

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

  // Runs while the body still exists: the Modal unmounts it only after this overlay's `open` turns false.
  function close(): void {
    if (topicId !== null && scrollArea) scrollMemory.set(topicId, scrollArea.scrollTop);
    onclose();
  }

  // Once the dialog is open, put the learner back where they stopped for this topic, never past the content's end.
  $effect(() => {
    const el = scrollArea;
    if (!open || !el || topicId === null) return;
    const saved = scrollMemory.get(topicId) ?? 0;
    void tick().then(() => {
      el.scrollTop = Math.max(0, Math.min(saved, el.scrollHeight - el.clientHeight));
    });
  });

  function scrollBody(to: 'top' | 'bottom'): void {
    if (!scrollArea) return;
    const reduceMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
    scrollArea.scrollTo({ top: to === 'top' ? 0 : scrollArea.scrollHeight, behavior: reduceMotion ? 'auto' : 'smooth' });
  }
</script>

<Modal bind:body={scrollArea} initialFocus="body" {open} title={i18n.t('practice.reviewKnowledge')} onclose={close} closeOnBackdrop>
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
  {#each lessons as lesson (lesson.id)}
    <article class="mb-6">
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
