<script lang="ts">
  import { flip } from 'svelte/animate';
  import { cubicIn, cubicOut } from 'svelte/easing';
  import { SvelteMap } from 'svelte/reactivity';
  import { fly } from 'svelte/transition';
  import IconCheck from '~icons/ph/check-bold';
  import IconInfo from '~icons/ph/info';
  import IconWarning from '~icons/ph/warning';
  import IconWarningCircle from '~icons/ph/warning-circle';
  import IconX from '~icons/ph/x-bold';
  import { getI18n } from '@/i18n/i18n.svelte';
  import IconTip from '@/ui/IconTip.svelte';
  import type { ToastKind } from '@/ui/toast.svelte';

  export interface Notice {
    id: string;
    text: string;
    onclose: () => void;
    onpause?: () => void;
    onresume?: () => void;
    kind?: ToastKind;
    durationMs?: number;
  }

  interface Props {
    notices: Notice[];
  }

  let { notices }: Props = $props();

  const i18n = getI18n();
  const kinds = {
    info: { Icon: IconInfo, tile: 'bg-muted text-muted-foreground', bar: 'bg-toast-info' },
    success: { Icon: IconCheck, tile: 'bg-leaf-done-soft text-leaf-done-ink', bar: 'bg-toast-success' },
    warning: { Icon: IconWarning, tile: 'bg-leaf-review-soft text-leaf-review-ink', bar: 'bg-toast-warning' },
    error: { Icon: IconWarningCircle, tile: 'bg-muted text-danger', bar: 'bg-toast-error' },
  };
  const pauseReasons = new SvelteMap<string, { pointer: boolean; focus: boolean }>();
  const renderState = $derived({
    notices,
    reducedMotion: globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false,
  });
  const supportsAnimation = typeof globalThis.Element?.prototype.animate === 'function';
  const motionEnabled = $derived(supportsAnimation && !renderState.reducedMotion);

  function setPauseReason(notice: Notice, reason: 'pointer' | 'focus', active: boolean) {
    const previous = pauseReasons.get(notice.id);
    const next = { pointer: false, focus: false, ...previous, [reason]: active };
    if (next.pointer || next.focus) {
      pauseReasons.set(notice.id, next);
      if (!previous) notice.onpause?.();
    } else if (previous) {
      pauseReasons.delete(notice.id);
      notice.onresume?.();
    }
  }
</script>

<!-- One positioned stack for every app notice, so two notices never overlap each other. -->
{#if renderState.notices.length > 0}
  <div data-testid="notices" class="fixed top-4 left-1/2 z-40 flex w-full max-w-sm -translate-x-1/2 flex-col gap-2">
    {#each renderState.notices as notice (notice.id)}
      {@const kind = notice.kind ?? 'info'}
      {@const { Icon, tile, bar } = kinds[kind]}
      <div
        role={kind === 'error' ? 'alert' : 'status'}
        data-kind={kind}
        class="relative flex items-start gap-3 rounded-xl border border-border-subtle bg-surface p-3.5 pr-12 shadow-lg isolate hover:z-10 focus-within:z-10"
        {@attach () => () => { pauseReasons.delete(notice.id); }}
        onpointerenter={() => setPauseReason(notice, 'pointer', true)}
        onpointerleave={() => setPauseReason(notice, 'pointer', false)}
        onfocusin={() => setPauseReason(notice, 'focus', true)}
        onfocusout={(event) => {
          if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
          setPauseReason(notice, 'focus', false);
        }}
        in:fly|global={{ y: -12, duration: motionEnabled ? 180 : 0, easing: cubicOut }}
        out:fly|global={{ y: -8, duration: motionEnabled ? 120 : 0, easing: cubicIn }}
        animate:flip={{ duration: motionEnabled ? 200 : 0 }}
      >
        <span class={['grid size-7 shrink-0 place-items-center rounded-full', tile]}>
          <Icon class="size-4" aria-hidden="true" />
        </span>
        <p class="min-w-0 flex-1 wrap-anywhere pt-1 text-sm">{notice.text}</p>
        <button
          type="button"
          class="absolute top-1.5 right-1.5 size-11 group z-10 grid cursor-pointer place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          aria-label={i18n.t('common.dismissNotice')}
          onclick={notice.onclose}
          onkeydown={(event) => {
            if (event.key !== 'Escape' || notice.durationMs === undefined) return;
            event.stopPropagation();
            notice.onclose();
          }}
        >
          <IconX class="size-4" aria-hidden="true" />
          <IconTip text={i18n.t('common.close')} />
        </button>
        {#if notice.durationMs !== undefined && !renderState.reducedMotion}
          <div class="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
            <div
              aria-hidden="true"
              data-testid="notice-countdown"
              class={['absolute bottom-0 left-0 h-1 w-full origin-left motion-safe:animate-toast-countdown', bar, pauseReasons.has(notice.id) && '[animation-play-state:paused]']}
              style:animation-duration={`${notice.durationMs}ms`}
            ></div>
          </div>
        {/if}
      </div>
    {/each}
  </div>
{/if}
