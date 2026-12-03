<script lang="ts">
  import { flip } from 'svelte/animate';
  import { cubicIn, cubicOut } from 'svelte/easing';
  import { fly } from 'svelte/transition';
  import { getI18n } from '@/i18n/i18n.svelte';
  import Button from '@/ui/Button.svelte';
  import type { ToastKind } from '@/ui/toast.svelte';

  export interface Notice {
    id: string;
    text: string;
    onclose: () => void;
    kind?: ToastKind;
    durationMs?: number;
  }

  interface Props {
    notices: Notice[];
  }

  let { notices }: Props = $props();

  const i18n = getI18n();
  const countdownColors: Record<ToastKind, string> = {
    info: 'bg-toast-info',
    success: 'bg-toast-success',
    warning: 'bg-toast-warning',
    error: 'bg-toast-error',
  };
  const renderState = $derived({
    notices,
    reducedMotion: globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false,
  });
  const supportsAnimation = typeof globalThis.Element?.prototype.animate === 'function';
  const motionEnabled = $derived(supportsAnimation && !renderState.reducedMotion);
</script>

<!-- One positioned stack for every app notice, so two notices never overlap each other. -->
{#if renderState.notices.length > 0}
  <div data-testid="notices" class="fixed top-4 left-1/2 z-40 flex w-full max-w-sm -translate-x-1/2 flex-col gap-2">
    {#each renderState.notices as notice (notice.id)}
      <div
        role="status"
        class="relative flex items-center gap-3 overflow-hidden rounded-lg border border-border bg-surface p-3 shadow-lg"
        in:fly|global={{ y: -12, duration: motionEnabled ? 200 : 0, easing: cubicOut }}
        out:fly|global={{ y: -8, duration: motionEnabled ? 150 : 0, easing: cubicIn }}
        animate:flip={{ duration: motionEnabled ? 200 : 0 }}
      >
        <p class="flex-1">{notice.text}</p>
        <Button
          variant="ghost"
          onclick={notice.onclose}
          onkeydown={(event) => {
            if (event.key !== 'Escape' || notice.durationMs === undefined) return;
            event.stopPropagation();
            notice.onclose();
          }}
        >{i18n.t('common.close')}</Button>
        {#if notice.durationMs !== undefined && !renderState.reducedMotion}
          <div
            aria-hidden="true"
            data-testid="notice-countdown"
            class={['absolute bottom-0 left-0 h-1 w-full animate-toast-countdown origin-left', countdownColors[notice.kind ?? 'success']]}
            style:animation-duration={`${notice.durationMs}ms`}
          ></div>
        {/if}
      </div>
    {/each}
  </div>
{/if}
