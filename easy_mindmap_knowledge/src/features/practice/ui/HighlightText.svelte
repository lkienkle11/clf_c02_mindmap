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

  function onpointerup(): void {
    justAdded = false;
    if (!active || !root) return;
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return;
    const range = selection.getRangeAt(0);
    if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) return;
    const start = offsetOf(root, range.startContainer, range.startOffset);
    const end = offsetOf(root, range.endContainer, range.endOffset);
    selection.removeAllRanges();
    if (start >= end) return;
    justAdded = true;
    onadd({ part, start, end });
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
<!-- svelte-ignore a11y_no_static_element_interactions -->
<span bind:this={root} {onpointerup} class={[active && 'cursor-text select-text']}>
  {#each segments as segment (segment.start)}
    {#if segment.marked}
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
      <mark class={['rounded-sm bg-highlight text-highlight-foreground', active && 'cursor-pointer']} data-start={segment.start} onclick={() => removeMark(segment.start)}>{segment.text}</mark>
    {:else}{segment.text}{/if}
  {/each}
</span>
