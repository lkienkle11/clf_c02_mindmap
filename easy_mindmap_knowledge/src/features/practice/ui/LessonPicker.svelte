<script lang="ts">
  import { tick } from 'svelte';
  import IconBookOpenText from '~icons/ph/book-open-text';
  import IconCaretDown from '~icons/ph/caret-down';
  import IconCheck from '~icons/ph/check';
  import IconMagnifyingGlass from '~icons/ph/magnifying-glass';
  import IconX from '~icons/ph/x';
  import { getI18n } from '@/i18n/i18n.svelte';
  import { cn } from '@/ui/cn';
  import IconTip from '@/ui/IconTip.svelte';
  import { filterLessons, matchRange } from './lesson-picker';

  interface Props {
    lessons: readonly { id: string; title: string }[];
    current: number;
    onchoose: (index: number) => void;
  }

  let { lessons, current, onchoose }: Props = $props();

  const i18n = getI18n();
  const uid = $props.id();
  const panelId = `${uid}-panel`;
  const listId = `${uid}-list`;
  const optionId = (index: number) => `${uid}-option-${index}`;

  let open = $state(false);
  let query = $state('');
  let activeIndex = $state(0);
  // Writable derived syncs with parent updates (scroll-spy/topic switch) while updating immediately on choose.
  let selected = $derived.by(() => {
    void lessons;
    return current;
  });

  let containerEl = $state<HTMLDivElement>();
  let triggerEl = $state<HTMLButtonElement>();
  let searchEl = $state<HTMLInputElement>();
  let listEl = $state<HTMLDivElement>();

  const indexed = $derived(lessons.map((lesson, index) => ({ id: lesson.id, title: lesson.title, index })));
  const filtered = $derived(filterLessons(indexed, query));
  const activeOption = $derived(filtered[activeIndex]);
  const activeOptionId = $derived(open && activeOption ? optionId(activeOption.index) : undefined);
  const displayIndex = $derived(lessons[selected] ? selected : 0);
  const currentLesson = $derived(lessons[displayIndex]);
  const currentLabel = $derived(currentLesson ? `${displayIndex + 1}. ${currentLesson.title}` : '');

  function scrollActiveIntoView(): void {
    if (!activeOptionId || !listEl) return;
    const row = document.getElementById(activeOptionId);
    row?.scrollIntoView?.({ block: 'nearest' });
  }

  async function openPicker(): Promise<void> {
    if (open || lessons.length === 0) return;
    open = true;
    query = '';
    const matchPos = indexed.findIndex((item) => item.index === displayIndex);
    activeIndex = matchPos >= 0 ? matchPos : 0;
    await tick();
    searchEl?.focus({ preventScroll: true });
    scrollActiveIntoView();
  }

  function close(restoreFocus: boolean): void {
    if (!open) return;
    open = false;
    if (restoreFocus) triggerEl?.focus({ preventScroll: true });
  }

  function choose(index: number): void {
    selected = index;
    close(true);
    onchoose(index);
  }

  function clearSearch(): void {
    query = '';
    const matchPos = indexed.findIndex((item) => item.index === displayIndex);
    activeIndex = matchPos >= 0 ? matchPos : 0;
    searchEl?.focus({ preventScroll: true });
  }

  function onSearchInput(e: Event): void {
    const value = (e.currentTarget as HTMLInputElement).value;
    query = value;
    const next = filterLessons(indexed, value);
    activeIndex = next.length > 0 ? 0 : -1;
  }

  function onTriggerKeydown(e: KeyboardEvent): void {
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      void openPicker();
    }
  }

  function onContainerKeydown(e: KeyboardEvent): void {
    if (open && e.key === 'Escape') {
      e.preventDefault();
      close(true);
    }
  }

  function onSearchKeydown(e: KeyboardEvent): void {
    if (e.key === 'Tab') {
      close(false);
      return;
    }
    if (filtered.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      activeIndex = Math.min(activeIndex + 1, filtered.length - 1);
      scrollActiveIntoView();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      activeIndex = Math.max(activeIndex - 1, 0);
      scrollActiveIntoView();
    } else if (e.key === 'Home') {
      e.preventDefault();
      activeIndex = 0;
      scrollActiveIntoView();
    } else if (e.key === 'End') {
      e.preventDefault();
      activeIndex = filtered.length - 1;
      scrollActiveIntoView();
    } else if (e.key === 'Enter' && activeOption) {
      e.preventDefault();
      choose(activeOption.index);
    }
  }

  function onWindowPointerDown(e: PointerEvent): void {
    if (!open) return;
    const target = e.target as Node | null;
    if (target && !containerEl?.contains(target)) {
      close(false);
    }
  }

  function onContainerFocusout(e: FocusEvent): void {
    if (!open) return;
    const next = e.relatedTarget as Node | null;
    if (next && !containerEl?.contains(next)) {
      close(false);
    }
  }
</script>

<svelte:window onpointerdown={onWindowPointerDown} />

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div bind:this={containerEl} class="relative" onkeydown={onContainerKeydown} onfocusout={onContainerFocusout}>
  <button
    bind:this={triggerEl}
    type="button"
    aria-expanded={open}
    aria-controls={open ? panelId : undefined}
    aria-haspopup="listbox"
    aria-label={currentLabel ? `${i18n.t('practice.lessonList')}, ${currentLabel}` : i18n.t('practice.lessonList')}
    onclick={() => {
      if (open) close(true);
      else void openPicker();
    }}
    onkeydown={onTriggerKeydown}
    class={cn(
      'flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-lg border border-border-subtle bg-background px-3 py-2 text-start text-sm font-medium text-surface-foreground transition-colors',
      'hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
      open && 'border-primary bg-row-selected',
    )}
  >
    <IconBookOpenText class="size-4.5 shrink-0 text-primary" aria-hidden="true" />
    <span class="min-w-0 flex-1 truncate">
      {currentLabel}
    </span>
    <IconCaretDown
      class={cn(
        'size-4 shrink-0 text-muted-foreground transition-transform duration-150 motion-reduce:transition-none',
        open && 'rotate-180',
      )}
      aria-hidden="true"
    />
  </button>

  {#if open}
    <div
      id={panelId}
      class="picker-panel absolute inset-x-0 top-full z-20 mt-1.5 rounded-xl border border-border-subtle bg-surface p-1.5 text-surface-foreground shadow-lg"
    >
      <div class="relative mb-1.5 flex items-center">
        <IconMagnifyingGlass
          class="pointer-events-none absolute left-2.5 size-4 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          bind:this={searchEl}
          type="text"
          role="combobox"
          value={query}
          aria-label={i18n.t('practice.lessonSearch')}
          aria-controls={listId}
          aria-expanded={open}
          aria-autocomplete="list"
          aria-activedescendant={activeOptionId}
          autocomplete="off"
          placeholder={i18n.t('practice.lessonSearch')}
          oninput={onSearchInput}
          onkeydown={onSearchKeydown}
          class="min-h-10 w-full rounded-lg border border-border-subtle bg-background py-1.5 pr-9 pl-8 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-2 focus:-outline-offset-2 focus:outline-ring"
        />
        {#if query.length > 0}
          <button
            type="button"
            tabindex="-1"
            aria-label={i18n.t('practice.lessonSearchClear')}
            onmousedown={(e) => e.preventDefault()}
            onclick={clearSearch}
            class="group absolute right-1 inline-flex size-8 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            <IconX class="size-4" aria-hidden="true" />
            <IconTip text={i18n.t('practice.lessonSearchClear')} side="bottom" />
          </button>
        {/if}
      </div>

      <div
        bind:this={listEl}
        id={listId}
        role="listbox"
        aria-label={i18n.t('practice.lessonList')}
        hidden={filtered.length === 0}
        class="max-h-[min(25rem,55vh)] overflow-y-auto overscroll-contain"
      >
        {#each filtered as item, i (item.id)}
          {@const selectedOption = item.index === displayIndex}
          {@const active = i === activeIndex}
          {@const range = matchRange(item.title, query)}
          <!-- svelte-ignore a11y_click_events_have_key_events -->
          <div
            id={optionId(item.index)}
            role="option"
            tabindex={-1}
            aria-selected={selectedOption}
            onmousedown={(e) => e.preventDefault()}
            onclick={() => choose(item.index)}
            onpointerenter={(e) => {
              if (e.pointerType === 'mouse') activeIndex = i;
            }}
            class={cn(
              'flex min-h-10 cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm leading-snug transition-colors',
              active && 'bg-row-selected ring-1 ring-inset ring-border',
              selectedOption && 'font-medium text-primary',
            )}
          >
            <span class="w-6 shrink-0 text-xs tabular-nums text-muted-foreground">{item.index + 1}.</span>
            <span class="min-w-0 flex-1 break-words">
              {#if range}
                {@const [start, end] = range}
                {item.title.slice(0, start)}<mark
                  class="rounded-xs bg-leaf-review-soft font-bold text-leaf-review-ink"
                  >{item.title.slice(start, end)}</mark
                >{item.title.slice(end)}
              {:else}
                {item.title}
              {/if}
            </span>
            {#if selectedOption}
              <IconCheck class="size-4 shrink-0 text-primary" aria-hidden="true" />
            {/if}
          </div>
        {/each}
      </div>

      {#if filtered.length === 0}
        <p role="status" class="px-2.5 py-3 text-sm text-muted-foreground">{i18n.t('practice.lessonNone')}</p>
      {/if}
    </div>
  {/if}
</div>

<style>
  .picker-panel {
    animation: picker-in 150ms cubic-bezier(0.22, 1, 0.36, 1) both;
  }

  @keyframes picker-in {
    from {
      opacity: 0;
      transform: translateY(-4px);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .picker-panel {
      animation: none;
    }
  }
</style>
