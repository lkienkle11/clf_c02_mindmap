<script module lang="ts">
  import type { Component } from 'svelte';

  export interface MenuButtonItem {
    id: string;
    label: string;
    meta?: string;
    icon?: Component<{ class?: string }>;
    disabledReason?: string | null;
  }
</script>

<script lang="ts">
  import type { Snippet } from 'svelte';
  import { tick } from 'svelte';
  import { cn } from './cn';
  import IconTip from './IconTip.svelte';

  interface Props {
    label: string;
    items: MenuButtonItem[];
    onselect: (id: string) => void;
    trigger?: Snippet;
  }

  let { label, items, onselect, trigger }: Props = $props();

  const uid = $props.id();
  const menuId = `${uid}-menu`;
  const reasonId = (index: number) => `${uid}-reason-${index}`;

  let open = $state(false);
  let activeReasonIndex = $state<number | null>(null);
  let containerEl = $state<HTMLDivElement>();
  let triggerEl = $state<HTMLButtonElement>();
  let menuEl = $state<HTMLDivElement>();

  async function openMenu(fromEnd = false): Promise<void> {
    if (items.length === 0) return;
    open = true;
    activeReasonIndex = null;
    await tick();
    const buttons = menuEl?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]');
    if (!buttons || buttons.length === 0) return;
    const enabledIndex = fromEnd
      ? items.findLastIndex((item) => !item.disabledReason)
      : items.findIndex((item) => !item.disabledReason);
    const targetIndex = enabledIndex >= 0 ? enabledIndex : fromEnd ? buttons.length - 1 : 0;
    buttons[targetIndex]?.focus({ preventScroll: true });
  }

  function closeMenu(restoreFocus = false): void {
    if (!open) return;
    open = false;
    activeReasonIndex = null;
    if (restoreFocus) triggerEl?.focus({ preventScroll: true });
  }

  function activate(item: MenuButtonItem, index: number): void {
    if (item.disabledReason) {
      activeReasonIndex = index;
      return;
    }
    closeMenu(true);
    onselect(item.id);
  }

  function onTriggerKeydown(e: KeyboardEvent): void {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      void openMenu(false);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      void openMenu(true);
    }
  }

  function onContainerKeydown(e: KeyboardEvent): void {
    if (open && e.key === 'Escape') {
      e.preventDefault();
      closeMenu(true);
    }
  }

  function onMenuKeydown(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeMenu(true);
      return;
    }
    if (e.key === 'Tab') {
      closeMenu(false);
      return;
    }
    const buttons = [...(menuEl?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])];
    if (buttons.length === 0) return;
    const currentIndex = buttons.indexOf(document.activeElement as HTMLButtonElement);
    let nextIndex = -1;
    if (e.key === 'ArrowDown') nextIndex = (currentIndex + 1) % buttons.length;
    else if (e.key === 'ArrowUp') nextIndex = currentIndex <= 0 ? buttons.length - 1 : currentIndex - 1;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = buttons.length - 1;
    if (nextIndex < 0) return;
    e.preventDefault();
    buttons[nextIndex]?.focus({ preventScroll: true });
  }

  function onWindowPointerDown(e: PointerEvent): void {
    if (!open) return;
    const target = e.target as Node | null;
    if (target && !containerEl?.contains(target)) {
      closeMenu(false);
    }
  }
</script>

<svelte:window onpointerdown={onWindowPointerDown} />

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div bind:this={containerEl} class="relative inline-block" onkeydown={onContainerKeydown}>
  <button
    bind:this={triggerEl}
    type="button"
    aria-label={label}
    aria-haspopup="menu"
    aria-expanded={open}
    aria-controls={open ? menuId : undefined}
    onclick={() => {
      if (open) closeMenu(true);
      else void openMenu(false);
    }}
    onkeydown={onTriggerKeydown}
    class={cn(
      'group relative inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg border border-border-subtle bg-surface text-surface-foreground transition-colors',
      'hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
      'aria-expanded:border-primary aria-expanded:bg-row-selected aria-expanded:text-primary',
    )}
  >
    {@render trigger?.()}
    {#if !open}
      <IconTip text={label} side="top" />
    {/if}
  </button>

  {#if open}
    <div class="menu-panel absolute right-0 bottom-full z-30 mb-2 w-68 max-w-[calc(100vw-2rem)]">
      <div
        bind:this={menuEl}
        id={menuId}
        role="menu"
        aria-label={label}
        tabindex="-1"
        onkeydown={onMenuKeydown}
        class="max-h-60 overflow-y-auto overscroll-contain rounded-xl border border-border-subtle bg-surface p-1.5 text-surface-foreground shadow-lg"
      >
        {#each items as item, index (item.id)}
          {@const disabled = Boolean(item.disabledReason)}
          <button
            type="button"
            role="menuitem"
            tabindex="-1"
            aria-disabled={disabled ? 'true' : undefined}
            aria-describedby={disabled ? reasonId(index) : undefined}
            class={cn(
              'flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-start text-sm font-medium transition-colors',
              'hover:bg-row-selected focus-visible:bg-row-selected focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
              disabled ? 'cursor-not-allowed text-muted-foreground' : 'cursor-pointer',
            )}
            onclick={() => activate(item, index)}
            onpointerenter={() => {
              if (disabled) activeReasonIndex = index;
            }}
            onpointerleave={(e) => {
              if (activeReasonIndex === index && document.activeElement !== e.currentTarget) {
                activeReasonIndex = null;
              }
            }}
            onfocus={() => {
              if (disabled) activeReasonIndex = index;
            }}
            onblur={() => {
              if (activeReasonIndex === index) activeReasonIndex = null;
            }}
          >
            {#if item.icon}
              {@const Icon = item.icon}
              <span
                aria-hidden="true"
                class={cn(
                  'grid size-4.5 shrink-0 place-items-center',
                  disabled ? 'text-muted-foreground opacity-60' : 'text-primary',
                )}
              >
                <Icon class="size-4.5" />
              </span>
            {/if}
            <span class="min-w-0 flex-1">{item.label}</span>
            {#if item.meta}
              <span class="ml-auto shrink-0 rounded bg-background px-1.5 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
                {item.meta}
              </span>
            {/if}
          </button>
        {/each}
      </div>

      {#each items as item, index (item.id)}
        {#if item.disabledReason}
          <div
            id={reasonId(index)}
            role="tooltip"
            hidden={activeReasonIndex !== index}
            class="pointer-events-none absolute right-0 bottom-full z-40 mb-1.5 w-max max-w-60 rounded-md bg-foreground px-2.5 py-1.5 text-xs font-medium text-background shadow-md"
          >
            {item.disabledReason}
          </div>
        {/if}
      {/each}
    </div>
  {/if}
</div>

<style>
  .menu-panel {
    animation: menu-in 150ms cubic-bezier(0.22, 1, 0.36, 1) both;
  }

  @keyframes menu-in {
    from {
      opacity: 0;
      transform: translateY(4px);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .menu-panel {
      animation: none;
    }
  }
</style>
