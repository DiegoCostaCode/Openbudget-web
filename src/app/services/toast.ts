import { Injectable, signal } from '@angular/core';

export type ToastVariant = 'info' | 'success' | 'warning' | 'error';

export interface ToastItem {
  id: string;
  variant: ToastVariant;
  title: string;
  message: string;
  durationMs: number;
  closing: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class Toast {
  private readonly maxVisible = 4;
  private counter = 0;

  readonly toasts = signal<ToastItem[]>([]);

  show(
    variant: ToastVariant,
    message: string,
    title?: string,
    durationMs = 3600
  ): string {
    const id = `ob-toast-${++this.counter}-${Date.now()}`;
    const resolvedTitle =
      title ??
      (variant === 'success'
        ? 'Concluído'
        : variant === 'warning'
          ? 'Atenção'
          : variant === 'error'
            ? 'Erro'
            : 'Aviso');

    const item: ToastItem = {
      id,
      variant,
      title: resolvedTitle,
      message,
      durationMs,
      closing: false,
    };

    this.toasts.update((current) => {
      const next = [...current, item];
      if (next.length > this.maxVisible) {
        return next.slice(next.length - this.maxVisible);
      }
      return next;
    });

    return id;
  }

  info(message: string, title = 'Aviso', durationMs = 3600): string {
    return this.show('info', message, title, durationMs);
  }

  success(message: string, title = 'Concluído', durationMs = 3600): string {
    return this.show('success', message, title, durationMs);
  }

  warning(message: string, title = 'Atenção', durationMs = 4200): string {
    return this.show('warning', message, title, durationMs);
  }

  error(message: string, title = 'Erro', durationMs = 5000): string {
    return this.show('error', message, title, durationMs);
  }

  dismiss(id: string): void {
    const current = this.toasts();
    const target = current.find((t) => t.id === id);
    if (!target || target.closing) {
      return;
    }

    this.toasts.update((list) =>
      list.map((t) => (t.id === id ? { ...t, closing: true } : t))
    );

    setTimeout(() => {
      this.toasts.update((list) => list.filter((t) => t.id !== id));
    }, 150);
  }
}
