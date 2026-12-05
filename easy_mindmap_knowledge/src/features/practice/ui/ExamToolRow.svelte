<script lang="ts" module>
  export type ToolMode = 'answer' | 'highlight' | 'draw';
  export type DrawTool = 'pen' | 'eraser';
</script>

<script lang="ts">
  import ArrowLeft from '~icons/ph/arrow-left';
  import Highlighter from '~icons/ph/highlighter';
  import Pen from '~icons/ph/pen';
  import Eraser from '~icons/ph/eraser';
  import Flag from '~icons/ph/flag';
  import Trash from '~icons/ph/trash';
  import IconTip from '@/ui/IconTip.svelte';
  import { getI18n } from '@/i18n/i18n.svelte';

  interface Props {
    mode: ToolMode;
    drawTool: DrawTool;
    flagged: boolean;
    onmode: (mode: ToolMode) => void;
    ondrawtool: (tool: DrawTool) => void;
    onflag: () => void;
    onclearhighlights: () => void;
    onclearstrokes: () => void;
  }
  let { mode, drawTool, flagged, onmode, ondrawtool, onflag, onclearhighlights, onclearstrokes }: Props = $props();
  const i18n = getI18n();
  const button = 'group relative inline-flex min-h-9 min-w-9 items-center justify-center gap-[5px] rounded-md px-2 text-[.8125rem] font-semibold hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary';
</script>

<div data-testid="exam-tool-row" class="sticky top-0 z-10 flex h-12 items-center gap-2.5 bg-reading">
  <div class="flex shrink-0 items-center gap-0.5 rounded-lg border border-border-subtle bg-surface p-0.5">
    {#if mode !== 'answer'}
      <button type="button" class={[button, 'text-primary']} aria-label={i18n.t('practice.tools.back')} onclick={() => onmode('answer')}>
        <ArrowLeft class="size-[17px]" aria-hidden="true" /><IconTip text={i18n.t('practice.tools.back')} />
      </button>
      <span class="mx-px h-7 w-px bg-border-subtle" aria-hidden="true"></span>
    {/if}
    {#if mode === 'answer' || mode === 'highlight'}
      <button type="button" class={[button, mode === 'highlight' && 'bg-leaf-review-soft text-leaf-review-ink']} aria-label={i18n.t('practice.tools.highlight')} aria-pressed={mode === 'highlight'} onclick={() => onmode(mode === 'highlight' ? 'answer' : 'highlight')}>
        <Highlighter class="size-[17px]" aria-hidden="true" /><span class="hidden sm:inline">{i18n.t('practice.tools.highlight')}</span><IconTip text={i18n.t('practice.tools.highlight')} />
      </button>
    {/if}
    {#if mode === 'answer'}
      <button type="button" class={button} aria-label={i18n.t('practice.tools.draw')} aria-pressed="false" onclick={() => onmode('draw')}>
        <Pen class="size-[17px]" aria-hidden="true" /><span class="hidden sm:inline">{i18n.t('practice.tools.draw')}</span><IconTip text={i18n.t('practice.tools.draw')} />
      </button>
      <button type="button" class={[button, flagged && 'bg-leaf-review-soft text-leaf-review-ink']} aria-label={i18n.t(flagged ? 'practice.tools.flagged' : 'practice.tools.flag')} aria-pressed={flagged} onclick={onflag}>
        <Flag class="size-[17px]" aria-hidden="true" /><span class="hidden sm:inline">{i18n.t(flagged ? 'practice.tools.flagged' : 'practice.tools.flag')}</span><IconTip text={i18n.t(flagged ? 'practice.tools.flagged' : 'practice.tools.flag')} />
      </button>
    {:else if mode === 'highlight'}
      <button type="button" class={button} aria-label={i18n.t('practice.tools.eraser')} onclick={onclearhighlights}>
        <Eraser class="size-[17px]" aria-hidden="true" /><span class="hidden sm:inline">{i18n.t('practice.tools.eraser')}</span><IconTip text={i18n.t('practice.tools.eraser')} />
      </button>
    {:else}
      <button type="button" class={[button, drawTool === 'pen' && 'bg-row-selected text-primary']} aria-label={i18n.t('practice.tools.pen')} aria-pressed={drawTool === 'pen'} onclick={() => ondrawtool('pen')}>
        <Pen class="size-[17px]" aria-hidden="true" /><span class="hidden sm:inline">{i18n.t('practice.tools.pen')}</span><IconTip text={i18n.t('practice.tools.pen')} />
      </button>
      <button type="button" class={[button, drawTool === 'eraser' && 'bg-row-selected text-primary']} aria-label={i18n.t('practice.tools.eraser')} aria-pressed={drawTool === 'eraser'} onclick={() => ondrawtool('eraser')}>
        <Eraser class="size-[17px]" aria-hidden="true" /><span class="hidden sm:inline">{i18n.t('practice.tools.eraser')}</span><IconTip text={i18n.t('practice.tools.eraser')} />
      </button>
      <button type="button" class={button} aria-label={i18n.t('practice.tools.clearAll')} onclick={onclearstrokes}>
        <Trash class="size-[17px]" aria-hidden="true" /><span class="hidden sm:inline">{i18n.t('practice.tools.clearAll')}</span><IconTip text={i18n.t('practice.tools.clearAll')} />
      </button>
    {/if}
  </div>
  {#if mode !== 'answer'}
    <p class="min-w-0 truncate text-xs text-muted-foreground">{i18n.t(mode === 'highlight' ? 'practice.tools.hintHighlight' : 'practice.tools.hintDraw')}</p>
  {/if}
</div>
