import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { CustomPeriodState } from '../../../services/preferences';
import { ObButton } from '../../primitives/ob-button/ob-button';
import {
  diffDaysIso,
  formatFullDate,
  formatMonthLong,
  getTodayIso,
  shiftMonth,
} from '../../utils/formatters';

@Component({
  selector: 'ob-custom-period-bar',
  standalone: true,
  imports: [LucideAngularModule, ObButton],
  templateUrl: './ob-custom-period-bar.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block',
  },
})
export class ObCustomPeriodBar {
  period = input.required<CustomPeriodState>();
  todayIso = input<string>(getTodayIso());
  variant = input<'inline' | 'card'>('inline');

  monthSelected = output<string>();
  prevMonth = output<void>();
  nextMonth = output<void>();
  backToFullMonth = output<void>();
  customize = output<void>();

  protected activeMonth = computed(() => {
    const p = this.period();
    return p.mode === 'month' ? p.month : p.startDate.slice(0, 7);
  });

  protected monthOptions = computed(() => {
    const baseYm = this.todayIso().slice(0, 7);
    const activeYm = this.activeMonth();
    const list: string[] = [];
    for (let offset = -3; offset <= 14; offset++) {
      list.push(shiftMonth(baseYm, offset));
    }
    if (activeYm && !list.includes(activeYm)) {
      list.push(activeYm);
      list.sort();
    }
    return list.map((ym) => ({
      value: ym,
      label: formatMonthLong(ym),
    }));
  });

  protected rangeBadgeText = computed(() => {
    const p = this.period();
    const dayCount = Math.max(1, diffDaysIso(p.startDate, p.endDate) + 1);
    return `${formatFullDate(p.startDate)} → ${formatFullDate(p.endDate)} · ${dayCount} ${
      dayCount === 1 ? 'dia' : 'dias'
    }`;
  });

  protected onMonthChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    if (val) {
      this.monthSelected.emit(val);
    }
  }
}
