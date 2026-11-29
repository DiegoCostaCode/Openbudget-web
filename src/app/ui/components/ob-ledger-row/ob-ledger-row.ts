import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import {
  DaySnapshotDTO,
  isRecurringTransaction,
  resolveTransactionCategoryName,
} from '../../../models/transactions';
import { ObMoney, MoneyVariant } from '../../primitives/ob-money/ob-money';
import { ObDate } from '../../primitives/ob-date/ob-date';
import { ObBadge, BadgeVariant } from '../../primitives/ob-badge/ob-badge';
import { formatBRLAbs } from '../../utils/formatters';

@Component({
  selector: 'ob-ledger-row',
  standalone: true,
  imports: [LucideAngularModule, ObMoney, ObDate, ObBadge],
  templateUrl: './ob-ledger-row.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block',
  },
})
export class ObLedgerRow {
  day = input.required<DaySnapshotDTO>();
  isToday = input(false);
  isFuture = input(false);
  isExpanded = input(false);
  isFlashing = input(false);
  reserveGoal = input<number>(5000);

  toggled = output<void>();

  protected transactions = computed(() => this.day().transactions || []);
  protected isEmpty = computed(() => this.transactions().length === 0);
  protected isDanger = computed(() => this.day().balance < 0);

  protected singleTxBadge = computed<{ label: string; variant: BadgeVariant } | null>(() => {
    const txs = this.transactions();
    if (txs.length !== 1) return null;
    const tx = txs[0];
    if (tx.tag) {
      return {
        label: tx.tag,
        variant: tx.tag === 'Fatura' ? 'neutral' : 'warning',
      };
    }
    if (isRecurringTransaction(tx)) {
      return { label: 'Recorrente', variant: 'warning' };
    }
    const cat = resolveTransactionCategoryName(tx);
    if (cat && cat !== 'Outros') {
      return { label: cat, variant: 'neutral' };
    }
    return null;
  });

  protected totalInflow = computed(() =>
    this.transactions()
      .filter((t) => t.type?.toUpperCase() === 'INCOME')
      .reduce((sum, t) => sum + (t.amount || 0), 0)
  );

  protected totalOutflow = computed(() =>
    this.transactions()
      .filter((t) => t.type?.toUpperCase() === 'EXPENSE')
      .reduce((sum, t) => sum + (t.amount || 0), 0)
  );

  protected netDelta = computed(
    () => Math.round((this.totalInflow() - this.totalOutflow()) * 100) / 100
  );

  protected mobileDeltaText = computed(() => {
    const net = this.netDelta();
    if (net > 0) return `+ ${formatBRLAbs(net)}`;
    if (net < 0) return `- ${formatBRLAbs(net)}`;
    return '—';
  });

  protected balanceVariant = computed<MoneyVariant>(() => {
    const bal = this.day().balance;
    if (bal < 0) return 'balance-danger';
    return 'balance';
  });

  protected previewText = computed(() =>
    this.transactions()
      .map((t) => t.description)
      .slice(0, 2)
      .join(', ')
  );

  protected rowClasses = computed(() => {
    const base =
      'w-full border-0 border-l-[3px] text-left grid items-center cursor-pointer transition-colors duration-150 ' +
      'grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1.5 py-3.5 pr-4 pl-[13px] ' +
      'md:grid-cols-[125px_minmax(180px,1fr)_128px_128px_140px] md:gap-3 md:py-3 md:pr-5 md:pl-[17px] ' +
      'text-sm focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-fg';

    if (this.isFlashing()) {
      return `${base} border-l-positive bg-positive-dim`;
    }
    if (this.isDanger()) {
      return `${base} border-l-danger bg-danger-dim/40 hover:bg-danger-dim/60`;
    }
    if (this.isToday()) {
      return `${base} border-l-positive bg-positive-dim/40 hover:bg-positive-dim/60`;
    }
    if (this.isExpanded()) {
      return `${base} border-l-line-heavy bg-tint-selected hover:bg-tint-selected`;
    }
    return `${base} border-l-transparent bg-transparent hover:bg-tint-hover`;
  });
}
