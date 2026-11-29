import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ObCard } from '../ob-card/ob-card';
import { ObDot } from '../../primitives/ob-dot/ob-dot';
import { ObBadge } from '../../primitives/ob-badge/ob-badge';
import { ObButton } from '../../primitives/ob-button/ob-button';
import { ObMoney } from '../../primitives/ob-money/ob-money';
import { formatDueLabel, formatShortDate } from '../../utils/formatters';

export interface UpcomingBillItem {
  id: string;
  description: string;
  date: string;
  amount: number;
  daysUntil: number;
}

@Component({
  selector: 'ob-upcoming-list',
  standalone: true,
  imports: [ObCard, ObDot, ObBadge, ObButton, ObMoney],
  templateUrl: './ob-upcoming-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ObUpcomingList {
  items = input<UpcomingBillItem[]>([]);
  periodEnded = input<boolean>(false);
  manage = output<void>();

  protected visibleItems = computed(() => this.items().slice(0, 4));
  protected soonCount = computed(() => this.items().filter((i) => i.daysUntil <= 3).length);
  protected soonLabel = computed(() => {
    const count = this.soonCount();
    return count === 1 ? '1 vence logo' : `${count} vencem logo`;
  });

  protected dueLabel(item: UpcomingBillItem): string {
    return `${formatDueLabel(item.daysUntil)} · ${formatShortDate(item.date)}`;
  }
}
