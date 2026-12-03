import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TOAST_MS, toasts } from './toast.svelte';

describe('toasts', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    toasts.clear();
    vi.useRealTimers();
  });

  it('shows a toast and removes it after TOAST_MS', () => {
    toasts.show('toast.reportSent');
    expect(toasts.items.map((t) => t.key)).toEqual(['toast.reportSent']);
    vi.advanceTimersByTime(TOAST_MS - 1);
    expect(toasts.items).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(toasts.items).toEqual([]);
  });

  it('defaults to the success kind', () => {
    toasts.show('a');
    expect(toasts.items[0].kind).toBe('success');
  });

  it('uses the supplied kind', () => {
    toasts.show('a', 'error');
    expect(toasts.items[0].kind).toBe('error');
  });

  it('dismisses one toast by id', () => {
    toasts.show('a');
    toasts.show('b');
    toasts.dismiss(toasts.items[0].id);
    expect(toasts.items.map((t) => t.key)).toEqual(['b']);
  });
});
