import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type SafeBarTone = 'positive' | 'warning' | 'danger';

@Component({
  selector: 'ob-safe-bar',
  standalone: true,
  templateUrl: './ob-safe-bar.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ObSafeBar {
  percent = input<number>(0);
  tone = input<SafeBarTone>('positive');
  ariaLabel = input<string>('Uso do gasto seguro diário');

  protected clampedPercent = computed(() => Math.min(100, Math.max(0, Math.round(this.percent()))));

  protected fillClasses = computed(() => {
    const base = 'h-full rounded-xs transition-[width,background-color] duration-200 ease-out';
    switch (this.tone()) {
      case 'danger':
        return `${base} bg-danger`;
      case 'warning':
        return `${base} bg-warning`;
      case 'positive':
      default:
        return `${base} bg-positive`;
    }
  });
}
