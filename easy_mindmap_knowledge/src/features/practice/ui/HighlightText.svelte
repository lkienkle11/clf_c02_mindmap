<script lang="ts">
  import type { HighlightRange } from '@/persistence/records';
  import { splitByRanges } from '@/features/practice/logic/highlight-ranges';

  interface Props {
    text: string;
    part: string;
    ranges: HighlightRange[];
    active: boolean;
    onadd: (range: HighlightRange) => void;
    onremove: (part: string, offset: number) => void;
  }

  let { text, part, ranges, active, onadd, onremove }: Props = $props();

  let root = $state<HTMLElement>();
  const segments = $derived(splitByRanges(text, ranges, part));
  /** A drag that just painted a range must not also remove the mark the following click lands on. */
  let justAdded = false;

  /** Character offset of a DOM position inside `root`: the summed length of the text nodes before it. */
  function offsetOf(el: HTMLElement, node: Node, offset: number): number {
    if (node.nodeType !== Node.TEXT_NODE) {
      const before = document.createRange();
      before.selectNodeContents(el);
      before.setEnd(node, offset);
      return before.toString().length;
    }
    let sum = 0;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n && n !== node; n = walker.nextNode()) sum += n.textContent?.length ?? 0;
    return sum + offset;
  }

  /**
   * Listens on the window: a drag that starts in this text may end past the end of a line or over the empty part
   * of an option card, where no handler on the text runs. The text holding the selection's start paints it (or,
   * when the start lies outside every highlightable text, the one holding its end), clipped to this text.
   */
  function onpointerup(): void {
    justAdded = false;
    if (!active || !root) return;
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return;
    const range = selection.getRangeAt(0);
    const startsHere = root.contains(range.startContainer);
    const startsInOther = !startsHere && ownerOf(range.startContainer) !== null;
    if (!startsHere && (startsInOther || !root.contains(range.endContainer))) return;
    const start = startsHere ? offsetOf(root, range.startContainer, range.startOffset) : 0;
    const end = root.contains(range.endContainer) ? offsetOf(root, range.endContainer, range.endOffset) : text.length;
    selection.removeAllRanges();
    if (start >= end) return;
    justAdded = true;
    onadd({ part, start, end });
  }

  /** The highlightable text a DOM node sits in, if any. */
  function ownerOf(node: Node): Element | null {
    const el = node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement;
    return el?.closest('[data-highlight-text]') ?? null;
  }

  function removeMark(start: number): void {
    if (!active) return;
    if (justAdded) {
      justAdded = false;
      return;
    }
    onremove(part, start);
  }
</script>

<!-- Highlighting is pointer-only by design (spec builder-check answer 4). -->
<svelte:window {onpointerup} />

<span bind:this={root} data-highlight-text class={[active && 'cursor-text select-text']}>
  {#each segments as segment (segment.start)}
    {#if segment.marked}
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
      <mark class={['rounded-sm bg-highlight text-highlight-foreground', active && 'cursor-pointer']} data-start={segment.start} onclick={() => removeMark(segment.start)}>{segment.text}</mark>
    {:else}{segment.text}{/if}
  {/each}
</span>
