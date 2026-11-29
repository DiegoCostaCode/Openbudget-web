import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import {
  formatFullDate,
  formatHumanDate,
  formatRowDate,
  formatShortDate,
  getTodayIso,
} from '../../utils/formatters';

export type DateDisplayFormat = 'row' | 'human' | 'short' | 'full';

@Component({
  selector: 'ob-date',
  standalone: true,
  templateUrl: './ob-date.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'inline-block font-mono tabular-nums whitespace-nowrap',
  },
})
export class ObDate {
  date = input.required<string>();
  isToday = input(false);
  format = input<DateDisplayFormat>('row');

  protected formatted = computed(() => {
    const iso = this.date();
    switch (this.format()) {
      case 'human':
        return formatHumanDate(iso);
      case 'short':
        return formatShortDate(iso);
      case 'full':
        return formatFullDate(iso);
      case 'row':
      default:
        return formatRowDate(iso, this.isToday() ? iso : getTodayIso());
    }
  });

  protected classes = computed(() => {
    if (this.isToday()) {
      return 'text-xs font-bold text-fg';
    }
    return 'text-xs text-fg-muted';
  });
}
