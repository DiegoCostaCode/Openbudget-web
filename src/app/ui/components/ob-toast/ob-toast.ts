import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { Toast, ToastItem } from '../../../services/toast';

@Component({
  selector: 'ob-toast',
  standalone: true,
  imports: [LucideAngularModule],
  templateUrl: './ob-toast.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ObToast {
  protected readonly toastService = inject(Toast);
  protected readonly toasts = this.toastService.toasts;

  dismiss(id: string): void {
    this.toastService.dismiss(id);
  }

  containerClasses(toast: ToastItem): string {
    const base =
      'group pointer-events-auto relative overflow-hidden border border-l-4 font-mono ' +
      'transition-[transform,opacity] duration-150 ease-out ' +
      'starting:-translate-y-full md:starting:translate-y-0 md:starting:translate-x-full starting:opacity-0';

    const state = toast.closing
      ? '-translate-y-full md:translate-y-0 md:translate-x-full opacity-0'
      : 'translate-y-0 translate-x-0 opacity-100';

    switch (toast.variant) {
      case 'success':
        return `${base} ${state} border-toast-success-line border-l-toast-success bg-toast-success-tint`;
      case 'error':
        return `${base} ${state} border-toast-error-line border-l-toast-error bg-toast-error-tint`;
      case 'info':
      default:
        return `${base} ${state} border-line-strong border-l-toast-info bg-toast-info-tint`;
    }
  }

  iconBoxClasses(toast: ToastItem): string {
    const base = 'flex size-7 shrink-0 items-center justify-center border text-on-accent';
    switch (toast.variant) {
      case 'success':
        return `${base} border-toast-success bg-toast-success`;
      case 'error':
        return `${base} border-toast-error bg-toast-error`;
      case 'info':
      default:
        return `${base} border-toast-info bg-toast-info`;
    }
  }

  titleClasses(toast: ToastItem): string {
    const base = 'text-micro font-bold uppercase tracking-widest truncate';
    switch (toast.variant) {
      case 'success':
        return `${base} text-toast-success-fg`;
      case 'error':
        return `${base} text-toast-error-fg`;
      case 'info':
      default:
        return `${base} text-fg`;
    }
  }

  progressClasses(toast: ToastItem): string {
    const base =
      'h-0.5 w-full origin-left animate-toast-progress group-hover:[animation-play-state:paused]';
    switch (toast.variant) {
      case 'success':
        return `${base} bg-toast-success`;
      case 'error':
        return `${base} bg-toast-error`;
      case 'info':
      default:
        return `${base} bg-toast-info`;
    }
  }

  staticProgressClasses(toast: ToastItem): string {
    const base = 'h-0.5 w-full animate-pulse';
    switch (toast.variant) {
      case 'success':
        return `${base} bg-toast-success`;
      case 'error':
        return `${base} bg-toast-error`;
      case 'info':
      default:
        return `${base} bg-toast-info`;
    }
  }
}
