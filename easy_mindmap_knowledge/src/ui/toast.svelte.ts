export type ToastKind = 'info' | 'success' | 'warning' | 'error';

/** App-wide toasts rendered by the app shell in the shared NoticeStack. */
export interface Toast {
  id: number;
  key: string;
  kind: ToastKind;
}

export const TOAST_MS = 4000;

class ToastStore {
  items = $state.raw<Toast[]>([]);
  #seq = 0;

  show(key: string, kind: ToastKind = 'success'): void {
    const id = ++this.#seq;
    this.items = [...this.items, { id, key, kind }];
    setTimeout(() => this.dismiss(id), TOAST_MS);
  }

  dismiss(id: number): void {
    this.items = this.items.filter((t) => t.id !== id);
  }

  clear(): void {
    this.items = [];
  }
}

export const toasts = new ToastStore();
