import { render } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { HighlightRange } from '@/persistence/records';
import HighlightText from './HighlightText.svelte';

/** The text node whose content is exactly `value`. */
function textNode(root: Element, value: string): Text {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) if (n.textContent === value) return n as Text;
  throw new Error(`no text node "${value}"`);
}

function props(over: { ranges?: HighlightRange[]; active?: boolean; text?: string } = {}) {
  return { text: over.text ?? 'abcdefgh', part: 'stem', ranges: over.ranges ?? [], active: over.active ?? true, onadd: vi.fn(), onremove: vi.fn() };
}

describe('HighlightText', () => {
  it('renders stored ranges as marks', () => {
    const { container } = render(HighlightText, props({ ranges: [{ part: 'stem', start: 1, end: 3 }, { part: 'A', start: 0, end: 2 }] }));
    const marks = container.querySelectorAll('mark');
    expect(marks).toHaveLength(1);
    expect(marks[0]).toHaveTextContent('bc');
    expect(marks[0].dataset.start).toBe('1');
    expect(marks[0].className).toContain('bg-highlight');
    expect(marks[0].className).toContain('text-highlight-foreground');
    expect(container.textContent).toBe('abcdefgh');
  });

  it('selecting text in highlight mode calls onadd with offsets', async () => {
    const p = props({ ranges: [{ part: 'stem', start: 1, end: 3 }] });
    const { container } = render(HighlightText, p);
    const tail = textNode(container, 'defgh');
    // Drag from "d" (offset 0 of the text after the mark) to after "f".
    await userEvent.setup().pointer([{ keys: '[MouseLeft>]', target: tail.parentElement!, node: tail, offset: 0 }, { node: tail, offset: 3 }, { keys: '[/MouseLeft]' }]);
    expect(p.onadd).toHaveBeenCalledExactlyOnceWith({ part: 'stem', start: 3, end: 6 });
    expect(window.getSelection()!.isCollapsed).toBe(true);
  });

  it('a drag released outside the text still paints the part inside it', async () => {
    const p = props();
    const { container } = render(HighlightText, p);
    const text = textNode(container, 'abcdefgh');
    // Release past the end of the line, over the parent element rather than the text.
    await userEvent.setup().pointer([{ keys: '[MouseLeft>]', target: text.parentElement!, node: text, offset: 2 }, { target: container, node: container, offset: container.childNodes.length }, { keys: '[/MouseLeft]', target: container }]);
    expect(p.onadd).toHaveBeenCalledExactlyOnceWith({ part: 'stem', start: 2, end: 8 });
  });

  it('clicking a mark in highlight mode removes it', async () => {
    const p = props({ ranges: [{ part: 'stem', start: 2, end: 5 }] });
    const { container } = render(HighlightText, p);
    await userEvent.setup().click(container.querySelector('mark')!);
    expect(p.onremove).toHaveBeenCalledExactlyOnceWith('stem', 2);
    expect(p.onadd).not.toHaveBeenCalled();
  });

  it('marks render but are inert when not active', async () => {
    const p = props({ ranges: [{ part: 'stem', start: 2, end: 5 }], active: false });
    const { container } = render(HighlightText, p);
    const mark = container.querySelector('mark')!;
    expect(mark).toHaveTextContent('cde');
    const user = userEvent.setup();
    await user.click(mark);
    const text = textNode(container, 'fgh');
    await user.pointer([{ keys: '[MouseLeft>]', target: text.parentElement!, node: text, offset: 0 }, { node: text, offset: 2 }, { keys: '[/MouseLeft]' }]);
    expect(p.onremove).not.toHaveBeenCalled();
    expect(p.onadd).not.toHaveBeenCalled();
  });
});
