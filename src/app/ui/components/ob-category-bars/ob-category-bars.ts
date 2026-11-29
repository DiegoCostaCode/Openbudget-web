import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ObCard } from '../ob-card/ob-card';
import { formatBRL, formatBRLCompact } from '../../utils/formatters';

export interface CategorySpendItem {
  name: string;
  total: number;
  pct: number;
}

@Component({
  selector: 'ob-category-bars',
  standalone: true,
  imports: [ObCard],
  templateUrl: './ob-category-bars.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ObCategoryBars {
  items = input<CategorySpendItem[]>([]);
  totalOutflow = input<number>(0);
  horizon = input<string>('30D');

  protected visibleItems = computed(() => this.items().slice(0, 4));
  protected formattedTotal = computed(() =>
    this.totalOutflow() > 0 ? formatBRL(this.totalOutflow()) : 'Sem saídas'
  );

  protected formatPctAndTotal(item: CategorySpendItem): string {
    return `${item.pct}% · ${formatBRLCompact(item.total)}`;
  }

  protected barFillClass(idx: number): string {
    switch (idx) {
      case 0:
        return 'bg-fg';
      case 1:
        return 'bg-fg-secondary';
      case 2:
        return 'bg-fg-muted';
      default:
        return 'bg-fg-subtle';
    }
  }
}
