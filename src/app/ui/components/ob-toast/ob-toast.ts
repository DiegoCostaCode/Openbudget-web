import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { Toast, ToastItem } from '../../../services/toast';
import { ObDot, DotTone } from '../../primitives/ob-dot/ob-dot';

@Component({
  selector: 'ob-toast',
  standalone: true,
  imports: [LucideAngularModule, ObDot],
  templateUrl: './ob-toast.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ObToast {
  protected readonly toastService = inject(Toast);
  protected readonly toasts = this.toastService.toasts;

  dismiss(id: string): void {
    this.toastService.dismiss(id);
  }

  dotTone(toast: ToastItem): DotTone {
    switch (toast.variant) {
      case 'success':
        return 'positive';
      case 'warning':
        return 'warning';
      case 'error':
        return 'danger';
      case 'info':
      default:
        return 'neutral';
    }
  }

  containerClasses(toast: ToastItem): string {
    const base =
      'group pointer-events-auto relative overflow-hidden rounded-md border bg-surface-elevated shadow-overlay ' +
      'transition-[transform,opacity] duration-150 ease-out ' +
      'starting:translate-y-2 starting:opacity-0';

    const state = toast.closing ? 'translate-y-2 opacity-0' : 'translate-y-0 opacity-100';

    switch (toast.variant) {
      case 'success':
        return `${base} ${state} border-positive-border`;
      case 'warning':
        return `${base} ${state} border-warning-border`;
      case 'error':
        return `${base} ${state} border-danger-border`;
      case 'info':
      default:
        return `${base} ${state} border-line-strong`;
    }
  }

  progressClasses(toast: ToastItem): string {
    const base =
      'h-0.5 w-full origin-left animate-toast-progress group-hover:[animation-play-state:paused]';
    switch (toast.variant) {
      case 'success':
        return `${base} bg-positive`;
      case 'warning':
        return `${base} bg-warning`;
      case 'error':
        return `${base} bg-danger`;
      case 'info':
      default:
        return `${base} bg-fg-muted`;
    }
  }

  staticProgressClasses(toast: ToastItem): string {
    const base = 'h-0.5 w-full animate-pulse';
    switch (toast.variant) {
      case 'success':
        return `${base} bg-positive`;
      case 'warning':
        return `${base} bg-warning`;
      case 'error':
        return `${base} bg-danger`;
      case 'info':
      default:
        return `${base} bg-fg-muted`;
    }
  }
}
