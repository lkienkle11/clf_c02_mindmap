<script lang="ts">
  import { getI18n } from '@/i18n/i18n.svelte';
  import type { Question } from '@/content/types';
  import type { PracticeSession, SessionQuestion } from '../session.svelte';
  import { badgeKey, optionState, type OptionState } from '@/features/practice/logic/option-state';
  import { cn } from '@/ui/cn';
  import { toasts } from '@/ui/toast.svelte';
  import type { HighlightRange } from '@/persistence/records';
  import { mergeRanges, removeRangeAt } from '@/features/practice/logic/highlight-ranges';
  import type { ToolMode } from './ExamToolRow.svelte';
  import HighlightText from './HighlightText.svelte';

  interface Props {
    session: PracticeSession;
    item: SessionQuestion;
    question: Question;
    onannounce: (text: string) => void;
    toolMode?: ToolMode;
    onhighlight?: (ranges: HighlightRange[]) => void;
  }

  let { session, item, question, onannounce, toolMode = 'answer', onhighlight }: Props = $props();

  const i18n = getI18n();
  const textOf = (key: string): string => question.options.find((o) => o.key === key)?.text ?? key;
  let group = $state<HTMLElement>();
  const hintId = $derived(`hint-${item.position}`);

  /** Selection changes are saved immediately; on failure the session rolled back, so resync the DOM to it. */
  async function choose(keys: string[]): Promise<boolean> {
    if (locked) return false;
    try {
      await session.select(item.position, keys);
      return true;
    } catch {
      const now = session.questions[item.position]?.selected ?? [];
      for (const input of group?.querySelectorAll<HTMLInputElement>('input') ?? []) input.checked = now.includes(input.value);
      toasts.show('practice.selectFailed', 'error');
      return false;
    }
  }

  function toggle(key: string, input: HTMLInputElement): void {
    if (locked) return;
    const rest = item.selected.filter((k) => k !== key);
    if (input.checked && rest.length >= question.correct.length) {
      input.checked = false;
      toasts.show('practice.pickLimit', 'warning', { count: question.correct.length });
      return;
    }
    void choose(input.checked ? [...rest, key] : rest);
  }

  /** Radios do not fire `change` when already checked, so clicking the selected one clears it. */
  async function clearRadio(input: HTMLInputElement): Promise<void> {
    const { position } = item;
    input.checked = false;
    if (!(await choose([]))) return;
    if (session.questions[position]?.selected.includes(input.value)) {
      input.checked = true;
      return;
    }
    onannounce(i18n.t('practice.cleared'));
  }
  async function clickRadio(key: string, e: MouseEvent & { currentTarget: HTMLInputElement }): Promise<void> {
    if (locked || !item.selected.includes(key)) return;
    await clearRadio(e.currentTarget);
  }
  /**
   * Chromium fires no click for Space on a checked radio, and Enter never toggles a radio, so both keys clear the
   * selected option here; preventDefault stops the page scrolling (Space) or a form submit (Enter).
   */
  async function clearOnKey(key: string, e: KeyboardEvent & { currentTarget: HTMLInputElement }): Promise<void> {
    if (locked || (e.key !== ' ' && e.key !== 'Enter') || !item.selected.includes(key)) return;
    e.preventDefault();
    await clearRadio(e.currentTarget);
  }

  /** Draw mode locks answering: no click or key on an option changes the selection. */
  const locked = $derived(toolMode === 'draw');
  const highlighting = $derived(toolMode === 'highlight');
  /** Set when a pointerup inside an option ended a text selection, so the click that follows does not toggle it. */
  let selectionClick = false;

  function addHighlight(range: HighlightRange): void {
    onhighlight?.(mergeRanges([...item.highlights, range]));
  }
  function removeHighlight(part: string, offset: number): void {
    onhighlight?.(removeRangeAt(item.highlights, part, offset));
  }
  /** A new press starts a new gesture: a drag released over another option left no click to clear the flag. */
  function resetSelectionClick(): void {
    selectionClick = false;
  }
  /** Runs in the capture phase, before HighlightText reads and clears the selection. */
  function notePointerUp(): void {
    const selection = window.getSelection();
    selectionClick = highlighting && !!selection && !selection.isCollapsed && selection.toString().length > 0;
  }
  /**
   * In highlight mode a click on an option's text is part of a highlight gesture (the first click of a double-click
   * has no selection yet), so it never answers; the radio, the checkbox and the rest of the card still do.
   */
  function guardClick(e: MouseEvent): void {
    const onText = highlighting && e.target instanceof Element && e.target.closest('[data-highlight-text]') !== null;
    if (locked || selectionClick || onText) e.preventDefault();
    selectionClick = false;
  }

  const row = 'flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-border-subtle bg-surface p-3 hover:bg-muted has-[:checked]:border-primary has-[:checked]:bg-muted';
  /** Revealed marks are important so they win over the checked-state colours in `row`. */
  /** The subtle locked look and drawing cursor of the mockup's draw mode. */
  const lockedRow = 'cursor-crosshair hover:bg-surface';
  const stateRow: Record<OptionState, string> = {
    right: 'border-leaf-done! bg-leaf-done-soft!',
    missed: 'border-leaf-done! bg-leaf-done-soft!',
    wrong: 'border-danger!',
    none: '',
  };

  /** Nothing is marked during the attempt; a revealed question marks each option from the catalog answer. */
  function stateOf(key: string): OptionState {
    return item.revealed ? optionState(question.correct, item.selected, key) : 'none';
  }
  function badge(state: Exclude<OptionState, 'none'>): string {
    return badgeKey(state).map((k) => i18n.t(k)).join(' · ');
  }
</script>

<fieldset class="flex flex-col gap-3" aria-describedby={item.multi ? hintId : undefined} data-locked={locked || undefined}>
  <legend lang="en" tabindex="-1" class="mb-3 text-lg font-medium focus:outline-none focus-visible:outline-2 focus-visible:outline-ring"><HighlightText text={question.text} part="stem" ranges={item.highlights} active={highlighting} onadd={addHighlight} onremove={removeHighlight} /></legend>
  {#if item.multi}
    <p id={hintId} class="font-medium text-muted-foreground">{i18n.t('practice.chooseMany', { count: question.correct.length })}</p>
  {/if}
  <div bind:this={group} class="flex flex-col gap-2" onpointerdowncapture={resetSelectionClick} onkeydowncapture={resetSelectionClick}>
    {#each item.optionOrder as key (key)}
      {@const state = stateOf(key)}
      {@const eliminated = item.eliminated.includes(key)}
      {@const note = state === 'none' ? undefined : question.optionNotes?.[key]}
      <label class={cn(row, eliminated && 'line-through opacity-60', locked && lockedRow, stateRow[state])} onpointerupcapture={notePointerUp} onclickcapture={guardClick}>
        {#if item.multi}
          <input class="mt-0.5 size-5" type="checkbox" name={`q-${item.position}`} value={key} disabled={eliminated} checked={item.selected.includes(key)} onchange={(e) => toggle(key, e.currentTarget)} />
        {:else}
          <input class="mt-0.5 size-5" type="radio" name={`q-${item.position}`} value={key} disabled={eliminated} checked={item.selected.includes(key)} onclick={(e) => clickRadio(key, e)} onkeydown={(e) => clearOnKey(key, e)} onchange={() => choose([key])} />
        {/if}
        <span class="flex flex-col gap-1" lang="en">
          <span lang="en"><HighlightText text={textOf(key)} part={key} ranges={item.highlights} active={highlighting} onadd={addHighlight} onremove={removeHighlight} /></span>
          {#if eliminated}<span class="sr-only" lang={i18n.locale}>{i18n.t('practice.help.eliminatedLabel')}</span>{/if}
          {#if state !== 'none'}
            <span class={cn('w-fit rounded px-2 py-0.5 text-xs font-semibold', state === 'wrong' ? 'text-danger' : 'text-leaf-done-ink')}>
              <span aria-hidden="true">{state === 'wrong' ? '✗' : '✓'}</span> <span lang={i18n.locale}>{badge(state)}</span>
            </span>
          {/if}
          {#if note}<span class="text-sm text-muted-foreground">{note}</span>{/if}
        </span>
      </label>
    {/each}
  </div>
  {#if item.revealed}
    <div class="flex flex-col gap-1">
      <h3 class="text-sm text-muted-foreground">{i18n.t('practice.result.explanation')}</h3>
      {#if question.explanation}
        <p lang="en">{question.explanation}</p>
      {:else}
        <p class="text-muted-foreground">{i18n.t('practice.help.noExplanation')}</p>
      {/if}
    </div>
  {/if}
</fieldset>
