<script lang="ts">
  import { getI18n } from '@/i18n/i18n.svelte';
  import Modal from '@/ui/Modal.svelte';
  import IconMagnifyingGlass from '~icons/ph/magnifying-glass';
  import { searchQuestions } from '../logic/question-search';
  import type { SessionQuestion } from '../session.svelte';
  import QuestionListItem from './QuestionListItem.svelte';

  interface Props {
    open: boolean;
    questions: readonly SessionQuestion[];
    textOf: (questionId: string) => string;
    /** Position of the question on screen; it is marked and scrolled into view. */
    index: number;
    showFlags: boolean;
    onpick: (index: number) => void;
    onclose: () => void;
  }

  let { open, questions, textOf, index, showFlags, onpick, onclose }: Props = $props();
  const i18n = getI18n();
  const uid = $props.id();
  const searchId = `question-list-search-${uid}`;
  let query = $state('');

  // Number matches first, then text matches, each in attempt order (see searchQuestions).
  let shown = $derived.by(() => {
    const byPosition = new Map(questions.map((question) => [question.position, question]));
    const positions = searchQuestions(
      questions.map((question) => ({ position: question.position, text: textOf(question.questionId) })),
      query,
    );
    return positions.flatMap((position) => {
      const question = byPosition.get(position);
      return question ? [question] : [];
    });
  });

  // Modal renders its content only while open, so this runs on every open with an empty query.
  function revealCurrent(list: HTMLElement) {
    list.querySelector<HTMLElement>('[aria-current]')?.scrollIntoView?.({ block: 'center' });
  }

  // The query starts empty each time the list opens, as in the mockup.
  function close() {
    query = '';
    onclose();
  }

  function pick(position: number) {
    onpick(position);
    close();
  }
</script>

{#snippet search()}
  <div class="grid gap-1 pb-3">
    <label for={searchId} class="text-[.8125rem] font-semibold">{i18n.t('practice.list.search')}</label>
    <div class="relative min-w-0">
      <IconMagnifyingGlass
        class="pointer-events-none absolute inset-y-0 start-2.5 my-auto size-[17px] text-muted-foreground"
        aria-hidden="true"
      />
      <input
        id={searchId}
        type="search"
        bind:value={query}
        autocomplete="off"
        placeholder={i18n.t('practice.list.searchPlaceholder')}
        class="min-h-11 w-full rounded-lg border border-border bg-surface ps-9 pe-3 text-sm placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring"
      />
    </div>
  </div>
{/snippet}

{#snippet count()}
  <p role="status" class="border-t border-border-subtle pt-3 text-[.8125rem] text-muted-foreground tabular-nums">
    {i18n.t('practice.list.shown', { shown: shown.length, total: questions.length })}
  </p>
{/snippet}

<Modal {open} title={i18n.t('practice.list.title')} onclose={close} closeOnBackdrop subheader={search} footer={count}>
  {#if shown.length === 0}
    <p class="py-6 text-center text-sm text-muted-foreground">{i18n.t('practice.list.empty')}</p>
  {:else}
    <ol class="grid gap-1.5" {@attach revealCurrent}>
      {#each shown as question (question.position)}
        <QuestionListItem
          n={question.position + 1}
          text={textOf(question.questionId)}
          answered={question.selected.length > 0}
          flagged={question.flagged}
          showFlag={showFlags}
          current={question.position === index}
          onpick={() => pick(question.position)}
        />
      {/each}
    </ol>
  {/if}
</Modal>
