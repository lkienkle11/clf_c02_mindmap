export type ToastKind = 'info' | 'success' | 'warning' | 'error';

/** App-wide toasts rendered by the app shell in the shared NoticeStack. */
export interface Toast {
  id: number;
  key: string;
  kind: ToastKind;
  params?: Record<string, string | number>;
}

export const TOAST_MS = 4000;

class ToastStore {
  items = $state.raw<Toast[]>([]);
  #seq = 0;
  #timers = new Map<number, { timer?: ReturnType<typeof setTimeout>; due: number; remaining: number }>();

  show(key: string, kind: ToastKind = 'success', params?: Record<string, string | number>): void {
    const existing = this.items.find((toast) => toast.key === key);
    if (existing) {
      // Same key: keep the toast (same id, same DOM node) and update it in place.
      this.items = this.items.map((toast) => (toast === existing ? { ...toast, kind, params } : toast));
      const entry = this.#timers.get(existing.id);
      if (entry?.timer !== undefined) {
        // Not paused: restart the auto-dismiss timer. A paused (hovered/focused) toast keeps waiting.
        clearTimeout(entry.timer);
        entry.timer = undefined;
        entry.remaining = TOAST_MS;
        this.resume(existing.id);
      }
      return;
    }

    const id = ++this.#seq;
    this.#timers.set(id, { due: 0, remaining: TOAST_MS });
    this.resume(id);
    this.items = [...this.items, { id, key, kind, params }];
  }

  pause(id: number): void {
    const entry = this.#timers.get(id);
    if (entry?.timer === undefined) return;

    clearTimeout(entry.timer);
    entry.timer = undefined;
    entry.remaining = Math.max(0, entry.due - Date.now());
  }

  resume(id: number): void {
    const entry = this.#timers.get(id);
    if (!entry || entry.timer !== undefined) return;

    entry.due = Date.now() + entry.remaining;
    entry.timer = setTimeout(() => this.dismiss(id), entry.remaining);
  }

  dismiss(id: number): void {
    const entry = this.#timers.get(id);
    if (!entry) return;

    clearTimeout(entry.timer);
    this.#timers.delete(id);
    this.items = this.items.filter((t) => t.id !== id);
  }

  clear(): void {
    for (const { timer } of this.#timers.values()) clearTimeout(timer);
    this.#timers.clear();
    this.items = [];
  }
}

export const toasts = new ToastStore();
