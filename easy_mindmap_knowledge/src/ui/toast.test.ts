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

  it('shows the params with the toast', () => {
    toasts.show('practice.pickLimit', 'warning', { count: 2 });
    expect(toasts.items[0].params).toEqual({ count: 2 });
  });

  it('replaces a toast with the same key in place and restarts its timer', () => {
    toasts.show('a');
    const firstId = toasts.items[0].id;
    vi.advanceTimersByTime(1000);

    toasts.show('a');
    expect(toasts.items).toHaveLength(1);
    expect(toasts.items[0].id).toBe(firstId);
    expect(vi.getTimerCount()).toBe(1);

    vi.advanceTimersByTime(TOAST_MS - 1);
    expect(toasts.items.map((t) => t.id)).toEqual([firstId]);
    vi.advanceTimersByTime(1);
    expect(toasts.items).toEqual([]);
  });

  it('keeps one toast with the same id and updates its kind and params when the same key is shown again', () => {
    toasts.show('practice.pickLimit', 'warning', { count: 1 });
    toasts.show('b');
    const [{ id }] = toasts.items;

    toasts.show('practice.pickLimit', 'error', { count: 2 });
    expect(toasts.items).toEqual([
      { id, key: 'practice.pickLimit', kind: 'error', params: { count: 2 } },
      expect.objectContaining({ key: 'b' }),
    ]);
  });

  it('does not auto-dismiss a paused (hovered) toast that is shown again with the same key', () => {
    toasts.show('practice.timeoutSubmitFailed', 'error');
    const [{ id }] = toasts.items;
    vi.advanceTimersByTime(1000);
    toasts.pause(id);

    for (let i = 0; i < 10; i += 1) {
      toasts.show('practice.timeoutSubmitFailed', 'error');
      vi.advanceTimersByTime(1000);
    }
    expect(toasts.items.map((t) => t.id)).toEqual([id]);
    expect(vi.getTimerCount()).toBe(0);

    toasts.resume(id);
    vi.advanceTimersByTime(TOAST_MS - 1001);
    expect(toasts.items.map((t) => t.id)).toEqual([id]);
    vi.advanceTimersByTime(1);
    expect(toasts.items).toEqual([]);
  });

  it('dismisses one toast by id', () => {
    toasts.show('a');
    toasts.show('b');
    toasts.dismiss(toasts.items[0].id);
    expect(toasts.items.map((t) => t.key)).toEqual(['b']);
    expect(vi.getTimerCount()).toBe(1);
  });

  it('does not dismiss a paused toast and resumes with the remaining time', () => {
    toasts.show('a');
    const [{ id }] = toasts.items;

    vi.advanceTimersByTime(1000);
    toasts.pause(id);
    vi.advanceTimersByTime(TOAST_MS);
    expect(toasts.items.map((t) => t.key)).toEqual(['a']);

    toasts.resume(id);
    vi.advanceTimersByTime(TOAST_MS - 1001);
    expect(toasts.items.map((t) => t.key)).toEqual(['a']);
    vi.advanceTimersByTime(1);
    expect(toasts.items).toEqual([]);
  });

  it('leaves no timer behind when a paused toast is dismissed', () => {
    toasts.show('a');
    const [{ id }] = toasts.items;
    toasts.pause(id);
    toasts.dismiss(id);
    toasts.resume(id);
    expect(vi.getTimerCount()).toBe(0);

    toasts.show('b');
    vi.advanceTimersByTime(TOAST_MS - 1);
    expect(toasts.items.map((t) => t.key)).toEqual(['b']);
    vi.advanceTimersByTime(1);
    expect(toasts.items).toEqual([]);
  });

  it('clears active and paused toasts and cancels their timers', () => {
    toasts.show('a');
    toasts.show('b');
    const [{ id }] = toasts.items;
    toasts.pause(id);

    toasts.clear();
    toasts.resume(id);
    expect(toasts.items).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });
});
