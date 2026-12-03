<script lang="ts">
  import { cn } from './cn';

  /**
   * Visible label for an icon-only button: shown on hover and on keyboard focus. Put it inside a button with
   * `group relative`. Hidden from screen readers, because the button's aria-label already names it.
   */
  interface Props {
    text: string;
    /** Opens above the button (for footers) or below it (for headers). Right-aligned so it stays on screen. */
    side?: 'top' | 'bottom';
  }

  let { text, side = 'bottom' }: Props = $props();
</script>

<span
  data-tooltip
  aria-hidden="true"
  class={cn(
    'pointer-events-none absolute right-0 z-10 whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-xs font-medium text-background opacity-0 transition-opacity',
    'group-hover:opacity-100 group-focus-visible:opacity-100',
    side === 'top' ? 'bottom-full mb-1' : 'top-full mt-1',
  )}>{text}</span
>
