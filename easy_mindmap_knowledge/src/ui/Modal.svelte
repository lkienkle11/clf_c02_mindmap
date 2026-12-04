<script module lang="ts">
  /** Open modals, oldest first; only the last one reacts to the keyboard. */
  const openStack: symbol[] = [];
</script>

<script lang="ts">
  import type { Snippet } from 'svelte';
  import { tick } from 'svelte';
  import IconX from '~icons/ph/x-bold';
  import { getI18n } from '@/i18n/i18n.svelte';
  import IconTip from './IconTip.svelte';
  import { lockScroll } from './scroll-lock';

  interface Props {
    open: boolean;
    title: string;
    onclose: () => void;
    closeOnBackdrop?: boolean;
    showClose?: boolean;
    closeDisabled?: boolean;
    /** 'body' makes the scrolling body a focusable region named by the title and focuses it on open (long reading dialogs). */
    initialFocus?: 'first' | 'body';
    /** Scrolling content element while open; undefined while closed. */
    body?: HTMLElement;
    /** Extra `data-*` attributes for the backdrop and the dialog, e.g. a marker that screenshots skip. */
    attrs?: Record<`data-${string}`, string>;
    children?: Snippet;
    /** Pinned below the scrolling content, so long modals keep their actions in view. */
    footer?: Snippet;
    /** Rendered in the title row, immediately left of the close button, vertically centred with the title. */
    headerExtra?: Snippet;
    /** Pinned between the title row and the scrolling body; does not scroll. */
    subheader?: Snippet;
  }

  let {
    open,
    title,
    onclose,
    closeOnBackdrop = false,
    showClose = true,
    closeDisabled = false,
    initialFocus = 'first',
    body = $bindable(),
    attrs,
    children,
    footer,
    headerExtra,
    subheader,
  }: Props = $props();

  const i18n = getI18n();
  const uid = $props.id();
  const titleId = `modal-title-${uid}`;
  let dialog = $state<HTMLDivElement>();
  let opener: HTMLElement | null = null;
  const self = Symbol('modal');

  const trackBody = (node: HTMLElement) => {
    body = node;
    return () => {
      body = undefined;
    };
  };

  const FOCUSABLE_SELECTORS = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
  ];
  const FOCUSABLE = FOCUSABLE_SELECTORS.join(', ');
  const INITIAL_FOCUSABLE = FOCUSABLE_SELECTORS.map((s) => `${s}:not([data-modal-close])`).join(', ');

  $effect(() => {
    if (!open) return;
    openStack.push(self);
    const unlock = lockScroll();
    opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    tick().then(() => {
      if (initialFocus === 'body' && body) {
        body.focus({ preventScroll: true });
        return;
      }
      const first = dialog?.querySelector<HTMLElement>(INITIAL_FOCUSABLE) ?? dialog?.querySelector<HTMLElement>(FOCUSABLE);
      (first ?? dialog)?.focus();
    });
    return () => {
      unlock();
      const at = openStack.indexOf(self);
      if (at >= 0) openStack.splice(at, 1);
      opener?.focus();
      opener = null;
    };
  });

  // Listens on the window, not the dialog, so Escape and the Tab trap survive focus falling to body.
  function onWindowKeydown(e: KeyboardEvent) {
    if (!open || openStack.at(-1) !== self) return;
    if (e.key === 'Escape') {
      if (e.defaultPrevented) return;
      onclose();
      return;
    }
    if (e.key !== 'Tab' || !dialog) return;
    const items = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)];
    if (items.length === 0) {
      e.preventDefault();
      dialog.focus();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === dialog)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    } else if (!dialog.contains(active)) {
      e.preventDefault();
      first.focus();
    }
  }
</script>

<svelte:window onkeydown={onWindowKeydown} />

{#if open}
  <div
    {...attrs}
    data-testid="modal-backdrop"
    class="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4"
    role="presentation"
    onclick={(e) => {
      if (closeOnBackdrop && e.target === e.currentTarget) onclose();
    }}
  >
    <div
      {...attrs}
      bind:this={dialog}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabindex="-1"
      class="flex max-h-full w-full max-w-lg flex-col overflow-hidden rounded-xl bg-surface p-6 text-surface-foreground shadow-xl focus:outline-none"
    >
      <div class="mb-4 flex shrink-0 items-center gap-2">
        <h2 id={titleId} class="min-w-0 flex-1 text-xl font-semibold">{title}</h2>
        {@render headerExtra?.()}
        {#if showClose}
          <button
            type="button"
            data-modal-close
            aria-label={i18n.t('common.close')}
            disabled={closeDisabled}
            onclick={onclose}
            class="group relative -my-2 -mr-2 inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50"
          >
            <IconX class="size-5" aria-hidden="true" />
            <IconTip text={i18n.t('common.close')} />
          </button>
        {/if}
      </div>
      {#if subheader}
        <div class="shrink-0">{@render subheader()}</div>
      {/if}
      <!-- A scrollable reading region must be focusable so keys scroll it (WCAG 2.1.1; axe scrollable-region-focusable). -->
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <div
        {@attach trackBody}
        role={initialFocus === 'body' ? 'region' : undefined}
        aria-labelledby={initialFocus === 'body' ? titleId : undefined}
        tabindex={initialFocus === 'body' ? 0 : undefined}
        class="min-h-0 flex-1 overflow-auto overscroll-contain rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {@render children?.()}
      </div>
      {#if footer}
        <div class="mt-4 shrink-0">{@render footer()}</div>
      {/if}
    </div>
  </div>
{/if}
